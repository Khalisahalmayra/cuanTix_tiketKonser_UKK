const express = require("express");
const crypto = require("crypto");
const supabase = require("../config/database");
const { verifyToken } = require("../middleware/auth");
const midtrans = require("../services/midtrans");
const { isEventEnded } = require("../utils/eventSale");
const {
  validateAndNormalizeOrderSeats,
  isUniqueSeatConstraintError,
  releaseOrderSeatReservations,
  cleanupExpiredHeldReservationsForEvent,
} = require("../utils/seatReservations");

const router = express.Router();

const PAYMENT_DURATION_MINUTES = 15;

const makeCode = () =>
  "CTX-" +
  Date.now().toString(36).toUpperCase() +
  crypto.randomBytes(2).toString("hex").toUpperCase();

const generateTicketCode = () =>
  "TKT-" + crypto.randomBytes(6).toString("hex").toUpperCase();

// Lock in-process per order.id untuk mencegah concurrent fulfillOrder pada 1 instance Node.js.
// Catatan arsitektur: untuk multi-instance/horizontal scaling diperlukan RPC/constraint DB.
const fulfillOrderLocks = new Map();

// ======================================================
// HELPER
// ======================================================

async function getBuyer(userId) {
  const { data, error } = await supabase
    .from("users")
    .select("name, email, phone")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("[Get Buyer Error]:", error.message);
  }

  return data || {};
}

function withGate(ticketRows, orderItems) {
  const gateByItem = new Map(
    (orderItems || []).map((item) => [
      item.id,
      item.ticket_types?.gate || null,
    ])
  );

  return (ticketRows || []).map((ticket) => ({
    ...ticket,
    gate:
      ticket.gate ||
      gateByItem.get(ticket.order_item_id) ||
      null,
  }));
}

async function createOrderNotification({
  userId,
  type,
  title,
  message,
}) {
  if (!userId) {
    console.error("[Notification Error]: userId tidak tersedia.");
    return;
  }

  const { data: existing, error: checkError } = await supabase
    .from("notifications")
    .select("id")
    .eq("user_id", userId)
    .eq("type", type)
    .eq("message", message)
    .limit(1)
    .maybeSingle();

  if (checkError) {
    console.error("[Notification Check Error]:", checkError.message);
    return;
  }

  if (existing) return;

  const { error: insertError } = await supabase
    .from("notifications")
    .insert({
      user_id: userId,
      type,
      title,
      message,
    });

  if (insertError) {
    console.error("[Notification Insert Error]:", insertError.message);
  }
}

// Pastikan nominal dari Midtrans sama dengan total pesanan.
function isValidPaymentAmount(midtransStatus, order) {
  const paidAmount = Number(midtransStatus?.gross_amount);
  const orderAmount = Number(order?.total_amount);

  return (
    Number.isFinite(paidAmount) &&
    Number.isFinite(orderAmount) &&
    Math.round(paidAmount) === Math.round(orderAmount)
  );
}

async function checkOrderTicketsReady(orderId, preloadedItems = null) {
  let items = preloadedItems;
  if (!Array.isArray(items)) {
    const { data, error } = await supabase
      .from("order_items")
      .select("id, quantity")
      .eq("order_id", orderId);

    if (error) throw error;
    items = data || [];
  }

  const itemIds = items.map((item) => item.id).filter(Boolean);
  if (itemIds.length === 0) {
    return { ready: false, ticketCount: 0, expectedCount: 0 };
  }

  const { data: ticketRows, error: ticketError } = await supabase
    .from("tickets")
    .select("id, order_item_id")
    .in("order_item_id", itemIds);

  if (ticketError) throw ticketError;

  const countByItem = new Map();
  for (const t of ticketRows || []) {
    countByItem.set(t.order_item_id, (countByItem.get(t.order_item_id) || 0) + 1);
  }

  let expectedCount = 0;
  let allComplete = true;
  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    expectedCount += qty;
    if ((countByItem.get(item.id) || 0) < qty) {
      allComplete = false;
    }
  }

  return {
    ready: allComplete && expectedCount > 0,
    ticketCount: (ticketRows || []).length,
    expectedCount,
  };
}

// ======================================================
// FULFILL ORDER (IDEMPOTENT + LOCK PER ORDER)
// ======================================================

async function fulfillOrder(order) {
  if (!order || !order.id) return null;

  const lockKey = String(order.id);
  const existingTask = fulfillOrderLocks.get(lockKey);
  if (existingTask) {
    return existingTask;
  }

  const task = executeFulfillOrder(order).finally(() => {
    if (fulfillOrderLocks.get(lockKey) === task) {
      fulfillOrderLocks.delete(lockKey);
    }
  });

  fulfillOrderLocks.set(lockKey, task);
  return task;
}

