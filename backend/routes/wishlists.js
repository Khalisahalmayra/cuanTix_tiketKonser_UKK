
const express = require("express");
const supabase = require("../config/database");

const router = express.Router();

// Pastikan user sudah login
function requireLogin(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
  }

  next();
}

// GET: Ambil semua wishlist milik user
router.get("/", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const { data, error } = await supabase
      .from("wishlists")
      .select(`
        id,
        user_id,
        event_id,
        created_at,
        event:events (
          id,
          title,
          slug,
          banner_url,
          poster_url,
          city,
          venue,
          start_at,
          status
        )
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return res.json({
      message: "Wishlist berhasil diambil.",
      data: data || [],
    });
  } catch (error) {
    console.error("GET wishlist error:", error);

    return res.status(500).json({
      message: "Gagal mengambil wishlist.",
      error: error.message,
    });
  }
});

// POST: Tambahkan event ke wishlist
router.post("/", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const eventId = Number(req.body.event_id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({
        message: "Event ID tidak valid.",
      });
    }

    // Pastikan event tersedia
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id")
      .eq("id", eventId)
      .maybeSingle();

    if (eventError) throw eventError;

    if (!event) {
      return res.status(404).json({
        message: "Event tidak ditemukan.",
      });
    }

    const { data, error } = await supabase
      .from("wishlists")
      .upsert(
        {
          user_id: userId,
          event_id: eventId,
        },
        {
          onConflict: "user_id,event_id",
          ignoreDuplicates: true,
        }
      )
      .select()
      .maybeSingle();

    if (error) throw error;

    return res.status(200).json({
      message: "Event berhasil ditambahkan ke wishlist.",
      data,
    });
  } catch (error) {
    console.error("POST wishlist error:", error);

    return res.status(500).json({
      message: "Gagal menambahkan wishlist.",
      error: error.message,
    });
  }
});

// DELETE: Hapus event dari wishlist
router.delete("/:eventId", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const eventId = Number(req.params.eventId);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({
        message: "Event ID tidak valid.",
      });
    }

    const { data, error } = await supabase
      .from("wishlists")
      .delete()
      .eq("user_id", userId)
      .eq("event_id", eventId)
      .select();

    if (error) throw error;

    if (!data || data.length === 0) {
      return res.status(404).json({
        message: "Wishlist tidak ditemukan.",
      });
    }

    return res.json({
      message: "Event berhasil dihapus dari wishlist.",
      data,
    });
  } catch (error) {
    console.error("DELETE wishlist error:", error);

    return res.status(500).json({
      message: "Gagal menghapus wishlist.",
      error: error.message,
    });
  }
});

module.exports = router;
