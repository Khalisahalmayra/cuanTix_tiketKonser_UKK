
const express = require("express");
const supabase = require("../config/database");
const { verifyToken, requireAdmin } = require("../middleware/auth");
const { sanitizeTerms } = require("../utils/terms");
const multer = require("multer");
const path = require("path");
const crypto = require("crypto");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Format gambar harus JPG, PNG, atau WEBP"));
    }

    cb(null, true);
  },
});

// CUSTOMER: upload gambar poster/banner ke Supabase Storage
router.post(
  "/upload-image",
  verifyToken,
  upload.single("image"),
  async (req, res) => {
    try {
      if (req.user.role !== "customer") {
        return res.status(403).json({
          message: "Hanya customer yang dapat mengunggah gambar",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "File gambar wajib dipilih",
        });
      }

      const extension = path.extname(req.file.originalname).toLowerCase();
      const fileName = `${crypto.randomUUID()}${extension}`;
      const filePath = `event-submissions/${req.user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("event-images")
        .upload(filePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("event-images")
        .getPublicUrl(filePath);

      return res.status(201).json({
        message: "Gambar berhasil diunggah",
        url: data.publicUrl,
      });
    } catch (error) {
      console.error("Upload event image error:", error.message);

      return res.status(500).json({
        message: error.message || "Gagal mengunggah gambar",
      });
    }
  }
);

// CUSTOMER: mengirim pengajuan event
router.post("/", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Hanya customer yang dapat mengajukan event",
      });
    }

    const {
      title,
      description,
      poster_url,
      banner_url,
      category_id,
      city,
      venue,
      venue_address,
      location_info,
      start_at,
      end_at,
      seating_layout,
      ticket_types,
      syarat_ketentuan,
    } = req.body;

    if (!title || !start_at || !Array.isArray(ticket_types) || ticket_types.length === 0) {
      return res.status(400).json({
        message: "Nama event, tanggal mulai, dan minimal satu jenis tiket wajib diisi",
      });
    }

    const invalidTicket = ticket_types.some(
      (ticket) =>
        !ticket.name ||
        !Number.isInteger(Number(ticket.price)) ||
        Number(ticket.price) < 0 ||
        !Number.isInteger(Number(ticket.quota)) ||
        Number(ticket.quota) <= 0
    );

    if (invalidTicket) {
      return res.status(400).json({
        message: "Data jenis tiket tidak valid",
      });
    }

    const { terms, error: termsError } = sanitizeTerms(syarat_ketentuan);

    if (termsError) {
      return res.status(400).json({
        message: termsError,
      });
    }

    const { data: submission, error: submissionError } = await supabase
      .from("event_submissions")
      .insert({
        user_id: req.user.id,
        title,
        description,
        poster_url: poster_url || null,
        banner_url: banner_url || null,
        category_id: category_id || null,
        city,
        venue,
        venue_address,
        location_info,
        start_at,
        end_at: end_at || null,
        seating_layout: seating_layout || null,
        syarat_ketentuan: terms,
        status: "pending_review",
      })
      .select()
      .single();

    if (submissionError) throw submissionError;

    const tickets = ticket_types.map((ticket) => ({
      submission_id: submission.id,
      name: ticket.name,
      price: Number(ticket.price),
      quota: Number(ticket.quota),
      sale_start: ticket.sale_start || null,
      sale_end: ticket.sale_end || null,
      description: ticket.description || null,
    }));

    const { error: ticketError } = await supabase
      .from("event_submission_ticket_types")
      .insert(tickets);

    if (ticketError) {
      await supabase
        .from("event_submissions")
        .delete()
        .eq("id", submission.id);

      throw ticketError;
    }

    return res.status(201).json({
      message: "Pengajuan event berhasil dikirim",
      data: submission,
    });
  } catch (error) {
    console.error("Submit event error:", error.message);

    return res.status(500).json({
      message: "Gagal mengirim pengajuan event",
    });
  }
});

// CUSTOMER: melihat pengajuan miliknya
router.get("/my", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Akses hanya untuk customer",
      });
    }

    const { data, error } = await supabase
      .from("event_submissions")
      .select("*, event_submission_ticket_types(*)")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return res.json(data);
  } catch (error) {
    console.error("Get my submissions error:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil pengajuan event",
    });
  }
});


// CUSTOMER: mengedit pengajuan yang diminta revisi oleh admin
router.patch("/:id/edit", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Akses hanya untuk customer",
      });
    }

    const {
      title,
      description,
      poster_url,
      banner_url,
      category_id,
      city,
      venue,
      venue_address,
      location_info,
      start_at,
      end_at,
      seating_layout,
      ticket_types,
      syarat_ketentuan,
    } = req.body;

    if (
      !title ||
      !start_at ||
      !Array.isArray(ticket_types) ||
      ticket_types.length === 0
    ) {
      return res.status(400).json({
        message: "Nama event, tanggal mulai, dan minimal satu jenis tiket wajib diisi",
      });
    }

    const invalidTicket = ticket_types.some(
      (ticket) =>
        !ticket.name ||
        !Number.isInteger(Number(ticket.price)) ||
        Number(ticket.price) < 0 ||
        !Number.isInteger(Number(ticket.quota)) ||
        Number(ticket.quota) <= 0
    );

    if (invalidTicket) {
      return res.status(400).json({
        message: "Data jenis tiket tidak valid",
      });
    }

    const { terms, error: termsError } = sanitizeTerms(syarat_ketentuan);

    if (termsError) {
      return res.status(400).json({
        message: termsError,
      });
    }

    // Pastikan pengajuan milik customer dan sedang membutuhkan revisi
    const { data: existing, error: fetchError } = await supabase
      .from("event_submissions")
      .select("id")
      .eq("id", req.params.id)
      .eq("user_id", req.user.id)
      .eq("status", "needs_revision")
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!existing) {
      return res.status(404).json({
        message: "Pengajuan tidak ditemukan atau tidak sedang membutuhkan revisi",
      });
    }

    // Ambil jenis tiket lama
    const { data: oldTickets, error: oldTicketsError } = await supabase
      .from("event_submission_ticket_types")
      .select("id")
      .eq("submission_id", existing.id);

    if (oldTicketsError) throw oldTicketsError;

    // Simpan jenis tiket baru
    const newTickets = ticket_types.map((ticket) => ({
      submission_id: existing.id,
      name: ticket.name,
      price: Number(ticket.price),
      quota: Number(ticket.quota),
      sale_start: ticket.sale_start || null,
      sale_end: ticket.sale_end || null,
      description: ticket.description || null,
    }));

    const { data: insertedTickets, error: insertTicketError } =
      await supabase
        .from("event_submission_ticket_types")
        .insert(newTickets)
        .select("id");

    if (insertTicketError) throw insertTicketError;

    // Perbarui data pengajuan
    const { data: updatedSubmission, error: updateError } = await supabase
      .from("event_submissions")
      .update({
        title,
        description: description || null,
        poster_url: poster_url || null,
        banner_url: banner_url || null,
        category_id: category_id || null,
        city: city || null,
        venue: venue || null,
        venue_address: venue_address || null,
        location_info: location_info || null,
        start_at,
        end_at: end_at || null,
        seating_layout: seating_layout || null,
        syarat_ketentuan: terms,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("user_id", req.user.id)
      .eq("status", "needs_revision")
      .select()
      .maybeSingle();

    if (updateError || !updatedSubmission) {
      // Bersihkan jenis tiket baru jika update gagal
      if (insertedTickets?.length) {
        await supabase
          .from("event_submission_ticket_types")
          .delete()
          .in(
            "id",
            insertedTickets.map((ticket) => ticket.id)
          );
      }

      if (updateError) throw updateError;

      return res.status(409).json({
        message: "Pengajuan sudah berubah atau tidak dapat diedit",
      });
    }

    // Hapus jenis tiket lama setelah data baru berhasil disimpan
    const oldTicketIds = (oldTickets || []).map((ticket) => ticket.id);

    if (oldTicketIds.length > 0) {
      const { error: deleteError } = await supabase
        .from("event_submission_ticket_types")
        .delete()
        .in("id", oldTicketIds);

      if (deleteError) throw deleteError;
    }

    return res.json({
      message: "Pengajuan berhasil diperbarui",
      data: updatedSubmission,
    });
  } catch (error) {
    console.error("Edit submission error:", error.message);

    return res.status(500).json({
      message: "Gagal memperbarui pengajuan event",
    });
  }
});

// CUSTOMER: mengirim ulang pengajuan setelah revisi
router.patch("/:id/resubmit", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Akses hanya untuk customer",
      });
    }

    const { data: submission, error } = await supabase
      .from("event_submissions")
      .update({
        status: "pending_review",
        reviewed_by: null,
        reviewed_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", req.params.id)
      .eq("user_id", req.user.id)
      .eq("status", "needs_revision")
      .select()
      .maybeSingle();

    if (error) throw error;

    if (!submission) {
      return res.status(404).json({
        message: "Pengajuan tidak ditemukan atau tidak dapat dikirim ulang",
      });
    }

    return res.json({
      message: "Pengajuan berhasil dikirim ulang dan menunggu pemeriksaan admin",
      data: submission,
    });
  } catch (error) {
    console.error("Resubmit submission error:", error.message);

    return res.status(500).json({
      message: "Gagal mengirim ulang pengajuan event",
    });
  }
});

// ADMIN: melihat semua pengajuan
router.get("/", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { data: submissions, error } = await supabase
      .from("event_submissions")
      .select("*, event_submission_ticket_types(*)")
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!submissions || submissions.length === 0) {
      return res.json([]);
    }

    const userIds = [...new Set(submissions.map((item) => item.user_id))];

    const { data: users, error: usersError } = await supabase
      .from("users")
      .select("id, name, email, phone")
      .in("id", userIds);

    if (usersError) throw usersError;

    const result = submissions.map((submission) => ({
      ...submission,
      users: users.find((user) => user.id === submission.user_id) || null,
    }));

    return res.json(result);
  } catch (error) {
    console.error("Get submissions error:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil daftar pengajuan",
    });
  }
});

// ADMIN: menyetujui pengajuan dan membuat event resmi
router.patch("/:id/approve", verifyToken, requireAdmin, async (req, res) => {
  let createdEventId = null;

  try {
    const { data: submission, error: fetchError } = await supabase
      .from("event_submissions")
      .select("*, event_submission_ticket_types(*)")
      .eq("id", req.params.id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!submission) {
      return res.status(404).json({
        message: "Pengajuan event tidak ditemukan",
      });
    }

    if (!["pending_review", "needs_revision"].includes(submission.status)) {
      return res.status(409).json({
        message: "Pengajuan ini sudah diproses",
      });
    }

    const submittedTickets = submission.event_submission_ticket_types || [];

    if (submittedTickets.length === 0) {
      return res.status(400).json({
        message: "Pengajuan tidak memiliki jenis tiket",
      });
    }

    let organizerId = submission.organizer_id;

    if (!organizerId) {
      const { data: existingOrganizer, error: organizerError } =
        await supabase
          .from("organizers")
          .select("id")
          .eq("user_id", submission.user_id)
          .maybeSingle();

      if (organizerError) throw organizerError;

      organizerId = existingOrganizer?.id;
    }

    if (!organizerId) {
      const { data: customer, error: customerError } = await supabase
        .from("users")
        .select("name")
        .eq("id", submission.user_id)
        .single();

      if (customerError) throw customerError;

      const { data: newOrganizer, error: newOrganizerError } =
        await supabase
          .from("organizers")
          .insert({
            user_id: submission.user_id,
            name: customer.name || "Event Organizer",
          })
          .select("id")
          .single();

      if (newOrganizerError) throw newOrganizerError;

      organizerId = newOrganizer.id;
    }

    const slugBase = submission.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const slug = `${slugBase}-${Date.now().toString().slice(-6)}`;

    const finalBanner = submission.banner_url || null;
    const finalPoster = submission.poster_url || null;

    const { data: event, error: eventError } = await supabase
      .from("events")
      .insert({
        organizer_id: organizerId,
        category_id: submission.category_id || null,
        title: submission.title,
        slug,
        description: submission.description || null,
        banner_url: finalBanner,
        poster_url: finalPoster,
        city: submission.city,
        venue: submission.venue || null,
        venue_address: submission.venue_address || null,
        location_info: submission.location_info || null,
        seating_layout: submission.seating_layout || null,
        syarat_ketentuan: submission.syarat_ketentuan || null,
        start_at: submission.start_at,
        end_at: submission.end_at || null,
        status: "published",
      })
      .select("id, slug")
      .single();

    if (eventError) throw eventError;

    createdEventId = event.id;

    const ticketRows = submittedTickets.map((ticket) => ({
      event_id: event.id,
      name: ticket.name,
      price: Number(ticket.price),
      quota: Number(ticket.quota),
      description: ticket.description || null,
      is_active: true,
      sale_start: ticket.sale_start || null,
      sale_end: ticket.sale_end || null,
    }));

    const { error: ticketError } = await supabase
      .from("ticket_types")
      .insert(ticketRows);

    if (ticketError) throw ticketError;

    const { data: updatedSubmission, error: updateError } = await supabase
      .from("event_submissions")
      .update({
        status: "approved",
        organizer_id: organizerId,
        admin_notes: req.body?.admin_notes?.trim() || null,
        reviewed_by: req.user.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", submission.id)
      .in("status", ["pending_review", "needs_revision"])
      .select()
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updatedSubmission) {
      throw new Error("Pengajuan sudah diproses oleh admin lain");
    }

    return res.json({
      message: "Pengajuan berhasil disetujui dan event telah dibuat",
      data: {
        submission: updatedSubmission,
        event,
      },
    });
  } catch (error) {
    console.error("Approve submission error:", error.message);

    if (createdEventId) {
      await supabase
        .from("ticket_types")
        .delete()
        .eq("event_id", createdEventId);

      await supabase
        .from("events")
        .delete()
        .eq("id", createdEventId);
    }

    return res.status(500).json({
      message: "Gagal menyetujui pengajuan event",
    });
  }
});

// ADMIN: meminta revisi atau menolak pengajuan
router.patch("/:id/review", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { status, admin_notes } = req.body;

    if (!["needs_revision", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Status review tidak valid",
      });
    }

    const { data: submission, error: updateError } = await supabase
      .from("event_submissions")
      .update({
        status,
        admin_notes: admin_notes || null,
        reviewed_by: req.user.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", req.params.id)
      .in("status", ["pending_review", "needs_revision"])
      .select()
      .maybeSingle();

    if (updateError) throw updateError;

    if (!submission) {
      return res.status(404).json({
        message: "Pengajuan tidak ditemukan atau sudah diproses",
      });
    }

    return res.json({
      message: "Status pengajuan berhasil diperbarui",
      data: submission,
    });
  } catch (error) {
    console.error("Review submission error:", error.message);

    return res.status(500).json({
      message: "Gagal memperbarui pengajuan",
    });
  }
});

// Penanganan error upload Multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message:
        error.code === "LIMIT_FILE_SIZE"
          ? "Ukuran gambar maksimal 5 MB"
          : error.message,
    });
  }

  if (error) {
    return res.status(400).json({
      message: error.message || "Upload gambar gagal",
    });
  }

  next();
});

module.exports = router;
