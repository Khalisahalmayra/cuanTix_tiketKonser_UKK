
const express = require("express");
const supabase = require("../config/database");
const { verifyToken } = require("../middleware/auth");
const midtrans = require("../services/midtrans");
const { isEventEnded } = require("../utils/eventSale");

const router = express.Router();

const makeCode = () =>
  "CTX-" +
  Date.now().toString(36).toUpperCase() +
  Math.random().toString(36).slice(2, 6).toUpperCase();

// ======================================================
// HELPER
// ======================================================

// Data akun pembeli dari database.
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

// Gate pada tiket; jika kosong, pakai gate bawaan jenis tiketnya.
function withGate(ticketRows, orderItems) {
  const gateByItem = new Map(
    (orderItems || []).map((it) => [
      it.id,
      it.ticket_types?.gate || null,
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

// Membuat notifikasi dan mencegah duplikasi.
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
    console.error(
      "[Notification Check Error]:",
      checkError.message
    );
    return;
  }

  if (existing) {
    console.log(
      `[Notification Skip] Notifikasi ${type} sudah tersedia untuk order: ${message}`
    );
    return;
  }

  const { error: insertError } = await supabase
    .from("notifications")
    .insert({
      user_id: userId,
      type,
      title,
      message,
    });

  if (insertError) {
    console.error(
      "[Notification Insert Error]:",
      insertError.message
    );
  } else {
    console.log(
      `[Notification Success] ${type} untuk user ${userId}: ${title}`
    );
  }
}

// ======================================================
// FULFILL ORDER
// ======================================================

/**
 * Memproses pesanan setelah pembayaran berhasil.
 * Membuat tiket dan notifikasi.
 */
async function fulfillOrder(order, paymentType = "midtrans") {
  if (!order) return null;

  // 1. Update status order menjadi paid.
  const { error: updateError } = await supabase
    .from("orders")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      payment_type: paymentType,
    })
    .eq("id", order.id);

  if (updateError) {
    console.warn(
      "[Order Update Warning]:",
      updateError.message
    );

    // Fallback jika kolom paid_at/payment_type belum tersedia.
    const { error: fallbackError } = await supabase
      .from("orders")
      .update({ status: "paid" })
      .eq("id", order.id);

    if (fallbackError) {
      console.error(
        "[Order Update Error]:",
        fallbackError.message
      );
      throw fallbackError;
    }
  }

  // 2. Buat notifikasi pembayaran berhasil.
  await createOrderNotification({
    userId: order.user_id,
    type: "pembayaran",
    title: "Pembayaran Berhasil",
    message: `Pembayaran pesanan ${order.order_code} berhasil dikonfirmasi.`,
  });

  // 3. Ambil order_items.
  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("id, ticket_type_id, quantity, unit_price")
    .eq("order_id", order.id);

  if (itemsError) {
    console.error(
      "[Order Items Error]:",
      itemsError.message
    );
    throw itemsError;
  }

  if (!items || items.length === 0) {
    console.warn(
      `[Fulfill Order] Tidak ada order_items untuk ${order.order_code}`
    );
    return order;
  }

  // 4. Ambil nama pemegang tiket.
  let defaultHolderName =
    order.customer_name ||
    (order.users && order.users.name);

  if (!defaultHolderName && order.user_id) {
    const { data: user } = await supabase
      .from("users")
      .select("name")
      .eq("id", order.user_id)
      .maybeSingle();

    if (user?.name) {
      defaultHolderName = user.name;
    }
  }

  if (!defaultHolderName) {
    defaultHolderName = "Pemegang Tiket";
  }

  // 5. Generate tiket.
  for (const item of items) {
    const { data: typeInfo } = await supabase
      .from("ticket_types")
      .select("gate")
      .eq("id", item.ticket_type_id)
      .maybeSingle();

    const defaultGate = typeInfo?.gate || null;

    // Cek tiket yang sudah dibuat untuk order_item ini.
    const {
      data: existingTickets,
      error: ticketCheckError,
    } = await supabase
      .from("tickets")
      .select("id")
      .eq("order_item_id", item.id);

    if (ticketCheckError) {
      console.error(
        "[Ticket Check Error]:",
        ticketCheckError.message
      );
      throw ticketCheckError;
    }

    const existingCount = existingTickets
      ? existingTickets.length
      : 0;

    const neededCount = Math.max(
      0,
      Number(item.quantity) - existingCount
    );

    // Buat hanya tiket yang belum tersedia.
    if (neededCount > 0) {
      const ticketsToCreate = [];

      for (let i = 0; i < neededCount; i++) {
        const ticketCode =
          "TKT-" +
          Date.now().toString(36).toUpperCase() +
          Math.random().toString(36).slice(2, 6).toUpperCase();

        ticketsToCreate.push({
          order_item_id: item.id,
          ticket_code: ticketCode,
          holder_name: defaultHolderName,
          is_used: false,
          gate: defaultGate,
        });
      }

      const { error: insertTicketError } = await supabase
        .from("tickets")
        .insert(ticketsToCreate);

      if (insertTicketError) {
        console.error(
          "[Ticket Insert Error]:",
          insertTicketError.message
        );
        throw insertTicketError;
      }

      // Tambah sold hanya sebanyak tiket yang baru dibuat.
      const { data: ticketType, error: typeError } =
        await supabase
          .from("ticket_types")
          .select("id, sold")
          .eq("id", item.ticket_type_id)
          .single();

      if (typeError) {
        console.error(
          "[Ticket Type Error]:",
          typeError.message
        );
      } else if (ticketType) {
        const { error: soldError } = await supabase
          .from("ticket_types")
          .update({
            sold:
              Number(ticketType.sold || 0) +
              neededCount,
          })
          .eq("id", item.ticket_type_id);

        if (soldError) {
          console.error(
            "[Update Sold Error]:",
            soldError.message
          );
        }
      }
    }
  }

  // 6. Notifikasi tiket tersedia.
  await createOrderNotification({
    userId: order.user_id,
    type: "tiket",
    title: "E-Tiket Sudah Terbit",
    message: `E-tiket untuk pesanan ${order.order_code} sudah tersedia. Silakan cek tiketmu.`,
  });

  return order;
}