async function executeFulfillOrder(order) {
  if (!order || !order.id) return null;

  const { data: latestOrder, error: fetchOrderError } = await supabase
    .from("orders")
    .select("id, order_code, user_id, total_amount, status")
    .eq("id", order.id)
    .maybeSingle();

  if (fetchOrderError) {
    console.error("[Fulfill Order Fetch Error]:", fetchOrderError.message);
    throw fetchOrderError;
  }

  const currentOrder = latestOrder || order;

  // Transisi status atomik di PostgreSQL: hanya 1 eksekusi yang menang dari non-paid -> paid.
  let transitionedToPaid = false;
  if (currentOrder.status !== "paid") {
    const { data: claimedOrder, error: updateError } = await supabase
      .from("orders")
      .update({ status: "paid" })
      .eq("id", currentOrder.id)
      .neq("status", "paid")
      .select("id, status")
      .maybeSingle();

    if (updateError) {
      console.error("[Order Update Error]:", updateError.message);
      throw updateError;
    }

    transitionedToPaid = Boolean(claimedOrder);
  }

  if (transitionedToPaid) {
    await createOrderNotification({
      userId: currentOrder.user_id,
      type: "pembayaran",
      title: "Pembayaran Berhasil",
      message: `Pembayaran pesanan ${currentOrder.order_code} berhasil dikonfirmasi.`,
    });
  }

  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("id, ticket_type_id, quantity, unit_price")
    .eq("order_id", currentOrder.id);

  if (itemsError) {
    console.error("[Order Items Error]:", itemsError.message);
    throw itemsError;
  }

  if (!items || items.length === 0) {
    console.warn(`[Fulfill Order] Tidak ada order_items untuk ${currentOrder.order_code}`);
    return currentOrder;
  }

  // Fast-path: jika order sudah paid dan seluruh tiket sudah lengkap, jangan proses ulang.
  const ticketState = await checkOrderTicketsReady(currentOrder.id, items);
  if (ticketState.ready && !transitionedToPaid) {
    return currentOrder;
  }

  // Konversi reservasi kursi held -> booked sebelum menerbitkan e-tiket
  const { data: orderReservations, error: resvFetchError } = await supabase
    .from("seat_reservations")
    .select("id, order_item_id, zone_id, section, seat_code, status")
    .eq("order_id", currentOrder.id)
    .order("id", { ascending: true });

  if (resvFetchError) {
    console.warn("[Fulfill Seat Fetch Warning]:", resvFetchError.message);
  }

  const activeSeatRows = [];
  if (Array.isArray(orderReservations) && orderReservations.length > 0) {
    const heldIds = orderReservations
      .filter((r) => r.status === "held")
      .map((r) => r.id);

    if (heldIds.length > 0) {
      const { error: bookError } = await supabase
        .from("seat_reservations")
        .update({ status: "booked", expires_at: null })
        .in("id", heldIds)
        .eq("status", "held");

      if (bookError) {
        console.error("[Book Held Seats Error]:", bookError.message);
        throw bookError;
      }
    }

    for (const r of orderReservations) {
      if (r.status === "held" || r.status === "booked") {
        activeSeatRows.push(r);
      } else if (r.status === "released") {
        // Pembayaran terlambat setelah hold sempat dilepas: coba klaim ulang jika kursi masih kosong
        const { data: reclaimed, error: reclaimError } = await supabase
          .from("seat_reservations")
          .update({ status: "booked", expires_at: null })
          .eq("id", r.id)
          .eq("status", "released")
          .select("id, order_item_id, zone_id, section, seat_code, status")
          .maybeSingle();

        if (reclaimError) {
          if (isUniqueSeatConstraintError(reclaimError)) {
            console.warn(
              `[Fulfill Order] Kursi ${r.section} ${r.seat_code} untuk ${currentOrder.order_code} sudah dipesan order lain.`
            );
          } else {
            console.warn("[Reclaim Seat Warning]:", reclaimError.message);
          }
        } else if (reclaimed) {
          activeSeatRows.push(reclaimed);
        }
      }
    }
  }

  let defaultHolderName =
    order.customer_name ||
    order.users?.name;

  if (!defaultHolderName && currentOrder.user_id) {
    const { data: user } = await supabase
      .from("users")
      .select("name")
      .eq("id", currentOrder.user_id)
      .maybeSingle();

    defaultHolderName = user?.name;
  }

  if (!defaultHolderName) {
    defaultHolderName = "Pemegang Tiket";
  }

  let newlyIssuedCount = 0;

  for (const item of items) {
    const { data: typeInfo } = await supabase
      .from("ticket_types")
      .select("gate")
      .eq("id", item.ticket_type_id)
      .maybeSingle();

    const defaultGate = typeInfo?.gate || null;

    const {
      data: existingTickets,
      error: ticketCheckError,
    } = await supabase
      .from("tickets")
      .select("id, section, seat")
      .eq("order_item_id", item.id);

    if (ticketCheckError) {
      console.error("[Ticket Check Error]:", ticketCheckError.message);
      throw ticketCheckError;
    }

    const existingCount = existingTickets?.length || 0;

    const neededCount = Math.max(
      0,
      Number(item.quantity) - existingCount
    );

    if (neededCount > 0) {
      const usedSeatKeys = new Set(
        (existingTickets || [])
          .filter((t) => t.section && t.seat)
          .map(
            (t) =>
              `${String(t.section).trim().toLowerCase()}::${String(t.seat).trim().toUpperCase()}`
          )
      );

      const availableItemSeats = activeSeatRows.filter(
        (r) =>
          Number(r.order_item_id) === Number(item.id) &&
          !usedSeatKeys.has(
            `${String(r.section).trim().toLowerCase()}::${String(r.seat_code).trim().toUpperCase()}`
          )
      );

      const ticketsToCreate = [];

      for (let i = 0; i < neededCount; i++) {
        const ticketCode = generateTicketCode();
        const assignedSeat = availableItemSeats[i] || null;

        ticketsToCreate.push({
          order_item_id: item.id,
          ticket_code: ticketCode,
          holder_name: defaultHolderName,
          is_used: false,
          gate: defaultGate,
          section: assignedSeat ? assignedSeat.section : null,
          seat: assignedSeat ? assignedSeat.seat_code : null,
        });
      }

      const { error: insertTicketError } = await supabase
        .from("tickets")
        .insert(ticketsToCreate);

      if (insertTicketError) {
        console.error("[Ticket Insert Error]:", insertTicketError.message);
        throw insertTicketError;
      }

      newlyIssuedCount += ticketsToCreate.length;

      const { data: ticketType, error: typeError } = await supabase
        .from("ticket_types")
        .select("id, sold")
        .eq("id", item.ticket_type_id)
        .single();

      if (typeError) {
        console.error("[Ticket Type Error]:", typeError.message);
      } else if (ticketType) {
        const { error: soldError } = await supabase
          .from("ticket_types")
          .update({
            sold: Number(ticketType.sold || 0) + ticketsToCreate.length,
          })
          .eq("id", item.ticket_type_id);

        if (soldError) {
          console.error("[Update Sold Error]:", soldError.message);
        }
      }
    }
  }

  if (newlyIssuedCount > 0 || transitionedToPaid) {
    await createOrderNotification({
      userId: currentOrder.user_id,
      type: "tiket",
      title: "E-Tiket Sudah Terbit",
      message: `E-tiket untuk pesanan ${currentOrder.order_code} sudah tersedia. Silakan cek tiketmu.`,
    });
  }

  return currentOrder;
}

