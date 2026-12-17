
const express = require("express");
const supabase = require("../config/database");
const { verifyToken, requireAdmin } = require("../middleware/auth");
const { sanitizeTerms } = require("../utils/terms");
const {
  isMissingAssignmentsTableError,
  normalizeEventIds,
  verifyEventsExist,
  fetchAssignmentsByPetugasIds,
  syncLegacyPrimaryEvent,
  replacePetugasEventAssignments,
  getAssignedEventsForPetugas,
} = require("../utils/petugasAssignments");
const bcrypt = require("bcryptjs");
const multer = require("multer");

const router = express.Router();

// Semua route di file ini wajib login sebagai admin
router.use(verifyToken, requireAdmin);

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

function safeIso(d) {
  if (!d) return null;
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

// ==========================================
// HELPER EVENT
// ==========================================

// GATE: rapikan input gate pada jenis tiket
const MAX_GATE_LENGTH = 100;

// undefined = tidak dikirim (jangan diubah), "" = dikosongkan
function normalizeGate(value) {
  if (value === undefined) return { gate: undefined };

  const g = String(value ?? "").trim().replace(/\s+/g, " ");

  if (g.length > MAX_GATE_LENGTH) {
    return { error: `Gate maksimal ${MAX_GATE_LENGTH} karakter` };
  }

  return { gate: g || null };
}

function parseEventDescription(rawDescription) {
  if (!rawDescription) {
    return { description: "", metadata: {} };
  }

  const match = rawDescription.match(/<!--CUANTIX_DATA:([\s\S]*?)-->/);

  if (!match) {
    return { description: rawDescription.trim(), metadata: {} };
  }

  try {
    const metadata = JSON.parse(match[1]);
    const cleanDesc = rawDescription.replace(match[0], "").trim();

    return { description: cleanDesc, metadata };
  } catch (e) {
    return { description: rawDescription.trim(), metadata: {} };
  }
}

function buildEventDescription(description, metadata) {
  const clean = (description || "").trim();

  if (!metadata || Object.keys(metadata).length === 0) {
    return clean;
  }

  return `${clean}\n\n<!--CUANTIX_DATA:${JSON.stringify(metadata)}-->`;
}

// ==========================================
// KELOLA EVENT
// ==========================================

// GET /api/admin/events -> semua event (termasuk draft)
router.get("/events", async (req, res) => {
  const { data, error } = await supabase
    .from("events")
    .select(
      "id, title, city, start_at, status, categories(name), ticket_types(price, quota, sold)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    return res.status(500).json({
      message: "Gagal mengambil event",
      error: error.message,
    });
  }

  res.json(data);
});

// POST /api/admin/events -> tambah event + jenis tiket
router.post("/events", async (req, res) => {
  const {
    title,
    category_id,
    description,
    syarat_ketentuan,
    banner_url,
    poster_url,
    city,
    venue,
    venue_address,
    location_info,
    start_at,
    end_at,
    status,
    tickets,
    seating_layout,
  } = req.body;

  if (!title || !city || !start_at) {
    return res.status(400).json({
      message: "Judul, kota, dan tanggal mulai wajib diisi",
    });
  }

  if (!Array.isArray(tickets) || tickets.length === 0) {
    return res.status(400).json({
      message: "Minimal satu jenis tiket harus diisi",
    });
  }

  const { terms, error: termsError } = sanitizeTerms(syarat_ketentuan);

  if (termsError) {
    return res.status(400).json({ message: termsError });
  }

  // Validasi gate di semua tiket sebelum event dibuat
  for (const t of tickets) {
    const { error: gateError } = normalizeGate(t.gate);

    if (gateError) {
      return res.status(400).json({ message: gateError });
    }
  }

  // Cari organizer milik admin ini, atau fallback ke organizer pertama
  let orgId = null;

  const { data: org } = await supabase
    .from("organizers")
    .select("id")
    .eq("user_id", req.user.id)
    .maybeSingle();

  if (org) {
    orgId = org.id;
  } else {
    const { data: firstOrg } = await supabase
      .from("organizers")
      .select("id")
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (firstOrg) {
      orgId = firstOrg.id;
    } else {
      const { data: newOrg } = await supabase
        .from("organizers")
        .insert({
          name: "CuanTix Official",
          user_id: req.user.id,
        })
        .select("id")
        .single();

      orgId = newOrg?.id;
    }
  }

  if (!orgId) {
    return res.status(400).json({
      message: "Gagal mengaitkan organizer untuk event ini",
    });
  }

  const slug = slugify(title) + "-" + Date.now().toString().slice(-5);

  // Pastikan deskripsi bersih dari envelope metadata
  const { description: cleanDescription } =
    parseEventDescription(description);

  const finalDescription = cleanDescription || description || null;
  const finalImage = banner_url || poster_url || "/image/snada-event.png";

  const { data: event, error } = await supabase
    .from("events")
    .insert({
      organizer_id: orgId,
      category_id: category_id ? Number(category_id) : null,
      title,
      slug,
      description: finalDescription,
      syarat_ketentuan: terms,
      banner_url: finalImage,
      poster_url: poster_url || finalImage,
      city,
      venue: venue || null,
      venue_address: venue_address || null,
      location_info: location_info || null,
      seating_layout: seating_layout || null,
      start_at: safeIso(start_at),
      end_at: safeIso(end_at),
      status: status || "published",
    })
    .select("id")
    .single();

  if (error) {
    return res.status(500).json({
      message: "Gagal menambah event",
      error: error.message,
    });
  }

  const rows = tickets.map((t) => ({
    event_id: event.id,
    name: t.name,
    price: Number(t.price) || 0,
    quota: Number(t.quota) || 0,
    description: t.description || null,
    is_active: t.is_active !== undefined ? Boolean(t.is_active) : true,
    sale_start: safeIso(t.sale_start),
    sale_end: safeIso(t.sale_end),
    gate: normalizeGate(t.gate).gate ?? null,
  }));

  const { error: tErr } = await supabase
    .from("ticket_types")
    .insert(rows);

  if (tErr) {
    // Rollback event row untuk mencegah event yatim tanpa tiket
    await supabase.from("events").delete().eq("id", event.id);

    return res.status(500).json({
      message: "Event dibuat, tiket gagal",
      error: tErr.message,
    });
  }

  res.status(201).json({
    message: "Event berhasil ditambahkan",
    id: event.id,
    slug,
  });
});

// PATCH /api/admin/events/:id/status -> ubah status event
router.patch("/events/:id/status", async (req, res) => {
  const { status } = req.body;
  const allowed = ["draft", "published", "cancelled", "finished"];

  if (!allowed.includes(status)) {
    return res.status(400).json({ message: "Status tidak valid" });
  }

  const { error } = await supabase
    .from("events")
    .update({ status })
    .eq("id", req.params.id);

  if (error) {
    return res.status(500).json({
      message: "Gagal mengubah status",
      error: error.message,
    });
  }

  res.json({ message: "Status berhasil diubah" });
});

// DELETE /api/admin/events/:id -> hapus event
router.delete("/events/:id", async (req, res) => {
  const { error } = await supabase
    .from("events")
    .delete()
    .eq("id", req.params.id);

  if (error) {
    return res.status(409).json({
      message:
        "Event tidak bisa dihapus (kemungkinan sudah ada pesanan). Ubah statusnya jadi cancelled saja.",
      error: error.message,
    });
  }

  res.json({ message: "Event berhasil dihapus" });
});

// ==========================================
// UPLOAD GAMBAR
// ==========================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "image/webp"].includes(
      file.mimetype
    );

    if (!ok) {
      return cb(new Error("Format gambar harus JPG, PNG, atau WEBP"));
    }

    cb(null, true);
  },
});