// ======================================================
// PUBLIC ROUTE - MIDTRANS WEBHOOK
// ======================================================

// POST /api/orders/notification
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

    // Verifikasi signature Midtrans.
    const isValidSignature = midtrans.verifySignature({
      orderId: order_id,
      statusCode: status_code,
      grossAmount: gross_amount,
      signatureKey: signature_key,
    });

    if (!isValidSignature) {
      console.warn(
        `[Midtrans Webhook] Invalid signature: ${order_id}`
      );

      return res.status(401).json({
        message: "Signature key tidak valid",
      });
    }

    // Ambil pesanan.
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(
        "id, order_code, user_id, total_amount, status"
      )
      .eq("order_code", order_id)
      .maybeSingle();

    if (orderError || !order) {
      console.warn(
        `[Midtrans Webhook] Order tidak ditemukan: ${order_id}`
      );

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
      await fulfillOrder(
        order,
        payment_type || "midtrans"
      );
    } else if (
      targetStatus === "cancelled" ||
      targetStatus === "expired"
    ) {
      if (order.status !== targetStatus) {
        const { error: statusError } = await supabase
          .from("orders")
          .update({ status: targetStatus })
          .eq("id", order.id);

        if (statusError) {
          console.error(
            "[Order Status Error]:",
            statusError.message
          );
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
    const { event_id, items, customer_details } = req.body;

    if (
      !event_id ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        message: "Data pesanan tidak lengkap",
      });
    }

    const ids = items.map(
      (item) => item.ticket_type_id
    );

    const { data: types, error: typeError } =
      await supabase
        .from("ticket_types")
        .select("id, event_id, name, price, quota, sold")
        .in("id", ids);

    if (
      typeError ||
      !types ||
      types.length !== ids.length
    ) {
      return res.status(400).json({
        message: "Jenis tiket tidak valid",
      });
    }

    const { data: event, error: eventError } =
      await supabase
        .from("events")
        .select(
          "id, title, city, venue, status, start_at, end_at"
        )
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
        message:
          "Event sudah berakhir. Penjualan tiket telah ditutup.",
      });
    }

    let total = 0;
    const rows = [];
    const midtransItemDetails = [];

    for (const item of items) {
      const ticketType = types.find(
        (type) => type.id === item.ticket_type_id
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

      if (
        !Number.isInteger(qty) ||
        qty < 1 ||
        qty > 10
      ) {
        return res.status(400).json({
          message: "Jumlah tiket tidak valid (1-10)",
        });
      }

      if (ticketType.quota - ticketType.sold < qty) {
        return res.status(409).json({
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
        name:
          `${event.title} - ${ticketType.name}`.slice(
            0,
            50
          ),
      });
    }

    const orderCode = makeCode();
    const expiresAt = new Date(
      Date.now() + 60 * 60 * 1000
    ).toISOString();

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

    // Simpan pesanan dengan data customer.
    const { data: orderWithCustomer, error: customerError } =
      await supabase
        .from("orders")
        .insert({
          ...insertPayload,
          customer_name: custName,
          customer_email: custEmail,
          customer_phone: custPhone,
        })
        .select(
          "id, order_code, total_amount, status, expires_at"
        )
        .maybeSingle();

    if (customerError) {
      console.warn(
        "[Insert Order Warning]:",
        customerError.message
      );

      // Fallback jika kolom customer belum tersedia.
      const { data: fallbackOrder, error: fallbackError } =
        await supabase
          .from("orders")
          .insert(insertPayload)
          .select(
            "id, order_code, total_amount, status, expires_at"
          )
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

    // Simpan detail tiket.
    const { error: itemError } = await supabase
      .from("order_items")
      .insert(
        rows.map((row) => ({
          ...row,
          order_id: orderData.id,
        }))
      );

    if (itemError) {
      return res.status(500).json({
        message: "Gagal menyimpan detail tiket",
        error: itemError.message,
      });
    }

    // Buat Snap Token.
    let snapToken = null;
    let redirectUrl = null;
    let midtransError = null;

    if (midtrans.isConfigured()) {
      try {
        const snapResult =
          await midtrans.createSnapTransaction({
            orderId: orderCode,
            grossAmount: total,
            customerDetails: {
              name: custName || "Customer CuanTix",
              email:
                custEmail || "customer@cuantix.com",
              phone: custPhone || "",
            },
            itemDetails: midtransItemDetails,
          });

        snapToken = snapResult.token;
        redirectUrl = snapResult.redirect_url;

        const { error: tokenError } = await supabase
          .from("orders")
          .update({ snap_token: snapToken })
          .eq("id", orderData.id);

        if (tokenError) {
          console.warn(
            "[Save Snap Token Warning]:",
            tokenError.message
          );
        }
      } catch (error) {
        console.error(
          "[Midtrans Snap Token Error]:",
          error.message
        );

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

  // Ambil Snap Token dan data customer.
  let snapToken = null;

  try {
    const { data: tokenRow } = await supabase
      .from("orders")
      .select(
        "snap_token, customer_name, customer_email, customer_phone"
      )
      .eq("id", data.id)
      .maybeSingle();

    if (tokenRow) {
      snapToken = tokenRow.snap_token || null;

      if (tokenRow.customer_name) {
        data.customer_name = tokenRow.customer_name;
      }

      if (tokenRow.customer_email) {
        data.customer_email = tokenRow.customer_email;
      }

      if (tokenRow.customer_phone) {
        data.customer_phone = tokenRow.customer_phone;
      }
    }
  } catch (error) {
    console.warn(
      "[Get Customer Data Warning]:",
      error.message
    );
  }

  // Lengkapi data customer dari akun.
  if (
    !data.customer_name ||
    !data.customer_email ||
    !data.customer_phone
  ) {
    const buyer = await getBuyer(req.user.id);

    data.customer_name =
      data.customer_name || buyer.name || null;

    data.customer_email =
      data.customer_email || buyer.email || null;

    data.customer_phone =
      data.customer_phone || buyer.phone || null;

    const { error: customerUpdateError } =
      await supabase
        .from("orders")
        .update({
          customer_name: data.customer_name,
          customer_email: data.customer_email,
          customer_phone: data.customer_phone,
        })
        .eq("id", data.id);

    if (customerUpdateError) {
      console.warn(
        "[Customer Update Warning]:",
        customerUpdateError.message
      );
    }
  }

  // Jika sudah paid, pastikan tiket tersedia.
  let tickets = [];

  if (data.status === "paid") {
    const itemIds = (data.order_items || []).map(
      (item) => item.id
    );

    if (itemIds.length > 0) {
      let { data: ticketRows, error: ticketError } =
        await supabase
          .from("tickets")
          .select(
            "id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat"
          )
          .in("order_item_id", itemIds);

      if (ticketError) {
        console.error(
          "[Get Tickets Error]:",
          ticketError.message
        );
      }

      // Jalankan fulfillment juga untuk order lama yang sudah paid.
      // user_id ikut tersedia dalam data.
      await fulfillOrder(data);

      // Ambil ulang tiket setelah fulfillment.
      const { data: retryRows } = await supabase
        .from("tickets")
        .select(
          "id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat"
        )
        .in("order_item_id", itemIds);

      ticketRows = retryRows || ticketRows || [];

      tickets = withGate(
        ticketRows,
        data.order_items
      );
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
// Konfirmasi pembayaran dan terbitkan e-ticket.
// ======================================================

router.post("/:code/confirm", async (req, res) => {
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

  const paymentType =
    req.body?.payment_type ||
    req.body?.result?.payment_type ||
    "midtrans";

  try {
    await fulfillOrder(order, paymentType);

    const itemIds = (order.order_items || []).map(
      (item) => item.id
    );

    let tickets = [];

    if (itemIds.length > 0) {
      const { data: ticketRows } = await supabase
        .from("tickets")
        .select(
          "id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat"
        )
        .in("order_item_id", itemIds);

      tickets = withGate(
        ticketRows,
        order.order_items
      );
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
    .select(
      "id, order_code, user_id, total_amount, status, expires_at"
    )
    .eq("order_code", req.params.code)
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (error || !order) {
    return res.status(404).json({
      message: "Pesanan tidak ditemukan",
    });
  }

  // Cek status langsung ke Midtrans jika masih pending.
  if (
    order.status === "pending" &&
    midtrans.isConfigured()
  ) {
    try {
      const midtransStatus =
        await midtrans.checkTransactionStatus(
          order.order_code
        );

      if (midtransStatus) {
        const mappedStatus =
          midtrans.mapMidtransStatus(
            midtransStatus.transaction_status,
            midtransStatus.fraud_status
          );

        if (mappedStatus === "paid") {
          await fulfillOrder(
            order,
            midtransStatus.payment_type
          );

          order.status = "paid";
        } else if (
          mappedStatus === "cancelled" ||
          mappedStatus === "expired"
        ) {
          const { error: statusError } =
            await supabase
              .from("orders")
              .update({ status: mappedStatus })
              .eq("id", order.id);

          if (statusError) {
            console.error(
              "[Status Update Error]:",
              statusError.message
            );
          } else {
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
      console.warn(
        "[Midtrans Status Sync Error]:",
        error.message
      );
    }
  }

  // Jika sudah paid, pastikan tiket dan notifikasi tersedia.
  if (order.status === "paid") {
    await fulfillOrder(order);
  }

  return res.json({
    order_code: order.order_code,
    status: order.status,
    total_amount: order.total_amount,
    expires_at: order.expires_at,
  });
});

// ======================================================
// POST /api/orders/:code/snap-token
// Mendapatkan atau memperbarui Snap Token.
// ======================================================

router.post("/:code/snap-token", async (req, res) => {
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
      message:
        "Event sudah berakhir. Pesanan ini tidak dapat dibayar.",
    });
  }

  // Cek apakah waktu pembayaran sudah habis.
  if (
    order.expires_at &&
    new Date(order.expires_at) < new Date()
  ) {
    const { error: expireError } = await supabase
      .from("orders")
      .update({ status: "expired" })
      .eq("id", order.id);

    if (expireError) {
      console.error(
        "[Expire Order Error]:",
        expireError.message
      );
    } else {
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

  if (!midtrans.isConfigured()) {
    return res.status(503).json({
      message: "Midtrans belum dikonfigurasi pada server.",
      midtrans_configured: false,
    });
  }

  try {
    const itemDetails = (
      order.order_items || []
    ).map((item) => ({
      id: String(
        item.ticket_types?.id || item.id
      ),
      price: item.unit_price,
      quantity: item.quantity,
      name: `${
        order.events?.title || "Event"
      } - ${
        item.ticket_types?.name || "Tiket"
      }`.slice(0, 50),
    }));

    const buyer = await getBuyer(req.user.id);

    const snapResult =
      await midtrans.createSnapTransaction({
        orderId: order.order_code,
        grossAmount: order.total_amount,
        customerDetails: {
          name:
            buyer.name ||
            req.user.name ||
            "Customer",
          email:
            buyer.email ||
            req.user.email ||
            "customer@cuantix.com",
          phone:
            buyer.phone ||
            req.user.phone ||
            "",
        },
        itemDetails,
      });

    const { error: tokenError } = await supabase
      .from("orders")
      .update({
        snap_token: snapResult.token,
      })
      .eq("id", order.id);

    if (tokenError) {
      console.warn(
        "[Snap Token Save Warning]:",
        tokenError.message
      );
    }

    return res.json({
      snap_token: snapResult.token,
      redirect_url: snapResult.redirect_url,
    });
  } catch (error) {
    console.error(
      "[Snap Token Error]:",
      error.message
    );

    return res.status(500).json({
      message: "Gagal membuat Snap Token Midtrans",
      error: error.message,
    });
  }
});

module.exports = router;