// ======================================================
// PUBLIC ROUTE - MIDTRANS WEBHOOK
// POST /api/orders/notification
// ======================================================

router.post("/notification", async (req, res) => {
  try {
    const notification = req.body;

    if (!notification || !notification.order_id) {
      return res.status(400).json({
        message: "Payload notifikasi tidak valid",
      });
    }

    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      payment_type,
    } = notification;

    const isValidSignature = midtrans.verifySignature({
      orderId: order_id,
      statusCode: status_code,
      grossAmount: gross_amount,
      signatureKey: signature_key,
    });

    if (!isValidSignature) {
      console.warn(`[Midtrans Webhook] Invalid signature: ${order_id}`);

      return res.status(401).json({
        message: "Signature key tidak valid",
      });
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, order_code, user_id, total_amount, status")
      .eq("order_code", order_id)
      .maybeSingle();

    if (orderError || !order) {
      return res.status(404).json({
        message: "Pesanan tidak ditemukan",
      });
    }

    const targetStatus = midtrans.mapMidtransStatus(
      transaction_status,
      fraud_status
    );

    console.log(
      `[Midtrans Webhook] ${order_id}: ${transaction_status} -> ${targetStatus}`
    );

    if (targetStatus === "paid") {
      if (!isValidPaymentAmount({ gross_amount }, order)) {
        console.error(`[Midtrans Webhook] Nominal tidak cocok: ${order_id}`);

        return res.status(400).json({
          message: "Nominal pembayaran tidak sesuai pesanan",
        });
      }

      await fulfillOrder(order, payment_type || "midtrans");
    } else if (
      targetStatus === "cancelled" ||
      targetStatus === "expired"
    ) {
      if (order.status !== "paid") {
        await releaseOrderSeatReservations(order.id);
      }

      if (order.status !== targetStatus && order.status !== "paid") {
        const { error: statusError } = await supabase
          .from("orders")
          .update({ status: targetStatus })
          .eq("id", order.id)
          .neq("status", "paid");

        if (statusError) {
          console.error("[Order Status Error]:", statusError.message);
        } else {
          await createOrderNotification({
            userId: order.user_id,
            type: "pembayaran",
            title:
              targetStatus === "expired"
                ? "Pembayaran Kedaluwarsa"
                : "Pembayaran Gagal",
            message:
              targetStatus === "expired"
                ? `Batas waktu pembayaran pesanan ${order.order_code} telah habis.`
                : `Pembayaran pesanan ${order.order_code} dibatalkan atau gagal.`,
          });
        }
      }
    }

    return res.status(200).json({
      status: "OK",
      order_id,
      targetStatus,
    });
  } catch (error) {
    console.error("[Midtrans Webhook Error]:", error);

    return res.status(500).json({
      message: "Gagal memproses notifikasi",
      error: error.message,
    });
  }
});

