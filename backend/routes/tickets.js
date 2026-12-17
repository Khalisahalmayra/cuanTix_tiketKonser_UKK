const express = require("express");
const supabase = require("../config/database");
const { checkShift } = require("../utils/shift");
const { fetchAssignmentsByPetugasIds } = require("../utils/petugasAssignments");

const router = express.Router();

// ==========================================
// MIDDLEWARE: KHUSUS PETUGAS
// ==========================================

async function requirePetugas(req, res, next) {
  try {
    if (!req.session?.user) {
      return res.status(401).json({
        status: "invalid",
        message: "Silakan login terlebih dahulu.",
      });
    }

    if (req.session.user.role !== "petugas") {
      return res.status(403).json({
        status: "invalid",
        message: "Akses khusus petugas.",
      });
    }

    // Petugas hanya boleh bekerja pada jam shift-nya.
    const { data, error } = await supabase
      .from("users")
      .select("shift_start, shift_end")
      .eq("id", req.session.user.id)
      .single();

    if (error) throw error;

    const shiftError = checkShift(data);

    if (shiftError) {
      return res.status(403).json({
        status: "invalid",
        message: shiftError,
      });
    }

    next();
  } catch (error) {
    console.error("Require petugas error:", error);

    return res.status(500).json({
      status: "invalid",
      message: "Gagal memeriksa akses petugas.",
    });
  }
}

router.use(requirePetugas);

// ==========================================
// GET RIWAYAT SCAN
// GET /api/tickets/history
// ==========================================

router.get("/history", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("ticket_scan_logs")
      .select(`
        id,
        scanned_code,
        status,
        checked_in,
        scanned_at,
        tickets (
          ticket_code
        )
      `)
      .eq("scanned_by", req.session.user.id)
      .order("scanned_at", { ascending: false })
      .limit(50);

    if (error) throw error;

    const history = (data || []).map((item) => ({
      id: item.id,
      code:
        item.scanned_code ||
        item.tickets?.ticket_code ||
        "-",
      status: item.status,
      checkedIn: item.checked_in,
      time: item.scanned_at,
    }));

    return res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    console.error("Get scan history error:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil riwayat scan.",
    });
  }
});

// ==========================================
// GET DATA TIKET
// ==========================================

async function getTicket(code) {
  const { data, error } = await supabase
    .from("tickets")
    .select(`
      id,
      ticket_code,
      holder_name,
      is_used,
      status,
      gate,
      section,
      seat,
      used_at,
      used_by,
      order_items (
        ticket_type_id,
        ticket_types (
          name,
          event_id,
          events (
            title,
            start_at,
            end_at,
            venue
          )
        )
      )
    `)
    .eq("ticket_code", code)
    .maybeSingle();

  if (error) throw error;

  return data;
}

// ==========================================
// GET GATE & EVENT PETUGAS
// ==========================================

async function getPetugas(userId) {
  const { data, error } = await supabase
    .from("users")
    .select("id, gate, event_id, events(id, title, status, start_at, city, venue)")
    .eq("id", userId)
    .eq("role", "petugas")
    .single();

  if (error) throw error;

  const { assignmentsByPetugas } = await fetchAssignmentsByPetugasIds([data]);
  const assignedEvents = assignmentsByPetugas.get(Number(data.id)) || [];
  const eventIds = assignedEvents.map((ev) => Number(ev.id));

  return {
    gate: data?.gate?.trim() || null,
    eventId: eventIds[0] ?? data?.event_id ?? null,
    eventIds,
  };
}

// ==========================================
// SIMPAN RIWAYAT SCAN
// ==========================================

async function saveScanHistory(
  ticketId,
  scannedCode,
  userId,
  status,
  checkedIn = false
) {
  const { data, error } = await supabase
    .from("ticket_scan_logs")
    .insert({
      ticket_id: ticketId,
      scanned_code: scannedCode,
      scanned_by: userId,
      status,
      checked_in: checkedIn,
    })
    .select("id")
    .single();

  if (error) throw error;

  return data;
}

// ==========================================
// UPDATE RIWAYAT SETELAH CHECK-IN
// ==========================================

