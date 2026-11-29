const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");

/**
 * Midtrans Service untuk CuanTix
 * Mendukung Snap API dan Core API untuk verifikasi status transaksi
 */

function getConfig() {
  // Jika MIDTRANS_SERVER_KEY belum ada atau kosong di memory, coba baca ulang backend/.env
  if (!process.env.MIDTRANS_SERVER_KEY || process.env.MIDTRANS_SERVER_KEY.trim() === "") {
    try {
      dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
    } catch {}
  }

  const serverKey = (process.env.MIDTRANS_SERVER_KEY || "").trim();
  const clientKey = (process.env.MIDTRANS_CLIENT_KEY || "").trim();
  const isProduction =
    String(process.env.MIDTRANS_IS_PRODUCTION || "").toLowerCase() === "true";

  const snapBaseUrl = isProduction
    ? "https://app.midtrans.com/snap/v1"
    : "https://app.sandbox.midtrans.com/snap/v1";

  const coreApiBaseUrl = isProduction
    ? "https://api.midtrans.com/v2"
    : "https://api.sandbox.midtrans.com/v2";

  return {
    serverKey,
    clientKey,
    isProduction,
    snapBaseUrl,
    coreApiBaseUrl,
  };
}

function isConfigured() {
  const { serverKey } = getConfig();
  return Boolean(serverKey && serverKey.trim().length > 0);
}

function getAuthHeader() {
  const { serverKey } = getConfig();
  return "Basic " + Buffer.from(serverKey + ":").toString("base64");
}

/**
 * Membuat Snap Token dan redirect URL dari Midtrans
 */
async function createSnapTransaction({
  orderId,
  grossAmount,
  customerDetails = {},
  itemDetails = [],
}) {
  const { serverKey, snapBaseUrl } = getConfig();

  if (!serverKey) {
    throw new Error(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di file .env backend"
    );
  }

  const grossAmountNum = Math.round(Number(grossAmount));

  let mappedItems = (itemDetails || []).map((item) => ({
    id: String(item.id || item.ticket_type_id || "TKT").slice(0, 50),
    price: Math.round(Number(item.price || item.unit_price || 0)),
    quantity: Math.max(1, Number(item.quantity || 1)),
    name: String(item.name || item.ticket_name || "Tiket CuanTix").slice(0, 50),
  }));

  const sumItems = mappedItems.reduce((acc, it) => acc + it.price * it.quantity, 0);

  // Jika item details kosong atau totalnya tidak sama dengan gross_amount, gunakan fallback item tunggal
  if (mappedItems.length === 0 || sumItems !== grossAmountNum) {
    mappedItems = [
      {
        id: "ORDER-" + String(orderId).slice(0, 40),
        price: grossAmountNum,
        quantity: 1,
        name: "Total Pembayaran Tiket",
      },
    ];
  }

  const payload = {
    transaction_details: {
      order_id: String(orderId),
      gross_amount: grossAmountNum,
    },
    item_details: mappedItems,
    customer_details: {
      first_name: customerDetails.name || customerDetails.first_name || "Customer",
      email: customerDetails.email || "customer@cuantix.com",
      phone: customerDetails.phone || "",
    },
    usage_limit: 5,
  };

  const response = await fetch(`${snapBaseUrl}/transactions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    const errorMsg =
      (data.error_messages && data.error_messages.join(", ")) ||
      data.message ||
      `Midtrans Snap Error (${response.status})`;
    throw new Error(errorMsg);
  }

  return {
    token: data.token,
    redirect_url: data.redirect_url,
  };
}

/**
 * Memverifikasi signature key notifikasi webhook Midtrans
 * Format SHA512: order_id + status_code + gross_amount + ServerKey
 */
function verifySignature({ orderId, statusCode, grossAmount, signatureKey }) {
  const { serverKey } = getConfig();
  if (!serverKey || !signatureKey) return false;

  const raw = `${orderId}${statusCode}${grossAmount}${serverKey}`;
  const computed = crypto.createHash("sha512").update(raw).digest("hex");

  return computed.toLowerCase() === String(signatureKey).toLowerCase();
}

/**
 * Mengecek status transaksi langsung ke Midtrans Core API
 */
async function checkTransactionStatus(orderId) {
  const { serverKey, coreApiBaseUrl } = getConfig();

  if (!serverKey) {
    return null;
  }

  try {
    const response = await fetch(`${coreApiBaseUrl}/${encodeURIComponent(orderId)}/status`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(),
      },
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.status_message || `HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Gagal memeriksa status Midtrans:", error.message);
    return null;
  }
}

/**
 * Memetakan transaction_status Midtrans ke status order CuanTix
 * Sesuai check constraint orders_status_check ('pending', 'paid', 'cancelled', 'expired')
 */
function mapMidtransStatus(transactionStatus, fraudStatus) {
  const s = String(transactionStatus || "").toLowerCase();
  const f = String(fraudStatus || "").toLowerCase();

  if (s === "capture") {
    return f === "challenge" ? "pending" : "paid";
  }

  if (s === "settlement") {
    return "paid";
  }

  if (s === "pending") {
    return "pending";
  }

  if (s === "deny" || s === "cancel") {
    return "cancelled";
  }

  if (s === "expire") {
    return "expired";
  }

  return "pending";
}

module.exports = {
  getConfig,
  isConfigured,
  createSnapTransaction,
  verifySignature,
  checkTransactionStatus,
  mapMidtransStatus,
};