// ======================================================
// AUTHENTICATED ROUTES
// ======================================================

router.use(verifyToken);

// ======================================================
// POST /api/orders
// Membuat pesanan baru.
// ======================================================

router.post("/", async (req, res) => {
  try {
    const { event_id, items, customer_details, expires_at } = req.body;

    if (!event_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Data pesanan tidak lengkap",
      });
    }

    const uniqueIds = [...new Set(items.map((item) => Number(item.ticket_type_id)))];

    const { data: types, error: typeError } = await supabase
      .from("ticket_types")
      .select("id, event_id, name, price, quota, sold")
      .in("id", uniqueIds);

    if (
      typeError ||
      !types ||
      uniqueIds.some((id) => !types.some((t) => Number(t.id) === id))
    ) {
      return res.status(400).json({
        message: "Jenis tiket tidak valid",
      });
    }

    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id, title, city, venue, status, start_at, end_at, seating_layout")
      .eq("id", event_id)
      .maybeSingle();

    if (eventError || !event) {
      return res.status(400).json({
        message: "Event tidak ditemukan",
      });
    }

    if (event.status !== "published") {
      return res.status(400).json({
        message: "Event belum dibuka untuk pemesanan",
      });
    }

    if (isEventEnded(event)) {
      return res.status(400).json({
        message: "Event sudah berakhir. Penjualan tiket telah ditutup.",
      });
    }

    let total = 0;
    const rows = [];
    const midtransItemDetails = [];

    const qtyByTicketType = new Map();

    for (const item of items) {
      const ticketType = types.find(
        (type) => Number(type.id) === Number(item.ticket_type_id)
      );

      const qty = Number(item.quantity);

      if (
        !ticketType ||
        ticketType.event_id !== Number(event_id)
      ) {
        return res.status(400).json({
          message: "Tiket tidak sesuai event",
        });
      }

      if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
        return res.status(400).json({
          message: "Jumlah tiket tidak valid (1-10)",
        });
      }

      const nextAggQty = (qtyByTicketType.get(ticketType.id) || 0) + qty;
      qtyByTicketType.set(ticketType.id, nextAggQty);

      if (ticketType.quota - ticketType.sold < nextAggQty) {
        return res.status(409).json({
          code: "TICKET_QUOTA_EXCEEDED",
          message: `Kuotasi tiket "${ticketType.name}" tidak mencukupi`,
        });
      }

      const subtotal = ticketType.price * qty;
      total += subtotal;

      rows.push({
        ticket_type_id: ticketType.id,
        quantity: qty,
        unit_price: ticketType.price,
      });

      midtransItemDetails.push({
        id: String(ticketType.id),
        price: ticketType.price,
        quantity: qty,
        name: `${event.title} - ${ticketType.name}`.slice(0, 50),
      });
    }

    const seatValidation = validateAndNormalizeOrderSeats({
      event,
      items,
      ticketTypes: types,
    });

    if (!seatValidation.ok) {
      return res.status(seatValidation.status).json({
        message: seatValidation.message,
      });
    }

    const hasSeatReservationsToCreate = Array.from(
      seatValidation.seatsByItemIndex.values()
    ).some((list) => list.length > 0);

    // Buat kode pesanan sebelum insert ke database.
    const orderCode = makeCode();

    // Gunakan deadline dari timer checkout, jangan mulai ulang 15 menit.
const requestedExpiry = new Date(expires_at).getTime();
const now = Date.now();
const maxExpiry = now + PAYMENT_DURATION_MINUTES * 60 * 1000;

if (
  !expires_at ||
  !Number.isFinite(requestedExpiry) ||
  requestedExpiry <= now ||
  requestedExpiry > maxExpiry
) {
  return res.status(400).json({
    message: "Waktu pemesanan tidak valid atau sudah habis. Silakan ulangi pemesanan.",
  });
}

