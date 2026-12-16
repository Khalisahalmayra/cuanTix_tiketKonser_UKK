
const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");

function getConfig() {
  if (
    !process.env.MIDTRANS_SERVER_KEY ||
    process.env.MIDTRANS_SERVER_KEY.trim() === ""
  ) {
    try {
      dotenv.config({
        path: path.resolve(__dirname, "../.env"),
        override: true,
      });
    } catch {}
  }

  const serverKey = (process.env.MIDTRANS_SERVER_KEY || "").trim();
  const clientKey = (process.env.MIDTRANS_CLIENT_KEY || "").trim();

  const isProduction =
    String(process.env.MIDTRANS_IS_PRODUCTION || "").toLowerCase() ===
    "true";

  return {
    serverKey,
    clientKey,
    isProduction,
    snapBaseUrl: isProduction
      ? "https://app.midtrans.com/snap/v1"
      : "https://app.sandbox.midtrans.com/snap/v1",
    coreApiBaseUrl: isProduction
      ? "https://api.midtrans.com/v2"
      : "https://api.sandbox.midtrans.com/v2",
  };
}

function isConfigured() {
  return Boolean(getConfig().serverKey);
}

function getAuthHeader() {
  const { serverKey } = getConfig();

  return (
    "Basic " +
    Buffer.from(serverKey + ":").toString("base64")
  );
}

// Format waktu sekarang untuk konfigurasi expiry Midtrans.
function formatMidtransStartTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")} ${get(
    "hour"
  )}:${get("minute")}:${get("second")} +0700`;
}

async function createSnapTransaction({
  orderId,
  grossAmount,
  customerDetails = {},
  itemDetails = [],
  expiresAt,
}) {
  const { serverKey, snapBaseUrl } = getConfig();

  if (!serverKey) {
    throw new Error(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di backend/.env"
    );
  }

  const expiryTimestamp = new Date(expiresAt).getTime();
  const now = Date.now();

  if (!expiresAt || !Number.isFinite(expiryTimestamp)) {
    throw new Error("Waktu kedaluwarsa pesanan tidak valid.");
  }

  if (expiryTimestamp <= now) {
    throw new Error("Waktu pembayaran pesanan sudah habis.");
  }

  // Hitung sisa waktu berdasarkan deadline pesanan.
  const remainingMinutes = Math.max(
    1,
    Math.ceil((expiryTimestamp - now) / 60000)
  );

  const grossAmountNum = Math.round(Number(grossAmount));

  if (!Number.isFinite(grossAmountNum) || grossAmountNum <= 0) {
    throw new Error("Total pembayaran tidak valid.");
  }

  let mappedItems = (itemDetails || []).map((item) => ({
    id: String(
      item.id || item.ticket_type_id || "TKT"
    ).slice(0, 50),
    price: Math.round(
      Number(item.price || item.unit_price || 0)
    ),
    quantity: Math.max(
      1,
      Number(item.quantity || 1)
    ),
    name: String(
      item.name || item.ticket_name || "Tiket CuanTix"
    ).slice(0, 50),
  }));

  const sumItems = mappedItems.reduce(
    (total, item) =>
      total + item.price * item.quantity,
    0
  );

  if (
    mappedItems.length === 0 ||
    sumItems !== grossAmountNum
  ) {
    mappedItems = [
      {
        id: `ORDER-${String(orderId).slice(0, 40)}`,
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
      first_name:
        customerDetails.name ||
        customerDetails.first_name ||
        "Customer",
      email:
        customerDetails.email ||
        "customer@cuantix.com",
      phone: customerDetails.phone || "",
    },

    usage_limit: 5,

    expiry: {
      start_time: formatMidtransStartTime(new Date()),
      unit: "minutes",
      duration: remainingMinutes,
    },
  };

  const response = await fetch(
    `${snapBaseUrl}/transactions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: getAuthHeader(),
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    const errorMessage =
      (data.error_messages &&
        data.error_messages.join(", ")) ||
      data.message ||
      `Midtrans Snap Error (${response.status})`;

    throw new Error(errorMessage);
  }

  return {
    token: data.token,
    redirect_url: data.redirect_url,
  };
}

function verifySignature({
  orderId,
  statusCode,
  grossAmount,
  signatureKey,
}) {
  const { serverKey } = getConfig();

  if (!serverKey || !signatureKey) {
    return false;
  }

  const raw =
    `${orderId}${statusCode}${grossAmount}${serverKey}`;

  const computed = crypto
    .createHash("sha512")
    .update(raw)
    .digest("hex");

  return (
    computed.toLowerCase() ===
    String(signatureKey).toLowerCase()
  );
}

async function checkTransactionStatusDetailed(orderId) {
  const { serverKey, coreApiBaseUrl } = getConfig();

  if (!serverKey) {
    return {
      ok: false,
      httpStatus: 503,
      notFound: false,
      errorMessage: "MIDTRANS_SERVER_KEY belum dikonfigurasi.",
      data: null,
    };
  }

  try {
    const response = await fetch(
      `${coreApiBaseUrl}/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: getAuthHeader(),
        },
      }
    );

    if (response.status === 404) {
      return {
        ok: false,
        httpStatus: 404,
        notFound: true,
        errorMessage: "Transaksi belum tercatat di Midtrans.",
        data: null,
      };
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const msg =
        errorData.status_message ||
        errorData.error ||
        `HTTP ${response.status}`;

      console.error("Gagal memeriksa status Midtrans:", msg);

      return {
        ok: false,
        httpStatus: response.status,
        notFound: false,
        errorMessage: msg,
        data: null,
      };
    }

    const data = await response.json();
    return {
      ok: true,
      httpStatus: response.status,
      notFound: false,
      errorMessage: null,
      data,
    };
  } catch (error) {
    console.error(
      "Gagal memeriksa status Midtrans:",
      error.message
    );

    return {
      ok: false,
      httpStatus: 502,
      notFound: false,
      errorMessage: error.message,
      data: null,
    };
  }
}

async function checkTransactionStatus(orderId) {
  const result = await checkTransactionStatusDetailed(orderId);
  return result.data;
}

function mapMidtransStatus(
  transactionStatus,
  fraudStatus
) {
  const status = String(
    transactionStatus || ""
  ).toLowerCase();

  const fraud = String(
    fraudStatus || ""
  ).toLowerCase();

  if (status === "capture") {
    return fraud === "challenge" ? "pending" : "paid";
  }

  if (status === "settlement") {
    return "paid";
  }

  if (status === "pending") {
    return "pending";
  }

  if (status === "deny" || status === "cancel") {
    return "cancelled";
  }

  if (status === "expire") {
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
  checkTransactionStatusDetailed,
  mapMidtransStatus,
};
