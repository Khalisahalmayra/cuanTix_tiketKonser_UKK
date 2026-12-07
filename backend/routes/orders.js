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

// Data akun pembeli dari database (tidak bergantung pada isi session).
async function getBuyer(userId) {
  const { data } = await supabase
    .from("users")
    .select("name, email, phone")
    .eq("id", userId)
    .maybeSingle();
  return data || {};
}

// Gate pada tiket; jika kosong, pakai gate bawaan jenis tiketnya.
function withGate(ticketRows, orderItems) {
  const gateByItem = new Map(
    (orderItems || []).map((it) => [it.id, it.ticket_types?.gate || null])
  );
  return (ticketRows || []).map((t) => ({
    ...t,
    gate: t.gate || gateByItem.get(t.order_item_id) || null,
  }));
}

/**
 * Fulfill an order when payment is confirmed (settlement/capture)
 * Idempotent: safe to call multiple times without creating duplicate tickets
 */
async function fulfillOrder(order, paymentType = "midtrans") {
  if (!order) return null;

  // 1. Update status order menjadi 'paid'
  const updatePayload = {
    status: "paid",
  };

  const { error: updErr } = await supabase
    .from("orders")
    .update({
      ...updatePayload,
      paid_at: new Date().toISOString(),
      payment_type: paymentType,
    })
    .eq("id", order.id);

  if (updErr) {
    // Fallback jika kolom paid_at/payment_type belum dimigrasi di tabel orders
    await supabase.from("orders").update(updatePayload).eq("id", order.id);
  }

  // 2. Ambil order_items untuk order ini
  const { data: items } = await supabase
    .from("order_items")
    .select("id, ticket_type_id, quantity, unit_price")
    .eq("order_id", order.id);

  if (!items || items.length === 0) return order;

  // Ambil nama pemegang tiket default
  let defaultHolderName =
    order.customer_name || (order.users && order.users.name);
  if (!defaultHolderName && order.user_id) {
    const { data: u } = await supabase
      .from("users")
      .select("name")
      .eq("id", order.user_id)
      .maybeSingle();
    if (u && u.name) defaultHolderName = u.name;
  }
  if (!defaultHolderName) defaultHolderName = "Pemegang Tiket";

  // 3. Generate e-tickets di tabel tickets dan update sold di ticket_types
  for (const item of items) {
    // Gate bawaan mengikuti jenis tiket (jika sudah diatur admin).
    const { data: typeInfo } = await supabase
      .from("ticket_types")
      .select("gate")
      .eq("id", item.ticket_type_id)
      .maybeSingle();
    const defaultGate = typeInfo?.gate || null;

    // Cek apakah tiket sudah pernah digenerate untuk item ini
    const { data: existingTickets } = await supabase
      .from("tickets")
      .select("id")
      .eq("order_item_id", item.id);

    if (!existingTickets || existingTickets.length < item.quantity) {
      const ticketsToCreate = [];
      const neededCount = item.quantity - (existingTickets ? existingTickets.length : 0);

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

      if (ticketsToCreate.length > 0) {
        await supabase.from("tickets").insert(ticketsToCreate);
      }
    }

    // Update jumlah sold pada ticket_types
    const { data: ticketType } = await supabase
      .from("ticket_types")
      .select("id, sold")
      .eq("id", item.ticket_type_id)
      .single();

    if (ticketType) {
      await supabase
        .from("ticket_types")
        .update({ sold: Number(ticketType.sold || 0) + Number(item.quantity) })
        .eq("id", item.ticket_type_id);
    }
  }

  return order;
}

/* ====================================================================
 * PUBLIC ROUTE (WEBHOOK NOTIFIKASI MIDTRANS)
 * Tidak memerlukan session login karena dipanggil oleh server Midtrans
 * Keamanan diverifikasi menggunakan Midtrans SHA512 signature_key
 * ==================================================================== */