const expiresAt = new Date(requestedExpiry).toISOString();

    if (hasSeatReservationsToCreate) {
      await cleanupExpiredHeldReservationsForEvent({
        eventId: event.id,
        onPaidOrder: fulfillOrder,
        onOrderExpired: async (expiredOrder) => {
          await createOrderNotification({
            userId: expiredOrder.user_id,
            type: "pembayaran",
            title: "Pembayaran Kedaluwarsa",
            message: `Batas waktu pembayaran pesanan ${expiredOrder.order_code} telah habis.`,
          });
        },
      });
    }

    const buyer = await getBuyer(req.user.id);

    const custName =
      customer_details?.name ||
      buyer.name ||
      req.user.name ||
      null;

    const custEmail =
      customer_details?.email ||
      buyer.email ||
      req.user.email ||
      null;

    const custPhone =
      customer_details?.phone ||
      buyer.phone ||
      req.user.phone ||
      null;

    const insertPayload = {
      order_code: orderCode,
      user_id: req.user.id,
      event_id: Number(event_id),
      total_amount: total,
      status: "pending",
      expires_at: expiresAt,
    };

    let orderData = null;

    const {
      data: orderWithCustomer,
      error: customerError,
    } = await supabase
      .from("orders")
      .insert({
        ...insertPayload,
        customer_name: custName,
        customer_email: custEmail,
        customer_phone: custPhone,
      })
      .select("id, order_code, total_amount, status, expires_at")
      .maybeSingle();

    if (customerError) {
      console.warn("[Insert Order Warning]:", customerError.message);

      const {
        data: fallbackOrder,
        error: fallbackError,
      } = await supabase
        .from("orders")
        .insert(insertPayload)
        .select("id, order_code, total_amount, status, expires_at")
        .single();

      if (fallbackError) {
        return res.status(500).json({
          message: "Gagal membuat pesanan",
          error: fallbackError.message,
        });
      }

      orderData = fallbackOrder;
    } else {
      orderData = orderWithCustomer;
    }

    const { data: insertedItems, error: itemError } = await supabase
      .from("order_items")
      .insert(
        rows.map((row) => ({
          ...row,
          order_id: orderData.id,
        }))
      )
      .select("id, ticket_type_id");

    if (itemError || !insertedItems || insertedItems.length !== rows.length) {
      await supabase.from("orders").delete().eq("id", orderData.id);
      return res.status(500).json({
        message: "Gagal menyimpan detail tiket",
        error: itemError?.message || "Jumlah item tidak sesuai",
      });
    }

    if (hasSeatReservationsToCreate) {
      const reservationRows = [];
      for (let idx = 0; idx < rows.length; idx++) {
        const orderItem = insertedItems[idx];
        const normalizedSeats = seatValidation.seatsByItemIndex.get(idx) || [];
        for (const s of normalizedSeats) {
          reservationRows.push({
            event_id: Number(event_id),
            order_id: orderData.id,
            order_item_id: orderItem.id,
            ticket_type_id: orderItem.ticket_type_id,
            zone_id: s.zone_id,
            section: s.section,
            seat_code: s.seat_code,
            status: "held",
            expires_at: orderData.expires_at,
          });
        }
      }

      if (reservationRows.length > 0) {
        const { error: resvError } = await supabase
          .from("seat_reservations")
          .insert(reservationRows);

        if (resvError) {
          await supabase.from("orders").delete().eq("id", orderData.id);

          if (isUniqueSeatConstraintError(resvError)) {
            return res.status(409).json({
              code: "SEAT_CONFLICT",
              message:
                "Kursi yang dipilih baru saja dipesan oleh pembeli lain. Silakan pilih kursi lain.",
            });
          }

          return res.status(500).json({
            message: "Gagal menyimpan reservasi kursi",
            error: resvError.message,
          });
        }
      }
    }

    let snapToken = null;
    let redirectUrl = null;
    let midtransError = null;

    if (midtrans.isConfigured()) {
      try {
        const snapResult = await midtrans.createSnapTransaction({
          orderId: orderCode,
          grossAmount: total,
          customerDetails: {
            name: custName || "Customer CuanTix",
            email: custEmail || "customer@cuantix.com",
            phone: custPhone || "",
          },
          itemDetails: midtransItemDetails,
          expiresAt: orderData.expires_at,
        });

        snapToken = snapResult.token;
        redirectUrl = snapResult.redirect_url;

        const { error: tokenError } = await supabase
          .from("orders")
          .update({ snap_token: snapToken })
          .eq("id", orderData.id);

        if (tokenError) {
          console.warn("[Save Snap Token Warning]:", tokenError.message);
        }
      } catch (error) {
        console.error("[Midtrans Snap Token Error]:", error.message);
        midtransError = error.message;
      }
    }

    return res.status(201).json({
      order: {
        ...orderData,
        customer_name: custName,
        customer_email: custEmail,
        customer_phone: custPhone,
      },
      snap_token: snapToken,
      redirect_url: redirectUrl,
      midtrans_configured: midtrans.isConfigured(),
      midtrans_error: midtransError,
    });
  } catch (error) {
    console.error("[Create Order Error]:", error);

    return res.status(500).json({
      message: "Terjadi kesalahan saat membuat pesanan",
      error: error.message,
    });
  }
});

