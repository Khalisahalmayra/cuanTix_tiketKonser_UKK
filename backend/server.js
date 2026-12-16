
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const session = require("express-session");

const supabase = require("./config/database");
const SupabaseSessionStore = require("./stores/supabaseSessionStore");

const authRoutes = require("./routes/auth");
const eventRoutes = require("./routes/events");
const adminRoutes = require("./routes/admin");
const orderRoutes = require("./routes/orders");
const eventSubmissionRoutes = require("./routes/event-submissions");
const petugasRoutes = require("./routes/petugas");
const ticketRoutes = require("./routes/tickets");
const wishlistRoutes = require("./routes/wishlists");
const notificationRoutes = require("./routes/notifications");

const app = express();

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET belum diatur di file .env");
}

const ALLOWED_ORIGINS = new Set([
  "http://localhost:3000",
  "http://localhost:8081",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:8081",
]);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return /^http:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)\d{1,3}\.\d{1,3}:(3000|8081)$/.test(
    origin
  );
}

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin tidak diizinkan oleh CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());

app.use(
  session({
    store: new SupabaseSessionStore(),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    },
  })
);

// TEST SERVER
app.get("/", (req, res) => {
  res.send("Backend UKK Ticketing berhasil berjalan!");
});

// AUTH
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/orders", orderRoutes);
// Alias untuk webhook notifikasi Midtrans jika diatur di /api/payment/notification
app.use("/api/payment", orderRoutes);
app.use("/api/event-submissions", eventSubmissionRoutes);
app.use("/api/petugas", petugasRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/wishlists", wishlistRoutes);
app.use("/api/notifications", notificationRoutes);

// KATEGORI
app.get("/api/categories", async (req, res) => {
  const { data, error } = await supabase.from("categories").select("*");

  if (error) {
    return res.status(500).json({
      message: "Gagal mengambil kategori",
      error: error.message,
    });
  }

  res.json(data);
});

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`Server berjalan di http://${HOST}:${PORT} (LAN port ${PORT})`);
});
