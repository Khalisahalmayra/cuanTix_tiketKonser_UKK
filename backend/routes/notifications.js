
const express = require("express");
const supabase = require("../config/database");

const router = express.Router();

const ALLOWED_TYPES = [
  "pembayaran",
  "tiket",
  "event",
  "promo",
  "sistem",
];

function requireLogin(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
  }

  next();
}

// GET: Ambil notifikasi milik user
router.get("/", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const { data, error } = await supabase
      .from("notifications")
      .select(
        "id, type, title, message, href, is_read, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return res.json({
      message: "Notifikasi berhasil diambil.",
      data: data || [],
    });
  } catch (error) {
    console.error("GET notifications error:", error);

    return res.status(500).json({
      message: "Gagal mengambil notifikasi.",
      error: error.message,
    });
  }
});

// PATCH: Tandai satu notifikasi sudah dibaca
router.patch("/:id/read", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "ID notifikasi tidak valid.",
      });
    }

    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        message: "Notifikasi tidak ditemukan.",
      });
    }

    return res.json({
      message: "Notifikasi berhasil ditandai sudah dibaca.",
      data,
    });
  } catch (error) {
    console.error("PATCH notification error:", error);

    return res.status(500).json({
      message: "Gagal memperbarui notifikasi.",
      error: error.message,
    });
  }
});

// PATCH: Tandai semua notifikasi sudah dibaca
router.patch("/read-all", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);

    if (error) throw error;

    return res.json({
      message: "Semua notifikasi berhasil ditandai sudah dibaca.",
    });
  } catch (error) {
    console.error("PATCH all notifications error:", error);

    return res.status(500).json({
      message: "Gagal memperbarui semua notifikasi.",
      error: error.message,
    });
  }
});

// DELETE: Hapus satu notifikasi
router.delete("/:id", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "ID notifikasi tidak valid.",
      });
    }

    const { data, error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select();

    if (error) throw error;

    if (!data || data.length === 0) {
      return res.status(404).json({
        message: "Notifikasi tidak ditemukan.",
      });
    }

    return res.json({
      message: "Notifikasi berhasil dihapus.",
    });
  } catch (error) {
    console.error("DELETE notification error:", error);

    return res.status(500).json({
      message: "Gagal menghapus notifikasi.",
      error: error.message,
    });
  }
});

module.exports = router;