// ======================================================
// GET /api/orders
// Daftar pesanan milik user.
// ======================================================

router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, total_amount, status, expires_at, created_at, events(id, title, slug, banner_url, poster_url, city, venue, start_at, end_at), order_items(id, quantity, unit_price, ticket_types(id, name))"
    )
    .eq("user_id", req.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return res.status(500).json({
      message: "Gagal mengambil daftar pesanan",
      error: error.message,
    });
  }

  return res.json({
    orders: data || [],
  });
});

// ======================================================
// GET /api/orders/:code
// Detail pesanan.
// ======================================================

router.get("/:code", async (req, res) => {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, user_id, total_amount, status, expires_at, created_at, events(id, title, slug, banner_url, poster_url, city, venue, start_at, end_at), order_items(id, quantity, unit_price, ticket_type_id, ticket_types(id, name, description, gate))"
    )
    .eq("order_code", req.params.code)
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (error) {
    return res.status(500).json({
      message: "Gagal mengambil pesanan",
      error: error.message,
    });
  }

  if (!data) {
    return res.status(404).json({
      message: "Pesanan tidak ditemukan",
    });
  }

  let snapToken = null;

  try {
    const { data: tokenRow } = await supabase
      .from("orders")
      .select("snap_token, customer_name, customer_email, customer_phone")
      .eq("id", data.id)
      .maybeSingle();

    if (tokenRow) {
      snapToken = tokenRow.snap_token || null;

      data.customer_name = tokenRow.customer_name || null;
      data.customer_email = tokenRow.customer_email || null;
      data.customer_phone = tokenRow.customer_phone || null;
    }
  } catch (error) {
    console.warn("[Get Customer Data Warning]:", error.message);
  }

  if (
    !data.customer_name ||
    !data.customer_email ||
    !data.customer_phone
  ) {
    const buyer = await getBuyer(req.user.id);

    data.customer_name = data.customer_name || buyer.name || null;
    data.customer_email = data.customer_email || buyer.email || null;
    data.customer_phone = data.customer_phone || buyer.phone || null;

    const { error: customerUpdateError } = await supabase
      .from("orders")
      .update({
        customer_name: data.customer_name,
        customer_email: data.customer_email,
        customer_phone: data.customer_phone,
      })
      .eq("id", data.id);

    if (customerUpdateError) {
      console.warn("[Customer Update Warning]:", customerUpdateError.message);
    }
  }

  let tickets = [];

  if (data.status === "paid") {
    const itemIds = (data.order_items || []).map((item) => item.id);

    if (itemIds.length > 0) {
      const { data: existingTicketRows, error: ticketError } = await supabase
        .from("tickets")
        .select(
          "id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat"
        )
        .in("order_item_id", itemIds);

      if (ticketError) {
        console.error("[Get Tickets Error]:", ticketError.message);
      }

      let ticketRows = existingTicketRows || [];
      const countByItem = new Map();
      for (const t of ticketRows) {
        countByItem.set(t.order_item_id, (countByItem.get(t.order_item_id) || 0) + 1);
      }
      const hasMissingTickets = (data.order_items || []).some(
        (item) => (countByItem.get(item.id) || 0) < Number(item.quantity || 0)
      );

      if (hasMissingTickets) {
        await fulfillOrder(data);

        const { data: refetchedRows, error: refetchError } = await supabase
          .from("tickets")
          .select(
            "id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat"
          )
          .in("order_item_id", itemIds);

        if (refetchError) {
          console.error("[Get Tickets Refetch Error]:", refetchError.message);
        } else {
          ticketRows = refetchedRows || [];
        }
      }

      tickets = withGate(ticketRows, data.order_items);
    }
  }

  return res.json({
    ...data,
    snap_token: snapToken,
    tickets,
    midtrans_configured: midtrans.isConfigured(),
  });
});

// ======================================================
// POST /api/orders/:code/confirm
// Konfirmasi pembayaran berdasarkan status Midtrans.
// ======================================================