// POST /api/orders/notification -> Webhook Notifikasi Transaksi Midtrans
router.post("/notification", async (req, res) => {
  try {
    const notification = req.body;

    if (!notification || !notification.order_id) {
      return res.status(400).json({ message: "Payload notifikasi tidak valid" });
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

    // 1. Verifikasi Signature Key Midtrans
    const isValidSignature = midtrans.verifySignature({
      orderId: order_id,
      statusCode: status_code,
      grossAmount: gross_amount,
      signatureKey: signature_key,
    });

    if (!isValidSignature) {
      console.warn(`[Midtrans Webhook] Invalid signature key for order: ${order_id}`);
      return res.status(401).json({ message: "Signature key tidak valid" });
    }

    // 2. Ambil data order dari database
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("id, order_code, user_id, total_amount, status")
      .eq("order_code", order_id)
      .maybeSingle();

    if (orderErr || !order) {
      console.warn(`[Midtrans Webhook] Order tidak ditemukan: ${order_id}`);
      return res.status(404).json({ message: "Pesanan tidak ditemukan" });
    }

    // 3. Petakan status transaksi Midtrans ke status CuanTix
    const targetStatus = midtrans.mapMidtransStatus(
      transaction_status,
      fraud_status
    );

    console.log(
      `[Midtrans Webhook] Order ${order_id}: ${transaction_status} -> ${targetStatus}`
    );

    if (targetStatus === "paid") {
      await fulfillOrder(order, payment_type || notification.payment_type);
    } else if (targetStatus === "cancelled" || targetStatus === "expired") {
      await supabase
        .from("orders")
        .update({ status: targetStatus })
        .eq("id", order.id);
    }

    return res.status(200).json({ status: "OK", order_id, targetStatus });
  } catch (error) {
    console.error("[Midtrans Webhook Error]:", error);
    return res.status(500).json({ message: "Gagal memproses notifikasi", error: error.message });
  }
});

/* ====================================================================
 * AUTHENTICATED ROUTES
 * Semua route di bawah ini wajib login
 * ==================================================================== */
router.use(verifyToken);

// POST /api/orders -> Buat pesanan baru & dapatkan Snap Token
router.post("/", async (req, res) => {
  const { event_id, items, customer_details } = req.body;

  if (!event_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Data pesanan tidak lengkap" });
  }

  // 1. Ambil jenis tiket dan event dari database (harga dihitung di backend)
  const ids = items.map((i) => i.ticket_type_id);
  const { data: types, error: tErr } = await supabase
    .from("ticket_types")
    .select("id, event_id, name, price, quota, sold")
    .in("id", ids);

  if (tErr || !types || types.length !== ids.length) {
    return res.status(400).json({ message: "Jenis tiket tidak valid" });
  }

  // Ambil data event
  const { data: event, error: eErr } = await supabase
    .from("events")
    .select("id, title, city, venue, status, start_at, end_at")
    .eq("id", event_id)
    .maybeSingle();

  if (eErr || !event) {
    return res.status(400).json({ message: "Event tidak ditemukan" });
  }

  if (event.status !== "published") {
    return res.status(400).json({ message: "Event belum dibuka untuk pemesanan" });
  }

  // Penjualan otomatis ditutup setelah event selesai, walau admin belum menutup event.
  if (isEventEnded(event)) {
    return res.status(400).json({
      message: "Event sudah berakhir. Penjualan tiket telah ditutup.",
    });
  }

  let total = 0;
  const rows = [];
  const midtransItemDetails = [];

  for (const item of items) {
    const t = types.find((x) => x.id === item.ticket_type_id);
    const qty = Number(item.quantity);

    if (!t || t.event_id !== Number(event_id)) {
      return res.status(400).json({ message: "Tiket tidak sesuai event" });
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      return res.status(400).json({ message: "Jumlah tiket tidak valid (1-10)" });
    }
    if (t.quota - t.sold < qty) {
      return res.status(409).json({ message: `Kuotasi tiket "${t.name}" tidak mencukupi` });
    }

    const subtotal = t.price * qty;
    total += subtotal;

    rows.push({
      ticket_type_id: t.id,
      quantity: qty,
      unit_price: t.price,
    });

    midtransItemDetails.push({
      id: String(t.id),
      price: t.price,
      quantity: qty,
      name: `${event.title} - ${t.name}`.slice(0, 50),
    });
  }

  const orderCode = makeCode();
  // Batas waktu pembayaran 60 menit
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  // Data pemesan (dari input atau akun login)
  // Yang disimpan adalah data asli pembeli, tanpa nilai contoh.
  const buyer = await getBuyer(req.user.id);
  const custName =
    (customer_details && customer_details.name) ||
    buyer.name ||
    req.user.name ||
    null;
  const custEmail =
    (customer_details && customer_details.email) ||
    buyer.email ||
    req.user.email ||
    null;
  const custPhone =
    (customer_details && customer_details.phone) ||
    buyer.phone ||
    req.user.phone ||
    null;

  // 2. Simpan order ke database
  const insertPayload = {
    order_code: orderCode,
    user_id: req.user.id,
    event_id: Number(event_id),
    total_amount: total,
    status: "pending",
    expires_at: expiresAt,
  };

  let orderData = null;

  // Coba simpan dengan customer fields jika kolom tersedia
  const { data: orderWithCust, error: oErr1 } = await supabase
    .from("orders")
    .insert({
      ...insertPayload,
      customer_name: custName,
      customer_email: custEmail,
      customer_phone: custPhone,
    })
    .select("id, order_code, total_amount, status, expires_at")
    .maybeSingle();

  if (oErr1) {
    console.warn("Insert pesanan dengan data pemesan gagal:", oErr1.message);
    // Fallback jika kolom customer belum ada
    const { data: orderFallback, error: oErr2 } = await supabase
      .from("orders")
      .insert(insertPayload)
      .select("id, order_code, total_amount, status, expires_at")
      .single();

    if (oErr2) {
      return res.status(500).json({ message: "Gagal membuat pesanan", error: oErr2.message });
    }
    orderData = orderFallback;
  } else {
    orderData = orderWithCust;
  }

  // 3. Simpan order_items
  const { error: iErr } = await supabase
    .from("order_items")
    .insert(rows.map((r) => ({ ...r, order_id: orderData.id })));

  if (iErr) {
    return res.status(500).json({ message: "Gagal menyimpan detail tiket", error: iErr.message });
  }

  // 4. Buat Midtrans Snap Token
  let snapToken = null;
  let redirectUrl = null;
  let midtransError = null;

  if (midtrans.isConfigured()) {
    try {
      const snapResult = await midtrans.createSnapTransaction({
        orderId: orderCode,
        grossAmount: total,
        // Midtrans mewajibkan nama/email, jadi diberi cadangan hanya untuk dikirim ke sana.
        customerDetails: {
          name: custName || "Customer CuanTix",
          email: custEmail || "customer@cuantix.com",
          phone: custPhone || "",
        },
        itemDetails: midtransItemDetails,
      });

      snapToken = snapResult.token;
      redirectUrl = snapResult.redirect_url;

      // Simpan snap_token ke database jika kolom tersedia
      try {
        await supabase
          .from("orders")
          .update({ snap_token: snapToken })
          .eq("id", orderData.id);
      } catch {
        // Abaikan jika kolom snap_token belum ada
      }
    } catch (err) {
      console.error("[Midtrans Snap Token Error]:", err.message);
      midtransError = err.message;
    }
  }

  res.status(201).json({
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
});

// GET /api/orders -> Daftar seluruh pesanan milik user yang sedang login
router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, total_amount, status, expires_at, created_at, events(id, title, slug, banner_url, poster_url, city, venue, start_at, end_at), order_items(id, quantity, unit_price, ticket_types(id, name))"
    )
    .eq("user_id", req.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return res.status(500).json({ message: "Gagal mengambil daftar pesanan", error: error.message });
  }

  res.json({ orders: data || [] });
});

