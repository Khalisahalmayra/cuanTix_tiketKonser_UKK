const express = require("express");
const supabase = require("../config/database");
const { checkShift } = require("../utils/shift");
const { fetchAssignmentsByPetugasIds } = require("../utils/petugasAssignments");

const router = express.Router();

async function loadAuthenticatedPetugas(req, res) {
  if (!req.session?.user) {
    res.status(401).json({
      message: "Silakan login terlebih dahulu",
    });
    return null;
  }

  if (req.session.user.role !== "petugas") {
    res.status(403).json({
      message: "Akses khusus petugas",
    });
    return null;
  }

  const { data, error } = await supabase
    .from("users")
    .select(`
      id, name, email, phone, role, gate, event_id,
      shift_name, shift_start, shift_end,
      events ( id, title, status, start_at, city, venue )
    `)
    .eq("id", req.session.user.id)
    .eq("role", "petugas")
    .single();

  if (error || !data) {
    console.error("Petugas profile query error:", error);

    res.status(404).json({
      message: "Data petugas tidak ditemukan",
    });
    return null;
  }

  // Di luar jam shift, profil dan event penugasan tidak boleh diakses.
  const shiftError = checkShift(data);

  if (shiftError) {
    res.status(403).json({
      message: shiftError,
    });
    return null;
  }

  const { assignmentsByPetugas } = await fetchAssignmentsByPetugasIds([data]);
  const assignedEvents = assignmentsByPetugas.get(Number(data.id)) || [];

  return { data, assignedEvents };
}

// Profil petugas yang sedang login
router.get("/me", async (req, res) => {
  try {
    const loaded = await loadAuthenticatedPetugas(req, res);
    if (!loaded) return;

    const { data, assignedEvents } = loaded;
    const eventTitle =
      assignedEvents.length > 0
        ? assignedEvents.map((ev) => ev.title).join(", ")
        : data.events?.title || "Belum ada event";

    return res.json({
      data: {
        id: data.id,
        name: data.name,
        role: "Petugas Scan",
        gate: data.gate || "Belum ditentukan",
        shift_name: data.shift_name || "Shift",
        shift_start: String(data.shift_start).slice(0, 5),
        shift_end: String(data.shift_end).slice(0, 5),
        event_title: eventTitle,
        assigned_events: assignedEvents,
        event_ids: assignedEvents.map((ev) => ev.id),
      },
    });
  } catch (error) {
    console.error("Petugas profile error:", error);

    return res.status(500).json({
      message: "Gagal mengambil profil petugas",
    });
  }
});

// Daftar event yang menjadi tanggung jawab petugas yang sedang login
router.get("/events", async (req, res) => {
  try {
    const loaded = await loadAuthenticatedPetugas(req, res);
    if (!loaded) return;

    return res.json({
      data: loaded.assignedEvents,
    });
  } catch (error) {
    console.error("Petugas events error:", error);

    return res.status(500).json({
      message: "Gagal mengambil daftar event petugas",
    });
  }
});

module.exports = router;