// POST /api/admin/upload -> upload gambar ke Supabase Storage
router.post("/upload", (req, res) => {
  upload.single("image")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({
        message:
          err.code === "LIMIT_FILE_SIZE"
            ? "Ukuran gambar maksimal 2 MB"
            : err.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Pilih gambar dulu" });
    }

    const ext = req.file.originalname.split(".").pop().toLowerCase();

    const path = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    const { error } = await supabase.storage
      .from("event-images")
      .upload(path, req.file.buffer, {
        contentType: req.file.mimetype,
      });

    if (error) {
      return res.status(500).json({
        message: "Gagal upload gambar",
        error: error.message,
      });
    }

    const { data } = supabase.storage
      .from("event-images")
      .getPublicUrl(path);

    res.json({ url: data.publicUrl });
  });
});

// GET /api/admin/events/:id -> data satu event untuk form edit
router.get("/events/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("events")
    .select(
      "id, title, category_id, description, syarat_ketentuan, banner_url, poster_url, city, venue, venue_address, location_info, seating_layout, start_at, end_at, status, ticket_types(id, name, price, quota, sold, description, is_active, sale_start, sale_end, gate)"
    )
    .eq("id", req.params.id)
    .maybeSingle();

  if (error) {
    return res.status(500).json({
      message: "Gagal mengambil event",
      error: error.message,
    });
  }

  if (!data) {
    return res.status(404).json({ message: "Event tidak ditemukan" });
  }

  // Fallback kompatibilitas jika event lama menyimpan metadata di description
  const { description: cleanDesc, metadata } =
    parseEventDescription(data.description);

  const ticketsMeta = metadata.tickets_meta || [];

  const formattedTickets = (data.ticket_types || []).map((t, idx) => {
    const meta =
      ticketsMeta.find((m) => m.name === t.name) ||
      ticketsMeta[idx] ||
      {};

    return {
      ...t,
      description:
        t.description !== null && t.description !== undefined
          ? t.description
          : meta.description || "",
      is_active:
        t.is_active !== null && t.is_active !== undefined
          ? Boolean(t.is_active)
          : meta.is_active !== undefined
            ? Boolean(meta.is_active)
            : true,
      sale_start: t.sale_start || null,
      sale_end: t.sale_end || null,
    };
  });

  res.json({
    ...data,
    description: cleanDesc,
    venue_address: data.venue_address || metadata.venue_address || "",
    location_info: data.location_info || metadata.location_info || "",
    seating_layout: data.seating_layout || metadata.seating_layout || null,
    ticket_types: formattedTickets,
  });
});

// PUT /api/admin/events/:id -> ubah event dan jenis tiketnya
router.put("/events/:id", async (req, res) => {
  const {
    title,
    category_id,
    description,
    banner_url,
    poster_url,
    city,
    venue,
    venue_address,
    location_info,
    start_at,
    end_at,
    status,
    tickets,
    seating_layout,
    syarat_ketentuan,
  } = req.body;

  if (title !== undefined && !title) {
    return res.status(400).json({
      message: "Judul tidak boleh kosong",
    });
  }

  if (city !== undefined && !city) {
    return res.status(400).json({
      message: "Kota tidak boleh kosong",
    });
  }

  if (start_at !== undefined && !start_at) {
    return res.status(400).json({
      message: "Tanggal mulai tidak boleh kosong",
    });
  }

  // Validasi gate di semua tiket sebelum ada data yang diubah
  if (Array.isArray(tickets)) {
    for (const t of tickets) {
      const { error: gateError } = normalizeGate(t.gate);

      if (gateError) {
        return res.status(400).json({ message: gateError });
      }
    }
  }

  // Hanya perbarui field yang dikirimkan
  const changes = {};

  if (title !== undefined) changes.title = title;

  if (category_id !== undefined) {
    changes.category_id = category_id ? Number(category_id) : null;
  }

  if (description !== undefined) {
    const { description: cleanDesc } = parseEventDescription(description);
    changes.description = cleanDesc || description || null;
  }

  if (city !== undefined) changes.city = city;
  if (venue !== undefined) changes.venue = venue || null;
  if (venue_address !== undefined) {
    changes.venue_address = venue_address || null;
  }
  if (location_info !== undefined) {
    changes.location_info = location_info || null;
  }
  if (seating_layout !== undefined) {
    changes.seating_layout = seating_layout || null;
  }
  if (start_at !== undefined) changes.start_at = safeIso(start_at);
  if (end_at !== undefined) changes.end_at = safeIso(end_at);
  if (status !== undefined) changes.status = status;

  if (banner_url !== undefined) {
    changes.banner_url = banner_url;

    if (poster_url === undefined) {
      changes.poster_url = banner_url;
    }
  }

  if (poster_url !== undefined) {
    changes.poster_url = poster_url;
  }

  if (syarat_ketentuan !== undefined) {
    const { terms, error: termsError } =
      sanitizeTerms(syarat_ketentuan);

    if (termsError) {
      return res.status(400).json({ message: termsError });
    }

    changes.syarat_ketentuan = terms;
  }

  if (Object.keys(changes).length > 0) {
    const { error } = await supabase
      .from("events")
      .update(changes)
      .eq("id", req.params.id);

    if (error) {
      return res.status(500).json({
        message: "Gagal mengubah event",
        error: error.message,
      });
    }
  }

  // Update dan insert tiket jika tickets dikirimkan
  if (Array.isArray(tickets)) {
    for (const t of tickets) {
      const price = Number(t.price) || 0;
      const quota = Number(t.quota) || 0;
      const sale_start = safeIso(t.sale_start);
      const sale_end = safeIso(t.sale_end);

      const ticketDesc =
        t.description !== undefined
          ? t.description || null
          : undefined;

      const isActive =
        t.is_active !== undefined
          ? Boolean(t.is_active)
          : undefined;

      const gate = normalizeGate(t.gate).gate;

      if (t.id) {
        const { data: cur } = await supabase
          .from("ticket_types")
          .select("sold")
          .eq("id", t.id)
          .eq("event_id", req.params.id)
          .maybeSingle();

        if (cur && quota < cur.sold) {
          return res.status(400).json({
            message: `Kuota "${t.name}" tidak boleh di bawah jumlah terjual (${cur.sold})`,
          });
        }

        const ticketChanges = {
          name: t.name,
          price,
          quota,
          sale_start,
          sale_end,
        };

        if (ticketDesc !== undefined) {
          ticketChanges.description = ticketDesc;
        }

        if (isActive !== undefined) {
          ticketChanges.is_active = isActive;
        }

        if (gate !== undefined) {
          ticketChanges.gate = gate;
        }

        await supabase
          .from("ticket_types")
          .update(ticketChanges)
          .eq("id", t.id)
          .eq("event_id", req.params.id);
      } else if (t.name && price >= 0 && quota > 0) {
        await supabase.from("ticket_types").insert({
          event_id: Number(req.params.id),
          name: t.name,
          price,
          quota,
          description:
            ticketDesc !== undefined ? ticketDesc : null,
          is_active: isActive !== undefined ? isActive : true,
          sale_start,
          sale_end,
          gate: gate !== undefined ? gate : null,
        });
      }
    }
  }

  res.json({ message: "Event berhasil diubah" });
});

// ==========================================
// KELOLA PETUGAS (CRUD)
// ==========================================

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const hhmm = (t) => (t ? String(t).slice(0, 5) : null);