router.post("/:code/confirm", async (req, res) => {
  try {
    const { data: order, error } = await supabase
      .from("orders")
      .select(
        "id, order_code, user_id, total_amount, status, expires_at, created_at, events(id, title, slug, banner_url, poster_url, city, venue, start_at), order_items(id, quantity, unit_price, ticket_type_id, ticket_types(id, name, gate))"
      )
      .eq("order_code", req.params.code)
      .eq("user_id", req.user.id)
      .maybeSingle();

    if (error || !order) {
      return res.status(404).json({
        message: "Pesanan tidak ditemukan",
      });
    }

    // Jika sudah paid, cukup ambil tiket yang tersedia.
    if (order.status !== "paid") {
      if (!midtrans.isConfigured()) {
        return res.status(503).json({
          message: "Midtrans belum dikonfigurasi pada server.",
        });
      }

      const statusCheck = await midtrans.checkTransactionStatusDetailed(
        order.order_code
      );
      const midtransStatus = statusCheck.data;

      if (!midtransStatus) {
        if (statusCheck.httpStatus === 403) {
          return res.status(502).json({
            message:
              "Server Midtrans menolak pengecekan status (HTTP 403 Access denied). Periksa MIDTRANS_SERVER_KEY Sandbox dan pastikan webhook notifikasi dapat menjangkau backend.",
            order_status: order.status,
          });
        }

        return res.status(statusCheck.notFound ? 409 : 502).json({
          message: statusCheck.notFound
            ? "Pembayaran belum tercatat di Midtrans. Selesaikan pembayaran terlebih dahulu."
            : "Gagal memeriksa status pembayaran ke Midtrans. Silakan coba lagi.",
          order_status: order.status,
        });
      }

      const mappedStatus = midtrans.mapMidtransStatus(
        midtransStatus.transaction_status,
        midtransStatus.fraud_status
      );

      if (mappedStatus !== "paid") {
        return res.status(409).json({
          message: "Pembayaran belum berhasil dikonfirmasi oleh Midtrans.",
          payment_status: midtransStatus.transaction_status,
          order_status: order.status,
        });
      }

      if (!isValidPaymentAmount(midtransStatus, order)) {
        return res.status(400).json({
          message: "Nominal pembayaran tidak sesuai dengan pesanan.",
        });
      }

      await fulfillOrder(order);
    } else {
      const ticketState = await checkOrderTicketsReady(
        order.id,
        order.order_items
      );
      if (!ticketState.ready) {
        await fulfillOrder(order);
      }
    }

    const itemIds = (order.order_items || []).map((item) => item.id);
    let tickets = [];

    if (itemIds.length > 0) {
      const { data: ticketRows } = await supabase
        .from("tickets")
        .select(
          "id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat"
        )
        .in("order_item_id", itemIds);

      tickets = withGate(ticketRows, order.order_items);
    }

    return res.json({
      message: "Pembayaran berhasil dikonfirmasi",
      order: {
        ...order,
        status: "paid",
        tickets,
      },
    });
  } catch (error) {
    console.error("[Confirm Order Error]:", error);

    return res.status(500).json({
      message: "Gagal mengonfirmasi pesanan",
      error: error.message,
    });
  }
});

// ======================================================
// GET /api/orders/:code/status
// Sinkronisasi status dari Midtrans.
// ======================================================

router.get("/:code/status", async (req, res) => {
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, order_code, user_id, total_amount, status, expires_at")
    .eq("order_code", req.params.code)
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (error || !order) {
    return res.status(404).json({
      message: "Pesanan tidak ditemukan",
    });
  }

  let verificationWarning = null;

  if (order.status !== "paid" && midtrans.isConfigured()) {
    try {
      const statusCheck = await midtrans.checkTransactionStatusDetailed(
        order.order_code
      );
      const midtransStatus = statusCheck.data;

      if (!midtransStatus && statusCheck.httpStatus === 403) {
        verificationWarning =
          "Verifikasi status langsung ke Midtrans Sandbox ditolak (403 Access denied). Pastikan MIDTRANS_SERVER_KEY memiliki izin Core API atau webhook notifikasi Midtrans aktif.";
      }

      if (midtransStatus) {
        const mappedStatus = midtrans.mapMidtransStatus(
          midtransStatus.transaction_status,
          midtransStatus.fraud_status
        );

        if (mappedStatus === "paid") {
          if (!isValidPaymentAmount(midtransStatus, order)) {
            console.error(
              `[Status Sync] Nominal pembayaran tidak cocok: ${order.order_code}`
            );

            return res.status(409).json({
              message: "Nominal pembayaran tidak sesuai pesanan.",
              status: order.status,
            });
          }

          await fulfillOrder(order);

          order.status = "paid";
        } else if (
          (mappedStatus === "cancelled" || mappedStatus === "expired") &&
          order.status !== mappedStatus
        ) {
          const { data: updatedOrder, error: statusError } = await supabase
            .from("orders")
            .update({ status: mappedStatus })
            .eq("id", order.id)
            .neq("status", "paid")
            .neq("status", mappedStatus)
            .select("id")
            .maybeSingle();

          if (statusError) {
            console.error("[Status Update Error]:", statusError.message);
          } else if (updatedOrder) {
            await releaseOrderSeatReservations(order.id);
            await createOrderNotification({
              userId: order.user_id,
              type: "pembayaran",
              title:
                mappedStatus === "expired"
                  ? "Pembayaran Kedaluwarsa"
                  : "Pembayaran Gagal",
              message:
                mappedStatus === "expired"
                  ? `Batas waktu pembayaran pesanan ${order.order_code} telah habis.`
                  : `Pembayaran pesanan ${order.order_code} dibatalkan atau gagal.`,
            });
          }

          order.status = mappedStatus;
        }
      }
    } catch (error) {
      console.warn("[Midtrans Status Sync Error]:", error.message);
    }
  }

  let ticketsReady = false;
  if (order.status === "paid") {
    let ticketState = await checkOrderTicketsReady(order.id);
    if (!ticketState.ready) {
      await fulfillOrder(order);
      ticketState = await checkOrderTicketsReady(order.id);
    }
    ticketsReady = ticketState.ready;
  }

  return res.json({
    order_code: order.order_code,
    status: order.status,
    total_amount: order.total_amount,
    expires_at: order.expires_at,
    tickets_ready: ticketsReady,
    verification_warning: verificationWarning,
  });
});