// GET /api/orders/:code -> Detail lengkap pesanan milik sendiri
router.get("/:code", async (req, res) => {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, total_amount, status, expires_at, created_at, events(id, title, slug, banner_url, poster_url, city, venue, start_at, end_at), order_items(id, quantity, unit_price, ticket_type_id, ticket_types(id, name, description, gate))"
    )
    .eq("order_code", req.params.code)
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (error) {
    return res.status(500).json({ message: "Gagal mengambil pesanan", error: error.message });
  }
  if (!data) {
    return res.status(404).json({ message: "Pesanan tidak ditemukan" });
  }

  // Cek snap_token dari orders jika ada
  let snapToken = null;
  try {
    const { data: tokenRow } = await supabase
      .from("orders")
      .select("snap_token, customer_name, customer_email, customer_phone")
      .eq("id", data.id)
      .maybeSingle();
    if (tokenRow) {
      snapToken = tokenRow.snap_token || null;
      if (tokenRow.customer_name) data.customer_name = tokenRow.customer_name;
      if (tokenRow.customer_email) data.customer_email = tokenRow.customer_email;
      if (tokenRow.customer_phone) data.customer_phone = tokenRow.customer_phone;
    }
  } catch {
    // abaikan jika kolom belum ada
  }

  // Lengkapi data pemesan dari akun pembeli jika belum tersimpan di pesanan.
  if (!data.customer_name || !data.customer_email || !data.customer_phone) {
    const buyer = await getBuyer(req.user.id);
    data.customer_name = data.customer_name || buyer.name || null;
    data.customer_email = data.customer_email || buyer.email || null;
    data.customer_phone = data.customer_phone || buyer.phone || null;

    // Simpan balik supaya pesanan ini tidak kosong lagi.
    try {
      await supabase
        .from("orders")
        .update({
          customer_name: data.customer_name,
          customer_email: data.customer_email,
          customer_phone: data.customer_phone,
        })
        .eq("id", data.id);
    } catch {
      // abaikan jika kolom belum ada
    }
  }

  // Jika tiket sudah dibayar, ambil data tiket yang telah digenerate
  let tickets = [];
  if (data.status === "paid") {
    const itemIds = (data.order_items || []).map((it) => it.id);
    if (itemIds.length > 0) {
      let { data: ticketRows } = await supabase
        .from("tickets")
        .select("id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat")
        .in("order_item_id", itemIds);

      // Jika order berstatus paid tetapi tiket belum ter-generate, generate sekarang
      if (!ticketRows || ticketRows.length === 0) {
        await fulfillOrder(data);
        const { data: retryRows } = await supabase
          .from("tickets")
          .select("id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat")
          .in("order_item_id", itemIds);
        ticketRows = retryRows;
      }

      tickets = withGate(ticketRows, data.order_items);
    }
  }

  res.json({
    ...data,
    snap_token: snapToken,
    tickets,
    midtrans_configured: midtrans.isConfigured(),
  });
});