// Validasi field petugas
async function buildPetugasChanges(body, excludeId = null) {
  const {
    name,
    email,
    phone,
    gate,
    event_id,
    shift_name,
    shift_start,
    shift_end,
  } = body;

  const changes = {};

  if (name !== undefined) {
    const n = String(name ?? "").trim();

    if (!n) {
      return { error: "Nama tidak boleh kosong", status: 400 };
    }

    changes.name = n;
  }

  if (email !== undefined) {
    const e = String(email ?? "").trim().toLowerCase();

    if (!EMAIL_RE.test(e)) {
      return { error: "Format email tidak valid", status: 400 };
    }

    let query = supabase
      .from("users")
      .select("id")
      .eq("email", e);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data: dup, error: dupError } =
      await query.maybeSingle();

    if (dupError) {
      return { error: "Gagal memeriksa email", status: 500 };
    }

    if (dup) {
      return { error: "Email sudah terdaftar", status: 409 };
    }

    changes.email = e;
  }

  if (phone !== undefined) {
    changes.phone = String(phone ?? "").trim() || null;
  }

  if (gate !== undefined) {
    const g = String(gate ?? "").trim();

    if (g.length > 100) {
      return {
        error: "Gate maksimal 100 karakter",
        status: 400,
      };
    }

    changes.gate = g || null;
  }

  if (shift_name !== undefined) {
    const n = String(shift_name ?? "").trim();

    if (n.length > 50) {
      return {
        error: "Nama shift maksimal 50 karakter",
        status: 400,
      };
    }

    changes.shift_name = n || null;
  }

  if (shift_start !== undefined) {
    if (!TIME_RE.test(String(shift_start))) {
      return {
        error: "Jam mulai harus berformat HH:MM",
        status: 400,
      };
    }

    changes.shift_start = shift_start;
  }

  if (shift_end !== undefined) {
    if (!TIME_RE.test(String(shift_end))) {
      return {
        error: "Jam selesai harus berformat HH:MM",
        status: 400,
      };
    }

    changes.shift_end = shift_end;
  }

  if (
    changes.shift_start !== undefined &&
    changes.shift_start === changes.shift_end
  ) {
    return {
      error: "Jam mulai dan jam selesai tidak boleh sama",
      status: 400,
    };
  }

  if (event_id !== undefined) {
    if (event_id === null || event_id === "") {
      changes.event_id = null;
    } else {
      const { data: ev, error: evError } = await supabase
        .from("events")
        .select("id")
        .eq("id", Number(event_id))
        .maybeSingle();

      if (evError) {
        return {
          error: "Gagal memeriksa event",
          status: 500,
        };
      }

      if (!ev) {
        return {
          error: "Event tidak ditemukan",
          status: 400,
        };
      }

      changes.event_id = ev.id;
    }
  }

  return { changes };
}

async function findPetugasUser(rawId) {
  const petugasId = Number(rawId);
  if (!Number.isInteger(petugasId) || petugasId <= 0) {
    return { error: "ID petugas tidak valid", status: 400 };
  }

  const { data, error } = await supabase
    .from("users")
    .select("id, name, event_id, events(id, title, status, start_at, city, venue)")
    .eq("id", petugasId)
    .eq("role", "petugas")
    .maybeSingle();

  if (error) {
    return { error: "Gagal memeriksa data petugas", status: 500, detail: error.message };
  }

  if (!data) {
    return { error: "Petugas tidak ditemukan", status: 404 };
  }

  return { petugas: data, petugasId };
}

function buildPetugasAssignmentResponse(petugasId, assignedEvents) {
  return {
    petugas_id: Number(petugasId),
    assigned_events: assignedEvents,
    event_ids: assignedEvents.map((ev) => Number(ev.id)),
  };
}

// GET /api/admin/petugas -> daftar petugas beserta event yang ditugaskan
router.get("/petugas", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("users")
      .select(
        "id, name, email, phone, gate, event_id, shift_name, shift_start, shift_end, events(id, title, status, start_at, city, venue)"
      )
      .eq("role", "petugas")
      .order("name", { ascending: true });

    if (error) {
      return res.status(500).json({
        message: "Gagal mengambil data petugas",
        error: error.message,
      });
    }

    const { assignmentsByPetugas } = await fetchAssignmentsByPetugasIds(
      data || []
    );

    res.json(
      (data || []).map((p) => {
        const assignedEvents = assignmentsByPetugas.get(Number(p.id)) || [];
        return {
          id: p.id,
          name: p.name,
          email: p.email,
          phone: p.phone,
          gate: p.gate,
          event_id: assignedEvents[0]?.id ?? p.event_id ?? null,
          event_ids: assignedEvents.map((ev) => ev.id),
          event_title:
            assignedEvents.length > 0
              ? assignedEvents.map((ev) => ev.title).join(", ")
              : p.events?.title ?? null,
          assigned_events: assignedEvents,
          shift_name: p.shift_name,
          shift_start: hhmm(p.shift_start),
          shift_end: hhmm(p.shift_end),
        };
      })
    );
  } catch (err) {
    console.error("List petugas error:", err);

    res.status(500).json({
      message: "Gagal mengambil data petugas",
      error: err.message,
    });
  }
});

// POST /api/admin/petugas -> buat akun petugas baru
router.post("/petugas", async (req, res) => {
  try {
    const { name, email, password, event_ids } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        message: "Nama dan email wajib diisi",
      });
    }

    if (!password || String(password).length < 6) {
      return res.status(400).json({
        message: "Password minimal 6 karakter",
      });
    }

    let validatedEventIds = null;
    if (event_ids !== undefined) {
      const normalized = normalizeEventIds(event_ids);
      if (normalized.error) {
        return res.status(400).json({ message: normalized.error });
      }
      const verified = await verifyEventsExist(normalized.eventIds);
      if (verified.error) {
        return res
          .status(verified.status || 400)
          .json({ message: verified.error });
      }
      validatedEventIds = normalized.eventIds;
    }

    const {
      changes,
      error: vError,
      status,
    } = await buildPetugasChanges(req.body);

    if (vError) {
      return res.status(status).json({ message: vError });
    }

    if (validatedEventIds !== null) {
      changes.event_id = validatedEventIds[0] ?? null;
    }

    const password_hash = await bcrypt.hash(String(password), 10);

    const { data, error } = await supabase
      .from("users")
      .insert({
        ...changes,
        password_hash,
        role: "petugas",
      })
      .select("id")
      .single();

    if (error) {
      return res.status(500).json({
        message: "Gagal membuat akun petugas",
        error: error.message,
      });
    }

    const syncIds =
      validatedEventIds !== null
        ? validatedEventIds
        : changes.event_id
          ? [Number(changes.event_id)]
          : [];

    if (syncIds.length > 0) {
      try {
        await replacePetugasEventAssignments(data.id, syncIds);
      } catch (assignErr) {
        if (!(assignErr.statusCode === 503 && syncIds.length <= 1)) {
          return res.status(assignErr.statusCode || 500).json({
            message: assignErr.message,
          });
        }
      }
    }

    res.status(201).json({
      message: "Petugas berhasil ditambahkan",
      id: data.id,
    });
  } catch (err) {
    console.error("Create petugas error:", err);

    res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
});

