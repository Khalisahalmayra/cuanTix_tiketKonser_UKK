const express = require("express");
const supabase = require("../config/database");
const { checkShift } = require("../utils/shift");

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
      .select(`
        id, name, email, phone, role, gate,
        shift_name, shift_start, shift_end,
        events ( title )
      `)
      .eq("id", req.session.user.id)
      .eq("role", "petugas")
      .single();

    if (error || !data) {
      console.error("Petugas profile query error:", error);

      return res.status(404).json({
        message: "Data petugas tidak ditemukan",
      });
    }

    // Di luar jam shift, profil tidak boleh diakses.
    const shiftError = checkShift(data);

    if (shiftError) {
      return res.status(403).json({
        message: shiftError,
      });
    }

    return res.json({
      data: {
        id: data.id,
        name: data.name,
        role: "Petugas Scan",
        gate: data.gate || "Belum ditentukan",
        shift_name: data.shift_name || "Shift",
        shift_start: String(data.shift_start).slice(0, 5),
        shift_end: String(data.shift_end).slice(0, 5),
        event_title: data.events?.title || "Belum ada event",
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