// ======================================================
// POST /api/orders/:code/snap-token
// Mendapatkan atau memperbarui Snap Token.
// ======================================================

router.post("/:code/snap-token", async (req, res) => {
  try {
    const { data: order, error } = await supabase
      .from("orders")
      .select(
        "id, order_code, user_id, total_amount, status, expires_at, events(title, start_at, end_at), order_items(id, quantity, unit_price, ticket_types(id, name))"
      )
      .eq("order_code", req.params.code)
      .eq("user_id", req.user.id)
      .maybeSingle();

    if (error || !order) {
      return res.status(404).json({
        message: "Pesanan tidak ditemukan",
      });
    }

    if (order.status !== "pending") {
      return res.status(400).json({
        message: `Pesanan sudah berstatus ${order.status}, tidak dapat melakukan pembayaran.`,
      });
    }

    if (isEventEnded(order.events)) {
      return res.status(400).json({
        message: "Event sudah berakhir. Pesanan ini tidak dapat dibayar.",
      });
    }

    if (!midtrans.isConfigured()) {
      return res.status(503).json({
        message: "Midtrans belum dikonfigurasi pada server.",
        midtrans_configured: false,
      });
    }

    // Jika waktu habis, cek status Midtrans terlebih dahulu.
    // Ini mencegah pesanan yang sudah dibayar dianggap expired
    // hanya karena webhook belum diterima.
    if (
      order.expires_at &&
      new Date(order.expires_at).getTime() <= Date.now()
    ) {
      try {
        const currentStatus = await midtrans.checkTransactionStatus(
          order.order_code
        );

        if (currentStatus) {
          const mappedStatus = midtrans.mapMidtransStatus(
            currentStatus.transaction_status,
            currentStatus.fraud_status
          );

          if (
            mappedStatus === "paid" &&
            isValidPaymentAmount(currentStatus, order)
          ) {
            await fulfillOrder(
              order,
              currentStatus.payment_type || "midtrans"
            );

            return res.status(409).json({
              message: "Pesanan sudah dibayar.",
              status: "paid",
            });
          }
        }
      } catch (error) {
        console.warn(
          "[Expired Order Status Check Warning]:",
          error.message
        );
      }

      const { error: expireError } = await supabase
        .from("orders")
        .update({ status: "expired" })
        .eq("id", order.id)
        .eq("status", "pending");

      if (expireError) {
        console.error("[Expire Order Error]:", expireError.message);
      } else {
        await releaseOrderSeatReservations(order.id);
        await createOrderNotification({
          userId: order.user_id,
          type: "pembayaran",
          title: "Pembayaran Kedaluwarsa",
          message: `Batas waktu pembayaran pesanan ${order.order_code} telah habis.`,
        });
      }

      return res.status(400).json({
        message: "Waktu pembayaran pesanan telah habis.",
      });
    }

    const itemDetails = (order.order_items || []).map((item) => ({
      id: String(item.ticket_types?.id || item.id),
      price: item.unit_price,
      quantity: item.quantity,
      name: `${order.events?.title || "Event"} - ${
        item.ticket_types?.name || "Tiket"
      }`.slice(0, 50),
    }));

    const buyer = await getBuyer(req.user.id);

    const snapResult = await midtrans.createSnapTransaction({
      orderId: order.order_code,
      grossAmount: order.total_amount,
      customerDetails: {
        name: buyer.name || req.user.name || "Customer",
        email: buyer.email || req.user.email || "customer@cuantix.com",
        phone: buyer.phone || req.user.phone || "",
      },
      itemDetails,
      expiresAt: order.expires_at,
    });

    const { error: tokenError } = await supabase
      .from("orders")
      .update({
        snap_token: snapResult.token,
      })
      .eq("id", order.id);

    if (tokenError) {
      console.warn("[Snap Token Save Warning]:", tokenError.message);
    }

    return res.json({
      snap_token: snapResult.token,
      redirect_url: snapResult.redirect_url,
    });
  } catch (error) {
    console.error("[Snap Token Error]:", error.message);

    return res.status(500).json({
      message: "Gagal membuat Snap Token Midtrans",
      error: error.message,
    });
  }
});

module.exports = router;