// PATCH /api/admin/petugas/:id -> ubah data petugas
router.patch("/petugas/:id", async (req, res) => {
  try {
    const { password, event_ids } = req.body;

    let validatedEventIds = null;
    if (event_ids !== undefined) {
      const normalized = normalizeEventIds(event_ids);
      if (normalized.error) {
        return res.status(400).json({ message: normalized.error });
      }
      const verified = await verifyEventsExist(normalized.eventIds);
      if (verified.error) {
        return res
          .status(verified.status || 400)
          .json({ message: verified.error });
      }
      validatedEventIds = normalized.eventIds;
    }

    const {
      changes,
      error: vError,
      status,
    } = await buildPetugasChanges(req.body, req.params.id);

    if (vError) {
      return res.status(status).json({ message: vError });
    }

    if (validatedEventIds !== null) {
      changes.event_id = validatedEventIds[0] ?? null;
    }

    // Reset password hanya jika diisi
    if (password !== undefined && String(password) !== "") {
      if (String(password).length < 6) {
        return res.status(400).json({
          message: "Password minimal 6 karakter",
        });
      }

      changes.password_hash = await bcrypt.hash(
        String(password),
        10
      );
    }

    if (Object.keys(changes).length === 0) {
      return res.status(400).json({
        message: "Tidak ada data yang diubah",
      });
    }

    const { data, error } = await supabase
      .from("users")
      .update(changes)
      .eq("id", req.params.id)
      .eq("role", "petugas")
      .select("id")
      .maybeSingle();

    if (error) {
      return res.status(500).json({
        message: "Gagal menyimpan data petugas",
        error: error.message,
      });
    }

    if (!data) {
      return res.status(404).json({
        message: "Petugas tidak ditemukan",
      });
    }

    if (validatedEventIds !== null || req.body.event_id !== undefined) {
      const syncIds =
        validatedEventIds !== null
          ? validatedEventIds
          : changes.event_id
            ? [Number(changes.event_id)]
            : [];

      try {
        await replacePetugasEventAssignments(data.id, syncIds);
      } catch (assignErr) {
        if (!(assignErr.statusCode === 503 && syncIds.length <= 1)) {
          return res.status(assignErr.statusCode || 500).json({
            message: assignErr.message,
          });
        }
      }
    }

    res.json({ message: "Data petugas berhasil disimpan" });
  } catch (err) {
    console.error("Update petugas error:", err);

    res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
});

// GET /api/admin/petugas/:id/events -> daftar event yang ditugaskan ke satu petugas
router.get("/petugas/:id/events", async (req, res) => {
  try {
    const found = await findPetugasUser(req.params.id);
    if (found.error) {
      return res.status(found.status).json({ message: found.error });
    }

    const { assignmentsByPetugas } = await fetchAssignmentsByPetugasIds([
      found.petugas,
    ]);
    const assignedEvents = assignmentsByPetugas.get(found.petugasId) || [];

    return res.json({
      data: buildPetugasAssignmentResponse(found.petugasId, assignedEvents),
    });
  } catch (err) {
    console.error("Get petugas events error:", err);
    return res.status(500).json({
      message: "Gagal mengambil penugasan event petugas",
      error: err.message,
    });
  }
});

// PUT /api/admin/petugas/:id/events -> ganti / sinkronkan daftar penugasan event petugas
router.put("/petugas/:id/events", async (req, res) => {
  try {
    const found = await findPetugasUser(req.params.id);
    if (found.error) {
      return res.status(found.status).json({ message: found.error });
    }

    const normalized = normalizeEventIds(req.body?.event_ids ?? []);
    if (normalized.error) {
      return res.status(400).json({ message: normalized.error });
    }

    const verified = await verifyEventsExist(normalized.eventIds);
    if (verified.error) {
      return res
        .status(verified.status || 400)
        .json({ message: verified.error });
    }

    await replacePetugasEventAssignments(found.petugasId, normalized.eventIds);
    const refreshed = await getAssignedEventsForPetugas(found.petugasId);
    const assignedEvents = refreshed?.assigned_events || [];

    return res.json({
      message: "Penugasan event petugas berhasil diperbarui",
      data: buildPetugasAssignmentResponse(found.petugasId, assignedEvents),
    });
  } catch (err) {
    console.error("Replace petugas events error:", err);
    return res.status(err.statusCode || 500).json({
      message: err.message || "Gagal memperbarui penugasan event petugas",
    });
  }
});

// POST /api/admin/petugas/:id/events -> tambahkan satu atau beberapa event ke petugas
router.post("/petugas/:id/events", async (req, res) => {
  try {
    const found = await findPetugasUser(req.params.id);
    if (found.error) {
      return res.status(found.status).json({ message: found.error });
    }

    const rawIds =
      req.body?.event_ids !== undefined
        ? req.body.event_ids
        : req.body?.event_id !== undefined
          ? [req.body.event_id]
          : null;

    if (!rawIds) {
      return res.status(400).json({
        message: "event_id atau event_ids wajib diisi",
      });
    }

    const normalized = normalizeEventIds(rawIds);
    if (normalized.error) {
      return res.status(400).json({ message: normalized.error });
    }

    if (normalized.eventIds.length === 0) {
      return res.status(400).json({
        message: "Minimal satu event harus dipilih untuk ditambahkan",
      });
    }

    const verified = await verifyEventsExist(normalized.eventIds);
    if (verified.error) {
      return res
        .status(verified.status || 400)
        .json({ message: verified.error });
    }

    // Pastikan penugasan lama pada users.event_id tetap ikut tersinkron bila belum ada di tabel relasi
    const { assignmentsByPetugas, tableReady } =
      await fetchAssignmentsByPetugasIds([found.petugas]);

    if (!tableReady) {
      return res.status(503).json({
        message:
          "Tabel petugas_event_assignments belum tersedia. Jalankan SQL migration 004_add_petugas_event_assignments.sql terlebih dahulu.",
      });
    }

    const existingIds = (assignmentsByPetugas.get(found.petugasId) || []).map(
      (ev) => Number(ev.id)
    );
    const mergedIds = [
      ...new Set([...existingIds, ...normalized.eventIds]),
    ];

    const rowsToUpsert = mergedIds.map((event_id) => ({
      petugas_id: found.petugasId,
      event_id,
    }));

    const { error: upsertError } = await supabase
      .from("petugas_event_assignments")
      .upsert(rowsToUpsert, {
        onConflict: "petugas_id,event_id",
        ignoreDuplicates: true,
      });

    if (upsertError) {
      if (isMissingAssignmentsTableError(upsertError)) {
        return res.status(503).json({
          message:
            "Tabel petugas_event_assignments belum tersedia. Jalankan SQL migration 004_add_petugas_event_assignments.sql terlebih dahulu.",
        });
      }
      throw upsertError;
    }

    await syncLegacyPrimaryEvent(found.petugasId, mergedIds);
    const refreshed = await getAssignedEventsForPetugas(found.petugasId);
    const assignedEvents = refreshed?.assigned_events || [];

    return res.status(201).json({
      message: "Penugasan event berhasil ditambahkan",
      data: buildPetugasAssignmentResponse(found.petugasId, assignedEvents),
    });
  } catch (err) {
    console.error("Add petugas events error:", err);
    return res.status(err.statusCode || 500).json({
      message: err.message || "Gagal menambahkan penugasan event",
    });
  }
});

// DELETE /api/admin/petugas/:id/events/:eventId -> hapus penugasan event tertentu
router.delete("/petugas/:id/events/:eventId", async (req, res) => {
  try {
    const found = await findPetugasUser(req.params.id);
    if (found.error) {
      return res.status(found.status).json({ message: found.error });
    }

    const eventId = Number(req.params.eventId);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ message: "ID event tidak valid" });
    }

    const { data: deleted, error: delError } = await supabase
      .from("petugas_event_assignments")
      .delete()
      .eq("petugas_id", found.petugasId)
      .eq("event_id", eventId)
      .select("id")
      .maybeSingle();

    if (delError) {
      if (isMissingAssignmentsTableError(delError)) {
        return res.status(503).json({
          message:
            "Tabel petugas_event_assignments belum tersedia. Jalankan SQL migration 004_add_petugas_event_assignments.sql terlebih dahulu.",
        });
      }
      throw delError;
    }

    if (!deleted) {
      return res.status(404).json({
        message: "Penugasan event tidak ditemukan untuk petugas ini",
      });
    }

    const { data: remainingRows, error: remError } = await supabase
      .from("petugas_event_assignments")
      .select("event_id")
      .eq("petugas_id", found.petugasId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (remError) throw remError;

    const remainingIds = (remainingRows || []).map((r) => Number(r.event_id));
    await syncLegacyPrimaryEvent(found.petugasId, remainingIds);

    const refreshed = await getAssignedEventsForPetugas(found.petugasId);
    const assignedEvents = refreshed?.assigned_events || [];

    return res.json({
      message: "Penugasan event berhasil dihapus",
      data: buildPetugasAssignmentResponse(found.petugasId, assignedEvents),
    });
  } catch (err) {
    console.error("Delete petugas event error:", err);
    return res.status(err.statusCode || 500).json({
      message: err.message || "Gagal menghapus penugasan event",
    });
  }
});

