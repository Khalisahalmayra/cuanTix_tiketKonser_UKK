
const express = require("express");
const supabase = require("../config/database");

const router = express.Router();

// Profil petugas yang sedang login
router.get("/me", async (req, res) => {
  try {
    if (!req.session?.user) {
      return res.status(401).json({
        message: "Silakan login terlebih dahulu",
      });
    }

    if (req.session.user.role !== "petugas") {
      return res.status(403).json({
        message: "Akses khusus petugas",
      });
    }

    const { data, error } = await supabase
      .from("users")
      .select("id, name, email, phone, role, created_at")
      .eq("id", req.session.user.id)
      .eq("role", "petugas")
      .single();

    if (error || !data) {
      return res.status(404).json({
        message: "Data petugas tidak ditemukan",
      });
    }

 
return res.json({
  data: {
    id: data.id,
    name: data.name,
    role: "Petugas Scan",
    gate: "Belum ditentukan",
    shift_name: "Shift 1",
    shift_start: "08:00",
    shift_end: "16:00",
    event_title: "Belum ada event",
    online_since: data.created_at,
  },
});

  } catch (error) {
    console.error("Petugas profile error:", error);

    return res.status(500).json({
      message: "Gagal mengambil profil petugas",
    });
  }
});

module.exports = router;
