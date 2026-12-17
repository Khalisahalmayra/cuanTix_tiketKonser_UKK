const supabase = require("../config/database");

/**
 * Deteksi error Supabase ketika tabel petugas_event_assignments belum dimigrasi.
 */
function isMissingAssignmentsTableError(error) {
  if (!error) return false;
  const code = String(error.code || "").trim();
  const message = String(error.message || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    message.includes("petugas_event_assignments")
  );
}

/**
 * Validasi dan deduplikasi array event_id menjadi array bilangan bulat positif.
 */
function normalizeEventIds(rawEventIds) {
  if (!Array.isArray(rawEventIds)) {
    return { error: "event_ids harus berupa daftar angka ID event" };
  }

  const uniqueIds = [];
  const seen = new Set();

  for (const raw of rawEventIds) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) {
      return { error: "Setiap ID event harus berupa bilangan bulat positif" };
    }
    if (!seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  return { eventIds: uniqueIds };
}

/**
 * Ambil daftar event terverifikasi berdasarkan array eventIds.
 */
async function verifyEventsExist(eventIds) {
  if (!eventIds.length) {
    return { events: [] };
  }

  const { data, error } = await supabase
    .from("events")
    .select("id, title, status, start_at, city, venue")
    .in("id", eventIds);

  if (error) {
    return { error: "Gagal memeriksa daftar event", status: 500, detail: error.message };
  }

  const foundById = new Map((data || []).map((ev) => [Number(ev.id), ev]));
  const missing = eventIds.filter((id) => !foundById.has(id));

  if (missing.length > 0) {
    return {
      error: `Event tidak ditemukan (ID: ${missing.join(", ")})`,
      status: 400,
    };
  }

  return {
    events: eventIds.map((id) => foundById.get(id)),
  };
}

function mapAssignmentRow(row) {
  const ev = row.events || {};
  return {
    id: Number(row.event_id),
    title: ev.title || `Event #${row.event_id}`,
    status: ev.status ?? null,
    start_at: ev.start_at ?? null,
    city: ev.city ?? null,
    venue: ev.venue ?? null,
    assigned_at: row.created_at ?? null,
  };
}

/**
 * Ambil penugasan event untuk sekumpulan petugas_id dengan fallback aman ke users.event_id
 * bila tabel relasi belum dimigrasi atau baris legacy belum ter-backfill.
 */
async function fetchAssignmentsByPetugasIds(petugasRows = []) {
  const resultMap = new Map();
  const petugasIds = [
    ...new Set(
      (petugasRows || [])
        .map((p) => Number(p.id))
        .filter((id) => Number.isInteger(id) && id > 0)
    ),
  ];

  for (const id of petugasIds) {
    resultMap.set(id, []);
  }

  if (petugasIds.length === 0) {
    return { assignmentsByPetugas: resultMap, tableReady: true };
  }

  const { data, error } = await supabase
    .from("petugas_event_assignments")
    .select(
      "id, petugas_id, event_id, created_at, events(id, title, status, start_at, city, venue)"
    )
    .in("petugas_id", petugasIds)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  const tableReady = !error;

  if (error && !isMissingAssignmentsTableError(error)) {
    throw error;
  }

  if (tableReady) {
    for (const row of data || []) {
      const pid = Number(row.petugas_id);
      const list = resultMap.get(pid) || [];
      if (!list.some((item) => Number(item.id) === Number(row.event_id))) {
        list.push(mapAssignmentRow(row));
      }
      resultMap.set(pid, list);
    }
  }

  // Fallback ke kolom lama users.event_id jika belum dimigrasi / belum ter-backfill
  for (const row of petugasRows || []) {
    const pid = Number(row.id);
    const current = resultMap.get(pid) || [];
    if (current.length === 0 && row.event_id) {
      const legacyEvent = row.events || {};
      resultMap.set(pid, [
        {
          id: Number(row.event_id),
          title: legacyEvent.title || `Event #${row.event_id}`,
          status: legacyEvent.status ?? null,
          start_at: legacyEvent.start_at ?? null,
          city: legacyEvent.city ?? null,
          venue: legacyEvent.venue ?? null,
          assigned_at: null,
        },
      ]);
    }
  }

  return { assignmentsByPetugas: resultMap, tableReady };
}

/**
 * Sinkronkan kolom legacy users.event_id ke event pertama (atau null)
 * agar modul lama tetap konsisten.
 */
async function syncLegacyPrimaryEvent(petugasId, eventIds) {
  const primaryEventId = eventIds.length > 0 ? Number(eventIds[0]) : null;
  const { error } = await supabase
    .from("users")
    .update({ event_id: primaryEventId })
    .eq("id", petugasId)
    .eq("role", "petugas");

  if (error) throw error;
}

/**
 * Ganti seluruh penugasan event seorang petugas secara sinkron.
 */
async function replacePetugasEventAssignments(petugasId, eventIds) {
  const { data: existingRows, error: fetchError } = await supabase
    .from("petugas_event_assignments")
    .select("id, event_id")
    .eq("petugas_id", petugasId);

  if (fetchError) {
    if (isMissingAssignmentsTableError(fetchError)) {
      const err = new Error(
        "Tabel petugas_event_assignments belum tersedia. Jalankan SQL migration 004_add_petugas_event_assignments.sql terlebih dahulu."
      );
      err.statusCode = 503;
      throw err;
    }
    throw fetchError;
  }

  const targetSet = new Set(eventIds.map(Number));
  const existingSet = new Set((existingRows || []).map((r) => Number(r.event_id)));

  const toDeleteIds = (existingRows || [])
    .filter((r) => !targetSet.has(Number(r.event_id)))
    .map((r) => Number(r.event_id));

  const toInsert = eventIds
    .filter((id) => !existingSet.has(Number(id)))
    .map((event_id) => ({
      petugas_id: Number(petugasId),
      event_id: Number(event_id),
    }));

  if (toDeleteIds.length > 0) {
    const { error: delError } = await supabase
      .from("petugas_event_assignments")
      .delete()
      .eq("petugas_id", petugasId)
      .in("event_id", toDeleteIds);

    if (delError) throw delError;
  }

  if (toInsert.length > 0) {
    const { error: insError } = await supabase
      .from("petugas_event_assignments")
      .upsert(toInsert, {
        onConflict: "petugas_id,event_id",
        ignoreDuplicates: true,
      });

    if (insError) throw insError;
  }

  await syncLegacyPrimaryEvent(petugasId, eventIds);
}

/**
 * Ambil daftar event terbaru milik satu petugas setelah perubahan.
 */
async function getAssignedEventsForPetugas(petugasId) {
  const { data: userRow, error: userError } = await supabase
    .from("users")
    .select("id, event_id, events(id, title, status, start_at, city, venue)")
    .eq("id", petugasId)
    .eq("role", "petugas")
    .maybeSingle();

  if (userError) throw userError;
  if (!userRow) return null;

  const { assignmentsByPetugas, tableReady } = await fetchAssignmentsByPetugasIds([
    userRow,
  ]);

  return {
    assigned_events: assignmentsByPetugas.get(Number(userRow.id)) || [],
    tableReady,
  };
}

module.exports = {
  isMissingAssignmentsTableError,
  normalizeEventIds,
  verifyEventsExist,
  fetchAssignmentsByPetugasIds,
  syncLegacyPrimaryEvent,
  replacePetugasEventAssignments,
  getAssignedEventsForPetugas,
};