// DELETE /api/admin/petugas/:id -> hapus akun petugas
router.delete("/petugas/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("users")
    .delete()
    .eq("id", req.params.id)
    .eq("role", "petugas")
    .select("id")
    .maybeSingle();

  if (error) {
    return res.status(409).json({
      message:
        "Petugas tidak bisa dihapus karena masih memiliki data terkait.",
      error: error.message,
    });
  }

  if (!data) {
    return res.status(404).json({
      message: "Petugas tidak ditemukan",
    });
  }

  res.json({ message: "Petugas berhasil dihapus" });
});

// ==========================================
// KELOLA TRANSAKSI (ADMIN READ-ONLY)
// ==========================================

const ORDER_STATUSES = [
  "pending",
  "paid",
  "cancelled",
  "expired",
];

function sanitizeOrderSearch(raw) {
  return String(raw ?? "")
    .replace(/[,()*]/g, " ")
    .trim();
}

function parseWibDateBound(dateStr, isEnd = false) {
  const clean = String(dateStr ?? "").trim();

  if (!clean) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return undefined;
  }

  const timePart = isEnd
    ? "23:59:59.999"
    : "00:00:00.000";

  const parsed = new Date(
    `${clean}T${timePart}+07:00`
  );

  return Number.isNaN(parsed.getTime())
    ? undefined
    : parsed.toISOString();
}

function applyAdminOrderFilters(
  query,
  filters,
  forcedStatus = null
) {
  let next = query;

  if (forcedStatus) {
    next = next.eq("status", forcedStatus);
  } else if (filters.status) {
    next = next.eq("status", filters.status);
  }

  if (filters.eventId) {
    next = next.eq("event_id", filters.eventId);
  }

  if (filters.startIso) {
    next = next.gte("created_at", filters.startIso);
  }

  if (filters.endIso) {
    next = next.lte("created_at", filters.endIso);
  }

  if (filters.orCondition) {
    next = next.or(filters.orCondition);
  }

  return next;
}