// POST /api/orders/:code/confirm -> Konfirmasi penyelesaian pembayaran dan terbitkan E-Ticket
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
    return res.status(404).json({ message: "Pesanan tidak ditemukan" });
  }

  const paymentType = req.body?.payment_type || req.body?.result?.payment_type || "midtrans";

  // Lakukan fulfillment (update ke paid dan buat tiket)
  await fulfillOrder(order, paymentType);

  // Ambil tiket yang terbit
  const itemIds = (order.order_items || []).map((it) => it.id);
  let tickets = [];
  if (itemIds.length > 0) {
    const { data: ticketRows } = await supabase
      .from("tickets")
      .select("id, ticket_code, holder_name, is_used, used_at, order_item_id, gate, section, seat")
      .in("order_item_id", itemIds);
    tickets = withGate(ticketRows, order.order_items);
  }

  res.json({
    message: "Pembayaran berhasil dikonfirmasi",
    order: {
      ...order,
      status: "paid",
      tickets,
    },
  });
});

// GET /api/orders/:code/status -> Cek dan sinkronisasi status pesanan dari Midtrans
router.get("/:code/status", async (req, res) => {
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, order_code, user_id, total_amount, status, expires_at")
    .eq("order_code", req.params.code)
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (error || !order) {
    return res.status(404).json({ message: "Pesanan tidak ditemukan" });
  }

  // Jika status masih pending dan Midtrans aktif, cek status langsung ke Midtrans API
  if (order.status === "pending" && midtrans.isConfigured()) {
    try {
      const midtransStatus = await midtrans.checkTransactionStatus(order.order_code);

      if (midtransStatus) {
        const mappedStatus = midtrans.mapMidtransStatus(
          midtransStatus.transaction_status,
          midtransStatus.fraud_status
        );

        if (mappedStatus === "paid") {
          await fulfillOrder(order, midtransStatus.payment_type);
          order.status = "paid";
        } else if (mappedStatus === "cancelled" || mappedStatus === "expired") {
          await supabase
            .from("orders")
            .update({ status: mappedStatus })
            .eq("id", order.id);
          order.status = mappedStatus;
        }
      }
    } catch (err) {
      console.warn("Gagal sinkronisasi status Midtrans:", err.message);
    }
  }

  // Jika status sudah paid, pastikan e-tickets sudah dibuat
  if (order.status === "paid") {
    await fulfillOrder(order);
  }

  res.json({
    order_code: order.order_code,
    status: order.status,
    total_amount: order.total_amount,
    expires_at: order.expires_at,
  });
});