async function updateLatestScanHistory(
  ticketId,
  scannedCode,
  userId,
  status,
  checkedIn
) {
  const { data: latestLog, error: findError } = await supabase
    .from("ticket_scan_logs")
    .select("id")
    .eq("ticket_id", ticketId)
    .eq("scanned_by", userId)
    .eq("status", "valid")
    .eq("checked_in", false)
    .order("scanned_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findError) throw findError;

  if (!latestLog) {
    return saveScanHistory(
      ticketId,
      scannedCode,
      userId,
      status,
      checkedIn
    );
  }

  const { error } = await supabase
    .from("ticket_scan_logs")
    .update({
      status,
      checked_in: checkedIn,
    })
    .eq("id", latestLog.id);

  if (error) throw error;
}

// ==========================================
// MAPPING DATA TIKET
// ==========================================

function mapTicket(ticket) {
  const type = ticket.order_items?.ticket_types;
  const event = type?.events;

  return {
    code: ticket.ticket_code,
    event_title: event?.title ?? "Event tidak ditemukan",
    event_date: event?.start_at ?? null,
    venue: event?.venue ?? null,
    ticket_type: type?.name ?? null,
    holder_name: ticket.holder_name,
    gate: ticket.gate,
    section: ticket.section,
    seat: ticket.seat,
    used_at: ticket.used_at,
    used_by: null,
  };
}

// ==========================================
// CEK STATUS TIKET DAN GATE
// ==========================================

function getTicketStatus(ticket, petugas) {
  const petugasGate = petugas.gate;
  const ticketEventId =
    ticket.order_items?.ticket_types?.event_id ?? null;

  const assignedEventIds = Array.isArray(petugas.eventIds)
    ? petugas.eventIds
    : petugas.eventId
      ? [Number(petugas.eventId)]
      : [];

  if (assignedEventIds.length === 0) {
    return {
      status: "invalid",
      message: "Event petugas belum diatur. Hubungi admin.",
    };
  }

  const isAssignedEvent =
    ticketEventId !== null &&
    assignedEventIds.some((id) => Number(id) === Number(ticketEventId));

  // Tiket dari event lain yang tidak ditugaskan tidak boleh diproses.
  if (!isAssignedEvent) {
    return {
      status: "invalid",
      message: "Tiket ini bukan untuk event yang menjadi tanggung jawab Anda.",
    };
  }

  if (ticket.status === "cancelled") {
    return {
      status: "cancelled",
      message: "Tiket sudah dibatalkan.",
    };
  }

  if (ticket.status === "used" || ticket.is_used) {
    return {
      status: "used",
      message: "Tiket sudah pernah digunakan.",
    };
  }

  const event = ticket.order_items?.ticket_types?.events;

  if (event?.end_at && new Date(event.end_at) < new Date()) {
    return {
      status: "expired",
      message: "Masa berlaku tiket sudah berakhir.",
    };
  }

  if (
    ticket.gate &&
    petugasGate &&
    ticket.gate.trim().toLowerCase() !==
      petugasGate.trim().toLowerCase()
  ) {
    return {
      status: "wrong_gate",
      message: `Tiket ini untuk ${ticket.gate}.`,
    };
  }

  if (ticket.status !== "valid") {
    return {
      status: "invalid",
      message: "Status tiket tidak valid.",
    };
  }

  return {
    status: "valid",
    message: "Tiket valid. Silakan konfirmasi check-in.",
  };
}

// ==========================================
// POST /api/tickets/validate
// VALIDASI TIKET
// ==========================================

router.post("/validate", async (req, res) => {
  try {
    const code = String(req.body.code ?? "").trim();
    const userId = req.session.user.id;

    if (!code) {
      return res.status(400).json({
        status: "invalid",
        message: "Kode tiket wajib diisi.",
      });
    }

    const petugas = await getPetugas(userId);
    const petugasGate = petugas.gate;

    if (!petugasGate) {
      return res.status(400).json({
        status: "invalid",
        message: "Gate petugas belum diatur. Hubungi admin.",
      });
    }

    const ticket = await getTicket(code);

    // Tiket tidak ditemukan tetap dicatat.
    if (!ticket) {
      await saveScanHistory(
        null,
        code,
        userId,
        "invalid",
        false
      );

      return res.status(404).json({
        status: "invalid",
        message: "Tiket tidak ditemukan.",
      });
    }

    const result = getTicketStatus(ticket, petugas);

    // Simpan setiap hasil pemeriksaan ke Supabase.
    await saveScanHistory(
      ticket.id,
      code,
      userId,
      result.status,
      false
    );

    return res.status(
      result.status === "valid" ? 200 : 409
    ).json({
      ...result,
      data: mapTicket(ticket),
    });
  } catch (error) {
    console.error("Validate ticket error:", error);

    return res.status(500).json({
      status: "invalid",
      message: "Gagal memeriksa tiket.",
    });
  }
});

// ==========================================
// POST /api/tickets/check-in
// KONFIRMASI CHECK-IN
// ==========================================

router.post("/check-in", async (req, res) => {
  try {
    const code = String(req.body.code ?? "").trim();
    const userId = req.session.user.id;

    if (!code) {
      return res.status(400).json({
        success: false,
        status: "invalid",
        message: "Kode tiket wajib diisi.",
      });
    }

    const petugas = await getPetugas(userId);
    const petugasGate = petugas.gate;

    if (!petugasGate) {
      return res.status(400).json({
        success: false,
        status: "invalid",
        message: "Gate petugas belum diatur. Hubungi admin.",
      });
    }

    const ticket = await getTicket(code);

    if (!ticket) {
      await saveScanHistory(
        null,
        code,
        userId,
        "invalid",
        false
      );

      return res.status(404).json({
        success: false,
        status: "invalid",
        message: "Tiket tidak ditemukan.",
      });
    }

    const result = getTicketStatus(ticket, petugas);

    if (result.status !== "valid") {
      await updateLatestScanHistory(
        ticket.id,
        code,
        userId,
        result.status,
        false
      );

      return res.status(409).json({
        success: false,
        ...result,
        data: mapTicket(ticket),
      });
    }

    // Update status tiket melalui Supabase RPC.
    const { data, error } = await supabase.rpc(
      "check_in_ticket",
      {
        p_ticket_id: ticket.id,
        p_user_id: userId,
      }
    );

    if (error) throw error;

    const updated = Array.isArray(data) ? data[0] : data;

    if (!updated) {
      await updateLatestScanHistory(
        ticket.id,
        code,
        userId,
        "used",
        false
      );

      return res.status(409).json({
        success: false,
        status: "used",
        message: "Tiket sudah digunakan oleh petugas lain.",
      });
    }

    // Perbarui riwayat validasi menjadi check-in berhasil.
    await updateLatestScanHistory(
      ticket.id,
      code,
      userId,
      "valid",
      true
    );

    const updatedTicket = await getTicket(code);

    return res.json({
      success: true,
      status: "used",
      message: "Check-in berhasil!",
      data: mapTicket(updatedTicket),
    });
  } catch (error) {
    console.error("Check-in ticket error:", error);

    return res.status(500).json({
      success: false,
      status: "invalid",
      message: "Gagal melakukan check-in.",
    });
  }
});
  
module.exports = router;