// GET /api/admin/orders -> daftar seluruh transaksi lintas pengguna
router.get("/orders", async (req, res) => {
  try {
    const rawSearch = sanitizeOrderSearch(
      req.query.search ?? req.query.q
    );

    const rawStatus = String(
      req.query.status ?? "all"
    )
      .trim()
      .toLowerCase();

    const rawEventId = String(
      req.query.event_id ?? ""
    ).trim();

    const startIso = parseWibDateBound(
      req.query.start_date,
      false
    );

    const endIso = parseWibDateBound(
      req.query.end_date,
      true
    );

    if (
      rawStatus !== "" &&
      rawStatus !== "all" &&
      !ORDER_STATUSES.includes(rawStatus)
    ) {
      return res.status(400).json({
        message: "Filter status transaksi tidak valid",
      });
    }

    let eventId = null;

    if (rawEventId && rawEventId !== "all") {
      eventId = Number(rawEventId);

      if (!Number.isInteger(eventId) || eventId <= 0) {
        return res.status(400).json({
          message: "Filter event tidak valid",
        });
      }
    }

    if (startIso === undefined || endIso === undefined) {
      return res.status(400).json({
        message: "Format tanggal harus YYYY-MM-DD",
      });
    }

    const page = Math.max(
      1,
      Number.parseInt(String(req.query.page ?? "1"), 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(String(req.query.limit ?? "10"), 10) || 10
      )
    );

    let orCondition = null;

    if (rawSearch) {
      const { data: matchedUsers, error: userSearchError } =
        await supabase
          .from("users")
          .select("id")
          .or(
            `name.ilike.%${rawSearch}%,email.ilike.%${rawSearch}%`
          )
          .limit(200);

      if (userSearchError) {
        return res.status(500).json({
          message: "Gagal mencari data pembeli",
          error: userSearchError.message,
        });
      }

      const matchedUserIds = (matchedUsers || [])
        .map((u) => u.id)
        .filter(Boolean);

      const orParts = [
        `order_code.ilike.%${rawSearch}%`,
        `customer_name.ilike.%${rawSearch}%`,
        `customer_email.ilike.%${rawSearch}%`,
      ];

      if (matchedUserIds.length > 0) {
        orParts.push(
          `user_id.in.(${matchedUserIds.join(",")})`
        );
      }

      orCondition = orParts.join(",");
    }

    const filters = {
      status:
        rawStatus !== "" && rawStatus !== "all"
          ? rawStatus
          : null,
      eventId,
      startIso,
      endIso,
      orCondition,
    };

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    // PERBAIKAN:
    // paid_at dihapus karena kolom tersebut tidak ada di tabel orders.
    const listQuery = applyAdminOrderFilters(
      supabase
        .from("orders")
        .select(
          "id, order_code, user_id, event_id, customer_name, customer_email, customer_phone, total_amount, status, created_at, expires_at, events(id, title), order_items(id, quantity)",
          { count: "exact" }
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
      filters
    );

    const statusToCount = filters.status
      ? [filters.status]
      : ORDER_STATUSES;

    const countPromises = statusToCount.map((st) =>
      applyAdminOrderFilters(
        supabase
          .from("orders")
          .select("id", { count: "exact", head: true }),
        filters,
        st
      ).then((r) => ({
        status: st,
        count: r.count || 0,
        error: r.error,
      }))
    );

    const [
      { data: rows, count, error: listError },
      ...countResults
    ] = await Promise.all([
      listQuery,
      ...countPromises,
    ]);

    if (listError) {
      return res.status(500).json({
        message: "Gagal mengambil daftar transaksi",
        error: listError.message,
      });
    }

    const countError = countResults.find(
      (c) => c.error
    )?.error;

    if (countError) {
      return res.status(500).json({
        message: "Gagal menghitung ringkasan transaksi",
        error: countError.message,
      });
    }

    const userIds = [
      ...new Set(
        (rows || [])
          .map((r) => r.user_id)
          .filter(Boolean)
      ),
    ];

    const usersById = new Map();

    if (userIds.length > 0) {
      const { data: usersRows, error: usersError } =
        await supabase
          .from("users")
          .select("id, name, email, phone")
          .in("id", userIds);

      if (usersError) {
        return res.status(500).json({
          message: "Gagal mengambil data pembeli",
          error: usersError.message,
        });
      }

      for (const u of usersRows || []) {
        usersById.set(u.id, u);
      }
    }

    const orders = (rows || []).map((row) => {
      const buyer = row.user_id
        ? usersById.get(row.user_id)
        : null;

      const ticketCount = (row.order_items || []).reduce(
        (sum, item) =>
          sum + (Number(item.quantity) || 0),
        0
      );

      return {
        id: row.id,
        order_code: row.order_code,
        user_id: row.user_id,
        customer_name:
          row.customer_name ?? buyer?.name ?? null,
        customer_email:
          row.customer_email ?? buyer?.email ?? null,
        customer_phone:
          row.customer_phone ?? buyer?.phone ?? null,
        event_id:
          row.event_id ?? row.events?.id ?? null,
        event_title: row.events?.title ?? null,
        total_amount: Number(row.total_amount) || 0,
        status: row.status,
        created_at: row.created_at,
        expires_at: row.expires_at ?? null,

        // Tidak mengirim paid_at karena kolom tidak tersedia.
        paid_at: null,

        ticket_count: ticketCount,
      };
    });

    const summaryMap = {
      paid: 0,
      pending: 0,
      cancelled: 0,
      expired: 0,
    };

    for (const item of countResults) {
      summaryMap[item.status] = item.count;
    }

    const total = count ?? orders.length;
    const totalPages = Math.max(
      1,
      Math.ceil(total / limit)
    );

    return res.json({
      orders,
      pagination: {
        page,
        limit,
        total,
        total_pages: totalPages,
      },
      summary: {
        total,
        paid: summaryMap.paid,
        pending: summaryMap.pending,
        cancelled: summaryMap.cancelled,
        expired: summaryMap.expired,
        cancelled_expired:
          summaryMap.cancelled + summaryMap.expired,
      },
    });
  } catch (err) {
    console.error("[Admin Get Orders Error]:", err);

    return res.status(500).json({
      message: "Terjadi kesalahan saat mengambil transaksi",
      error: err.message,
    });
  }
});

// GET /api/admin/orders/:code -> detail satu transaksi berdasarkan order_code
router.get("/orders/:code", async (req, res) => {
  try {
    const orderCode = String(
      req.params.code ?? ""
    ).trim();

    if (!orderCode) {
      return res.status(400).json({
        message: "Kode transaksi wajib diisi",
      });
    }

    // PERBAIKAN:
    // paid_at dihapus dari query karena kolom tidak tersedia.
    const { data: order, error: orderError } =
      await supabase
        .from("orders")
        .select(
          "id, order_code, user_id, event_id, customer_name, customer_email, customer_phone, total_amount, status, created_at, expires_at, events(id, title, slug, city, venue, venue_address, start_at, end_at), order_items(id, quantity, unit_price, ticket_type_id, ticket_types(id, name, gate))"
        )
        .eq("order_code", orderCode)
        .maybeSingle();

    if (orderError) {
      return res.status(500).json({
        message: "Gagal mengambil detail transaksi",
        error: orderError.message,
      });
    }

    if (!order) {
      return res.status(404).json({
        message: "Transaksi tidak ditemukan",
      });
    }

    let buyer = null;

    if (order.user_id) {
      const { data: userRow, error: userError } =
        await supabase
          .from("users")
          .select("id, name, email, phone")
          .eq("id", order.user_id)
          .maybeSingle();

      if (userError) {
        return res.status(500).json({
          message: "Gagal mengambil data pembeli",
          error: userError.message,
        });
      }

      buyer = userRow;
    }

    const orderItems = order.order_items || [];

    const itemIds = orderItems
      .map((item) => item.id)
      .filter(Boolean);

    let ticketRows = [];

    if (itemIds.length > 0) {
      const { data: ticketsData, error: ticketError } =
        await supabase
          .from("tickets")
          .select(
            "id, ticket_code, holder_name, is_used, status, used_at, used_by, order_item_id, gate, section, seat"
          )
          .in("order_item_id", itemIds)
          .order("id", { ascending: true });

      if (ticketError) {
        return res.status(500).json({
          message: "Gagal mengambil rincian e-ticket",
          error: ticketError.message,
        });
      }

      ticketRows = ticketsData || [];
    }

    const { data: reservationRows, error: resvError } =
      await supabase
        .from("seat_reservations")
        .select(
          "id, order_item_id, ticket_type_id, zone_id, section, seat_code, status, expires_at"
        )
        .eq("order_id", order.id)
        .order("id", { ascending: true });

    if (resvError) {
      return res.status(500).json({
        message: "Gagal mengambil data reservasi kursi",
        error: resvError.message,
      });
    }

    const checkerIds = [
      ...new Set(
        ticketRows
          .map((t) => t.used_by)
          .filter(Boolean)
      ),
    ];

    const checkerNamesById = new Map();

    if (checkerIds.length > 0) {
      const { data: checkers } = await supabase
        .from("users")
        .select("id, name")
        .in("id", checkerIds);

      for (const c of checkers || []) {
        checkerNamesById.set(c.id, c.name);
      }
    }

    const ticketsByItemId = new Map();

    for (const t of ticketRows) {
      const list =
        ticketsByItemId.get(t.order_item_id) || [];

      list.push(t);
      ticketsByItemId.set(t.order_item_id, list);
    }

    const reservationsByItemId = new Map();

    for (const r of reservationRows || []) {
      const list =
        reservationsByItemId.get(r.order_item_id) || [];

      list.push(r);
      reservationsByItemId.set(r.order_item_id, list);
    }

    const detailedItems = orderItems.map((item) => {
      const unitPrice = Number(item.unit_price) || 0;
      const quantity = Number(item.quantity) || 0;
      const itemGate = item.ticket_types?.gate ?? null;

      const itemTickets = (
        ticketsByItemId.get(item.id) || []
      ).map((t) => ({
        id: t.id,
        ticket_code: t.ticket_code,
        holder_name: t.holder_name ?? null,
        is_used: Boolean(t.is_used),
        status: t.status ?? null,
        used_at: t.used_at ?? null,
        used_by_name: t.used_by
          ? checkerNamesById.get(t.used_by) ?? null
          : null,
        gate: t.gate || itemGate,
        section: t.section ?? null,
        seat: t.seat ?? null,
      }));

      const itemSeats = (
        reservationsByItemId.get(item.id) || []
      ).map((r) => ({
        id: r.id,
        zone_id: r.zone_id,
        section: r.section,
        seat_code: r.seat_code,
        status: r.status,
      }));

      return {
        id: item.id,
        ticket_type_id: item.ticket_type_id,
        ticket_name:
          item.ticket_types?.name ?? "Jenis Tiket",
        gate: itemGate,
        unit_price: unitPrice,
        quantity,
        subtotal: unitPrice * quantity,
        seats: itemSeats,
        tickets: itemTickets,
      };
    });

    const allTickets = detailedItems.flatMap((item) =>
      item.tickets.map((t) => ({
        ...t,
        ticket_name: item.ticket_name,
      }))
    );

    const totalTickets = detailedItems.reduce(
      (sum, i) => sum + i.quantity,
      0
    );

    return res.json({
      id: order.id,
      order_code: order.order_code,
      status: order.status,
      total_amount: Number(order.total_amount) || 0,
      created_at: order.created_at,
      expires_at: order.expires_at ?? null,

      // Tidak mengirim paid_at karena kolom tidak tersedia.
      paid_at: null,

      ticket_count: totalTickets,
      customer: {
        user_id: order.user_id ?? null,
        name:
          order.customer_name ?? buyer?.name ?? null,
        email:
          order.customer_email ?? buyer?.email ?? null,
        phone:
          order.customer_phone ?? buyer?.phone ?? null,
      },
      event: order.events
        ? {
            id: order.events.id,
            title: order.events.title,
            slug: order.events.slug ?? null,
            city: order.events.city ?? null,
            venue: order.events.venue ?? null,
            venue_address:
              order.events.venue_address ?? null,
            start_at: order.events.start_at ?? null,
            end_at: order.events.end_at ?? null,
          }
        : null,
      items: detailedItems,
      tickets: allTickets,
      seat_reservations: reservationRows || [],
    });
  } catch (err) {
    console.error("[Admin Get Order Detail Error]:", err);

    return res.status(500).json({
      message:
        "Terjadi kesalahan saat mengambil detail transaksi",
      error: err.message,
    });
  }
});

// ==========================================
// LAPORAN ADMIN (HANYA STATUS PAID)
// ==========================================

function toJakartaDateKey(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function buildReportsAggregation(rows) {
  let totalRevenue = 0;
  let paidTransactions = 0;
  let totalTicketsSold = 0;

  const dailyMap = new Map();
  const eventMap = new Map();

  for (const row of rows || []) {
    if (row.status !== "paid") continue;

    const amount = Number(row.total_amount) || 0;
    const ticketCount = (row.order_items || []).reduce(
      (sum, item) => sum + (Number(item.quantity) || 0),
      0
    );

    totalRevenue += amount;
    paidTransactions += 1;
    totalTicketsSold += ticketCount;

    const dateKey = toJakartaDateKey(row.created_at);
    if (dateKey) {
      const currentDay = dailyMap.get(dateKey) || {
        date: dateKey,
        revenue: 0,
        transactions: 0,
        tickets_sold: 0,
      };
      currentDay.revenue += amount;
      currentDay.transactions += 1;
      currentDay.tickets_sold += ticketCount;
      dailyMap.set(dateKey, currentDay);
    }

    const eventId = row.event_id ?? row.events?.id ?? null;
    const eventKey = eventId !== null ? String(eventId) : "unknown";
    const eventTitle = row.events?.title ?? "Event Tidak Diketahui";

    const currentEvent = eventMap.get(eventKey) || {
      event_id: eventId,
      event_title: eventTitle,
      transactions: 0,
      tickets_sold: 0,
      total_revenue: 0,
    };
    currentEvent.transactions += 1;
    currentEvent.tickets_sold += ticketCount;
    currentEvent.total_revenue += amount;
    eventMap.set(eventKey, currentEvent);
  }

  const daily_report = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const event_report = Array.from(eventMap.values()).sort((a, b) => {
    if (b.total_revenue !== a.total_revenue) {
      return b.total_revenue - a.total_revenue;
    }
    return b.tickets_sold - a.tickets_sold;
  });

  return {
    summary: {
      total_revenue: totalRevenue,
      paid_transactions: paidTransactions,
      tickets_sold: totalTicketsSold,
    },
    daily_report,
    event_report,
  };
}

// GET /api/admin/reports -> ringkasan pendapatan, grafik harian, dan rekap per event (status paid saja)
router.get("/reports", async (req, res) => {
  try {
    const rawStartDate = String(req.query.start_date ?? "").trim();
    const rawEndDate = String(req.query.end_date ?? "").trim();

    const startIso = parseWibDateBound(rawStartDate, false);
    const endIso = parseWibDateBound(rawEndDate, true);

    if (startIso === undefined || endIso === undefined) {
      return res.status(400).json({
        message: "Format tanggal harus YYYY-MM-DD",
      });
    }

    if (rawStartDate && rawEndDate && rawStartDate > rawEndDate) {
      return res.status(400).json({
        message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir",
      });
    }

    const BATCH_SIZE = 1000;
    const allPaidRows = [];
    let offset = 0;

    while (true) {
      let query = supabase
        .from("orders")
        .select(
          "id, event_id, total_amount, status, created_at, events(id, title), order_items(quantity)"
        )
        .eq("status", "paid")
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + BATCH_SIZE - 1);

      if (startIso) {
        query = query.gte("created_at", startIso);
      }
      if (endIso) {
        query = query.lte("created_at", endIso);
      }

      const { data: batch, error } = await query;

      if (error) {
        return res.status(500).json({
          message: "Gagal mengambil data laporan",
          error: error.message,
        });
      }

      const rows = batch || [];
      allPaidRows.push(...rows);

      if (rows.length < BATCH_SIZE) break;
      offset += BATCH_SIZE;
    }

    const report = buildReportsAggregation(allPaidRows);

    return res.json({
      ...report,
      period: {
        start_date: rawStartDate || null,
        end_date: rawEndDate || null,
      },
    });
  } catch (err) {
    console.error("[Admin Get Reports Error]:", err);
    return res.status(500).json({
      message: "Terjadi kesalahan saat memproses laporan",
      error: err.message,
    });
  }
});

// ==========================================
// MONITORING PETUGAS (ADMIN READ-ONLY)
// ==========================================

const SCAN_LOG_STATUSES = [
  "valid",
  "used",
  "invalid",
  "wrong_gate",
  "cancelled",
  "expired",
];

// GET /api/admin/monitoring-petugas -> statistik, rekap per petugas, dan riwayat scan seluruh petugas
router.get("/monitoring-petugas", async (req, res) => {
  try {
    const rawPetugasId = String(req.query.petugas_id ?? "").trim();
    const rawEventId = String(req.query.event_id ?? "").trim();
    const rawStatus = String(req.query.status ?? "all").trim().toLowerCase();
    const rawStartDate = String(req.query.start_date ?? "").trim();
    const rawEndDate = String(req.query.end_date ?? "").trim();

    let petugasIdFilter = null;
    if (rawPetugasId && rawPetugasId !== "all") {
      petugasIdFilter = Number(rawPetugasId);
      if (!Number.isInteger(petugasIdFilter) || petugasIdFilter <= 0) {
        return res.status(400).json({ message: "Filter petugas tidak valid" });
      }
    }

    let eventIdFilter = null;
    if (rawEventId && rawEventId !== "all") {
      eventIdFilter = Number(rawEventId);
      if (!Number.isInteger(eventIdFilter) || eventIdFilter <= 0) {
        return res.status(400).json({ message: "Filter event tidak valid" });
      }
    }

    if (
      rawStatus !== "" &&
      rawStatus !== "all" &&
      rawStatus !== "non_valid" &&
      !SCAN_LOG_STATUSES.includes(rawStatus)
    ) {
      return res.status(400).json({ message: "Filter hasil scan tidak valid" });
    }

    const startIso = parseWibDateBound(rawStartDate, false);
    const endIso = parseWibDateBound(rawEndDate, true);

    if (startIso === undefined || endIso === undefined) {
      return res.status(400).json({ message: "Format tanggal harus YYYY-MM-DD" });
    }

    if (rawStartDate && rawEndDate && rawStartDate > rawEndDate) {
      return res.status(400).json({
        message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir",
      });
    }

    // Ambil daftar seluruh petugas dan event untuk dropdown filter & profil penugasan
    const [officersRes, eventsRes] = await Promise.all([
      supabase
        .from("users")
        .select(
          "id, name, email, gate, event_id, shift_name, shift_start, shift_end, events(id, title)"
        )
        .eq("role", "petugas")
        .order("name", { ascending: true }),
      supabase
        .from("events")
        .select("id, title")
        .order("created_at", { ascending: false }),
    ]);

    if (officersRes.error) {
      return res.status(500).json({
        message: "Gagal mengambil daftar petugas",
        error: officersRes.error.message,
      });
    }

    if (eventsRes.error) {
      return res.status(500).json({
        message: "Gagal mengambil daftar event",
        error: eventsRes.error.message,
      });
    }

    // Ambil seluruh log scan sesuai filter tanggal & petugas (paginasi batch 1000)
    const BATCH_SIZE = 1000;
    const allLogs = [];
    let offset = 0;

    while (true) {
      let query = supabase
        .from("ticket_scan_logs")
        .select(
          "id, ticket_id, scanned_code, scanned_by, status, checked_in, scanned_at, tickets(ticket_code, holder_name, gate, section, seat, order_items(ticket_types(name, event_id, events(id, title))))"
        )
        .order("scanned_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + BATCH_SIZE - 1);

      if (petugasIdFilter) {
        query = query.eq("scanned_by", petugasIdFilter);
      }
      if (startIso) {
        query = query.gte("scanned_at", startIso);
      }
      if (endIso) {
        query = query.lte("scanned_at", endIso);
      }

      const { data: batch, error: logError } = await query;

      if (logError) {
        return res.status(500).json({
          message: "Gagal mengambil riwayat scan tiket",
          error: logError.message,
        });
      }

      const rows = batch || [];
      allLogs.push(...rows);

      if (rows.length < BATCH_SIZE) break;
      offset += BATCH_SIZE;
    }

    // Pastikan akun yang pernah melakukan scan tetapi bukan/belum di daftar petugas tetap memiliki nama
    const officerMap = new Map();
    const { assignmentsByPetugas: officerAssignments } =
      await fetchAssignmentsByPetugasIds(officersRes.data || []);

    for (const o of officersRes.data || []) {
      const assignedEvents = officerAssignments.get(Number(o.id)) || [];
      officerMap.set(o.id, {
        id: o.id,
        name: o.name,
        email: o.email,
        gate: o.gate ?? null,
        event_id: assignedEvents[0]?.id ?? o.event_id ?? null,
        event_title:
          assignedEvents.length > 0
            ? assignedEvents.map((e) => e.title).join(", ")
            : o.events?.title ?? null,
        assigned_events: assignedEvents,
        shift_name: o.shift_name ?? null,
        shift_start: hhmm(o.shift_start),
        shift_end: hhmm(o.shift_end),
      });
    }

    const extraScannerIds = [
      ...new Set(
        allLogs
          .map((l) => l.scanned_by)
          .filter((id) => id && !officerMap.has(id))
      ),
    ];

    if (extraScannerIds.length > 0) {
      const { data: extraUsers } = await supabase
        .from("users")
        .select(
          "id, name, email, gate, event_id, shift_name, shift_start, shift_end, events(id, title)"
        )
        .in("id", extraScannerIds);

      const { assignmentsByPetugas: extraAssignments } =
        await fetchAssignmentsByPetugasIds(extraUsers || []);

      for (const u of extraUsers || []) {
        const assignedEvents = extraAssignments.get(Number(u.id)) || [];
        officerMap.set(u.id, {
          id: u.id,
          name: u.name,
          email: u.email,
          gate: u.gate ?? null,
          event_id: assignedEvents[0]?.id ?? u.event_id ?? null,
          event_title:
            assignedEvents.length > 0
              ? assignedEvents.map((e) => e.title).join(", ")
              : u.events?.title ?? null,
          assigned_events: assignedEvents,
          shift_name: u.shift_name ?? null,
          shift_start: hhmm(u.shift_start),
          shift_end: hhmm(u.shift_end),
        });
      }
    }

    // Normalisasi baris riwayat dan terapkan filter event & status scan
    const normalizedLogs = [];
    for (const row of allLogs) {
      const officer = row.scanned_by ? officerMap.get(row.scanned_by) : null;
      const ticketType = row.tickets?.order_items?.ticket_types ?? null;
      const ticketEvent = ticketType?.events ?? null;
      const resolvedEventId = ticketType?.event_id ?? ticketEvent?.id ?? null;
      const resolvedEventTitle = ticketEvent?.title ?? null;

      if (eventIdFilter && Number(resolvedEventId) !== eventIdFilter) {
        continue;
      }

      if (rawStatus === "non_valid") {
        if (row.status === "valid") continue;
      } else if (rawStatus && rawStatus !== "all") {
        if (row.status !== rawStatus) continue;
      }

      normalizedLogs.push({
        id: row.id,
        ticket_id: row.ticket_id ?? null,
        ticket_code: row.scanned_code || row.tickets?.ticket_code || "-",
        holder_name: row.tickets?.holder_name ?? null,
        ticket_type: ticketType?.name ?? null,
        gate: row.tickets?.gate ?? officer?.gate ?? null,
        section: row.tickets?.section ?? null,
        seat: row.tickets?.seat ?? null,
        event_id: resolvedEventId,
        event_title: resolvedEventTitle,
        petugas_id: row.scanned_by ?? null,
        petugas_name: officer?.name ?? null,
        petugas_email: officer?.email ?? null,
        status: row.status ?? null,
        checked_in: Boolean(row.checked_in),
        scanned_at: row.scanned_at,
      });
    }

    // Hitung statistik dan rekap per petugas dari riwayat scan terfilter
    let validScans = 0;
    let checkedInScans = 0;
    let usedScans = 0;
    let invalidExactScans = 0;
    let otherRejectedScans = 0;
    const activeOfficerIds = new Set();
    const recapByOfficer = new Map();

    // Siapkan entri awal untuk semua petugas sesuai filter petugas_id
    for (const officer of officerMap.values()) {
      if (petugasIdFilter && officer.id !== petugasIdFilter) continue;
      recapByOfficer.set(officer.id, {
        petugas_id: officer.id,
        name: officer.name,
        email: officer.email,
        gate: officer.gate,
        assigned_event_id: officer.event_id,
        assigned_event_title: officer.event_title,
        assigned_events: officer.assigned_events || [],
        shift_name: officer.shift_name,
        shift_start: officer.shift_start,
        shift_end: officer.shift_end,
        total_scans: 0,
        valid_scans: 0,
        checked_in_scans: 0,
        used_scans: 0,
        invalid_scans: 0,
        last_scanned_at: null,
      });
    }

    for (const log of normalizedLogs) {
      const isValid = log.status === "valid" || log.checked_in;
      if (isValid) {
        validScans += 1;
      } else if (log.status === "used") {
        usedScans += 1;
      } else if (log.status === "invalid") {
        invalidExactScans += 1;
      } else {
        otherRejectedScans += 1;
      }

      if (log.checked_in) {
        checkedInScans += 1;
      }

      if (log.petugas_id) {
        activeOfficerIds.add(log.petugas_id);
        let recap = recapByOfficer.get(log.petugas_id);
        if (!recap) {
          recap = {
            petugas_id: log.petugas_id,
            name: log.petugas_name ?? `Petugas #${log.petugas_id}`,
            email: log.petugas_email ?? null,
            gate: null,
            assigned_event_id: null,
            assigned_event_title: null,
            shift_name: null,
            shift_start: null,
            shift_end: null,
            total_scans: 0,
            valid_scans: 0,
            checked_in_scans: 0,
            used_scans: 0,
            invalid_scans: 0,
            last_scanned_at: null,
          };
          recapByOfficer.set(log.petugas_id, recap);
        }

        recap.total_scans += 1;
        if (isValid) {
          recap.valid_scans += 1;
        } else {
          recap.invalid_scans += 1;
          if (log.status === "used") {
            recap.used_scans += 1;
          }
        }
        if (log.checked_in) {
          recap.checked_in_scans += 1;
        }
        if (
          !recap.last_scanned_at ||
          new Date(log.scanned_at).getTime() >
            new Date(recap.last_scanned_at).getTime()
        ) {
          recap.last_scanned_at = log.scanned_at;
        }
      }
    }

    const officerSummary = Array.from(recapByOfficer.values()).sort((a, b) => {
      if (b.total_scans !== a.total_scans) return b.total_scans - a.total_scans;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });

    return res.json({
      summary: {
        total_scans: normalizedLogs.length,
        valid_scans: validScans,
        checked_in_scans: checkedInScans,
        invalid_scans: normalizedLogs.length - validScans,
        used_scans: usedScans,
        invalid_exact_scans: invalidExactScans,
        other_rejected_scans: otherRejectedScans,
        active_officers: activeOfficerIds.size,
      },
      officer_summary: officerSummary,
      logs: normalizedLogs,
      filters: {
        officers: (officersRes.data || []).map((o) => ({
          id: o.id,
          name: o.name,
          gate: o.gate ?? null,
        })),
        events: eventsRes.data || [],
      },
    });
  } catch (err) {
    console.error("[Admin Monitoring Petugas Error]:", err);
    return res.status(500).json({
      message: "Terjadi kesalahan saat mengambil data monitoring petugas",
      error: err.message,
    });
  }
});

module.exports = router;