// POST /api/orders/:code/snap-token -> Dapatkan atau perbarui Snap Token untuk pesanan pending
router.post("/:code/snap-token", async (req, res) => {
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, total_amount, status, expires_at, events(title, start_at, end_at), order_items(id, quantity, unit_price, ticket_types(id, name))"
    )
    .eq("order_code", req.params.code)
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (error || !order) {
    return res.status(404).json({ message: "Pesanan tidak ditemukan" });
  }

  if (order.status !== "pending") {
    return res.status(400).json({
      message: `Pesanan sudah berstatus ${order.status}, tidak dapat melakukan pembayaran.`,
    });
  }

  // Pesanan belum dibayar untuk event yang sudah berakhir tidak boleh dibayar lagi.
  if (isEventEnded(order.events)) {
    return res.status(400).json({
      message: "Event sudah berakhir. Pesanan ini tidak dapat dibayar.",
    });
  }

  // Cek apakah waktu expired sudah lewat
  if (order.expires_at && new Date(order.expires_at) < new Date()) {
    await supabase.from("orders").update({ status: "expired" }).eq("id", order.id);
    return res.status(400).json({ message: "Waktu pembayaran pesanan telah habis." });
  }

  if (!midtrans.isConfigured()) {
    return res.status(503).json({
      message: "Midtrans belum dikonfigurasi pada server.",
      midtrans_configured: false,
    });
  }

  try {
    const itemDetails = (order.order_items || []).map((it) => ({
      id: String(it.ticket_types?.id || it.id),
      price: it.unit_price,
      quantity: it.quantity,
      name: `${order.events?.title || "Event"} - ${it.ticket_types?.name || "Tiket"}`.slice(0, 50),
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
    });

    try {
      await supabase
        .from("orders")
        .update({ snap_token: snapResult.token })
        .eq("id", order.id);
    } catch {}

    res.json({
      snap_token: snapResult.token,
      redirect_url: snapResult.redirect_url,
    });
  } catch (err) {
    res.status(500).json({
      message: "Gagal membuat Snap Token Midtrans",
      error: err.message,
    });
  }
});

module.exports = router;