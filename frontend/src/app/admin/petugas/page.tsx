"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarPlus,
  Check,
  Plus,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import {
  AdminBannerState,
  AdminConfirmModal,
  AdminStatePanel,
  AdminToastBanner,
} from "../components/AdminUi";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

type AssignedEvent = {
  id: number;
  title: string;
  status: string | null;
  start_at?: string | null;
  city?: string | null;
  venue?: string | null;
};

type Petugas = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  gate: string | null;
  event_id: number | null;
  event_ids?: number[];
  event_title: string | null;
  assigned_events?: AssignedEvent[];
  shift_name: string | null;
  shift_start: string | null;
  shift_end: string | null;
};

type EventOption = {
  id: number;
  title: string;
  city?: string | null;
  status: string;
};

type FormState = {
  name: string;
  email: string;
  phone: string;
  password: string;
  gate: string;
  event_ids: number[];
  shift_name: string;
  shift_start: string;
  shift_end: string;
};

const emptyForm: FormState = {
  name: "",
  email: "",
  phone: "",
  password: "",
  gate: "",
  event_ids: [],
  shift_name: "Shift 1",
  shift_start: "08:00",
  shift_end: "16:00",
};

function getAssignedEvents(p: Petugas): AssignedEvent[] {
  if (Array.isArray(p.assigned_events) && p.assigned_events.length > 0) {
    return p.assigned_events;
  }
  if (p.event_id && p.event_title) {
    return [
      {
        id: p.event_id,
        title: p.event_title,
        status: null,
      },
    ];
  }
  return [];
}

export default function AdminPetugasPage() {
  const [petugas, setPetugas] = useState<Petugas[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  // null = modal tertutup, "new" = tambah, objek = edit profil/gate/shift
  const [editing, setEditing] = useState<Petugas | "new" | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal Atur Event (penugasan many-to-many)
  const [assignTarget, setAssignTarget] = useState<Petugas | null>(null);
  const [selectedEventIds, setSelectedEventIds] = useState<number[]>([]);
  const [assignSearch, setAssignSearch] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState("");

  // Hapus satu penugasan event langsung dari badge baris petugas
  const [removingBadgeKey, setRemovingBadgeKey] = useState<string | null>(null);

  // Konfirmasi hapus akun petugas
  const [deleteTarget, setDeleteTarget] = useState<Petugas | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isNew = editing === "new";

  const fetchPetugasAndEvents = useCallback(async () => {
    const [pRes, eRes] = await Promise.all([
      fetch(`${API_URL}/api/admin/petugas`, { credentials: "include" }),
      fetch(`${API_URL}/api/admin/events`, { credentials: "include" }),
    ]);
    const pData = await pRes.json();
    if (!pRes.ok) throw new Error(pData.message || "Gagal memuat petugas");

    const eData = await eRes.json();
    return {
      petugasList: Array.isArray(pData) ? (pData as Petugas[]) : [],
      eventList:
        eRes.ok && Array.isArray(eData) ? (eData as EventOption[]) : null,
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { petugasList, eventList } = await fetchPetugasAndEvents();
      setPetugas(petugasList);
      if (eventList) setEvents(eventList);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat petugas");
    } finally {
      setLoading(false);
    }
  }, [fetchPetugasAndEvents]);

  useEffect(() => {
    let active = true;
    fetchPetugasAndEvents()
      .then(({ petugasList, eventList }) => {
        if (!active) return;
        setPetugas(petugasList);
        if (eventList) setEvents(eventList);
        setError("");
      })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Gagal memuat petugas");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchPetugasAndEvents]);

  const openNew = () => {
    setEditing("new");
    setFormError("");
    setForm(emptyForm);
  };

  const openEdit = (p: Petugas) => {
    setEditing(p);
    setFormError("");
    setForm({
      name: p.name,
      email: p.email,
      phone: p.phone ?? "",
      password: "",
      gate: p.gate ?? "",
      event_ids: getAssignedEvents(p).map((ev) => ev.id),
      shift_name: p.shift_name ?? "",
      shift_start: p.shift_start ?? "",
      shift_end: p.shift_end ?? "",
    });
  };

  const closeModal = () => {
    if (saving) return;
    setEditing(null);
    setFormError("");
  };

  const toggleFormEventId = (eventId: number) => {
    setForm((prev) => {
      const exists = prev.event_ids.includes(eventId);
      return {
        ...prev,
        event_ids: exists
          ? prev.event_ids.filter((id) => id !== eventId)
          : [...prev.event_ids, eventId],
      };
    });
  };

  const openAssignModal = async (p: Petugas) => {
    const initialIds = getAssignedEvents(p).map((ev) => Number(ev.id));
    setAssignTarget(p);
    setSelectedEventIds(initialIds);
    setAssignSearch("");
    setAssignError("");
    setAssignLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/admin/petugas/${p.id}/events`, {
        credentials: "include",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || "Gagal memuat penugasan event");
      }
      const serverIds = Array.isArray(json?.data?.event_ids)
        ? json.data.event_ids.map(Number)
        : initialIds;
      setSelectedEventIds(serverIds);
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : "Gagal memuat penugasan event"
      );
    } finally {
      setAssignLoading(false);
    }
  };

  const closeAssignModal = () => {
    if (assignSaving) return;
    setAssignTarget(null);
    setAssignError("");
    setAssignSearch("");
  };

  const toggleAssignEventId = (eventId: number) => {
    setSelectedEventIds((prev) =>
      prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId]
    );
  };

  const filteredAssignEvents = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        (ev.city && ev.city.toLowerCase().includes(q))
    );
  }, [events, assignSearch]);

  const handleSaveAssignments = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!assignTarget) return;

    setAssignSaving(true);
    setAssignError("");
    setBanner(null);

    try {
      const res = await fetch(
        `${API_URL}/api/admin/petugas/${assignTarget.id}/events`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event_ids: selectedEventIds }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message || "Gagal menyimpan penugasan event petugas"
        );
      }

      const targetName = assignTarget.name;
      const totalSelected = selectedEventIds.length;
      setAssignTarget(null);
      setBanner({
        type: "success",
        message:
          totalSelected > 0
            ? `Penugasan ${totalSelected} event untuk "${targetName}" berhasil disimpan.`
            : `Seluruh penugasan event untuk "${targetName}" telah dikosongkan.`,
      });
      await load();
    } catch (err) {
      setAssignError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan penugasan event petugas"
      );
    } finally {
      setAssignSaving(false);
    }
  };

  const handleQuickRemoveEvent = async (
    p: Petugas,
    ev: AssignedEvent
  ) => {
    const key = `${p.id}-${ev.id}`;
    setRemovingBadgeKey(key);
    setBanner(null);
    try {
      const res = await fetch(
        `${API_URL}/api/admin/petugas/${p.id}/events/${ev.id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Gagal menghapus penugasan event");
      }

      setBanner({
        type: "success",
        message: `Event "${ev.title}" dihapus dari penugasan "${p.name}".`,
      });
      await load();
    } catch (err) {
      setBanner({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal menghapus penugasan event.",
      });
    } finally {
      setRemovingBadgeKey(null);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;

    if (!form.name.trim() || !form.email.trim()) {
      setFormError("Nama dan email wajib diisi.");
      return;
    }
    if (isNew && form.password.length < 6) {
      setFormError("Password minimal 6 karakter.");
      return;
    }
    if (!form.shift_start || !form.shift_end) {
      setFormError("Jam mulai dan jam selesai shift wajib diisi.");
      return;
    }

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      gate: form.gate.trim(),
      shift_name: form.shift_name.trim(),
      shift_start: form.shift_start,
      shift_end: form.shift_end,
    };

    if (isNew) {
      payload.event_ids = form.event_ids;
    }

    // Password hanya dikirim jika diisi (saat edit = reset password).
    if (form.password) payload.password = form.password;

    setSaving(true);
    setFormError("");
    setBanner(null);

    try {
      const url = isNew
        ? `${API_URL}/api/admin/petugas`
        : `${API_URL}/api/admin/petugas/${(editing as Petugas).id}`;

      const res = await fetch(url, {
        method: isNew ? "POST" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Gagal menyimpan data petugas");

      setEditing(null);
      setBanner({
        type: "success",
        message: isNew
          ? `Petugas "${form.name.trim()}" berhasil ditambahkan.`
          : `Data petugas "${form.name.trim()}" berhasil diperbarui.`,
      });
      await load();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan data petugas"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/petugas/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({
          type: "error",
          message: data.message || "Gagal menghapus petugas.",
        });
        return;
      }
      setBanner({
        type: "success",
        message: `Petugas "${deleteTarget.name}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await load();
    } catch {
      setBanner({
        type: "error",
        message: "Gagal menghapus petugas.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Kelola Petugas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Atur akun, gate, daftar event yang dijaga (multi-event), dan jam
            shift petugas scan. Petugas hanya dapat melakukan scan tiket untuk
            event yang ditugaskan.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95"
          style={{
            backgroundImage: "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Petugas
        </button>
      </div>

      <AdminToastBanner banner={banner} onDismiss={() => setBanner(null)} />

      <div className="overflow-hidden rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
        {loading ? (
          <AdminStatePanel mode="loading" message="Memuat data petugas..." />
        ) : error ? (
          <AdminStatePanel
            mode="error"
            title="Gagal memuat petugas"
            message={error}
            onRetry={() => void load()}
          />
        ) : petugas.length === 0 ? (
          <AdminStatePanel
            mode="empty"
            title="Belum ada akun petugas"
            message="Tambahkan petugas scan untuk mulai menugaskan gate, event, dan shift."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm text-slate-700">
              <thead className="border-b border-[#EEE7F4] bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Petugas</th>
                  <th className="px-5 py-3.5">Gate</th>
                  <th className="px-5 py-3.5">Event Ditugaskan</th>
                  <th className="px-5 py-3.5">Shift</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {petugas.map((p) => {
                  const assignedList = getAssignedEvents(p);
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-purple-50/30"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-[#7C3AED]">
                            <ShieldCheck className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">
                              {p.name}
                            </p>
                            <p className="text-xs text-slate-500">{p.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        {p.gate ? (
                          <span className="inline-flex rounded-full border border-[#EEE7F4] bg-[#F8F5FC] px-2.5 py-0.5 text-xs font-medium text-[#7C3AED]">
                            {p.gate}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-amber-600">
                            Belum diatur
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        {assignedList.length > 0 ? (
                          <div className="flex max-w-md flex-wrap gap-1.5">
                            {assignedList.map((ev) => {
                              const badgeKey = `${p.id}-${ev.id}`;
                              const isRemoving = removingBadgeKey === badgeKey;
                              return (
                                <span
                                  key={ev.id}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[#EEE7F4] bg-[#F8F5FC] py-0.5 pl-2.5 pr-1.5 text-xs font-medium text-slate-800"
                                >
                                  <span className="max-w-[200px] truncate">
                                    {ev.title}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isRemoving}
                                    onClick={() =>
                                      void handleQuickRemoveEvent(p, ev)
                                    }
                                    title={`Hapus penugasan ${ev.title}`}
                                    aria-label={`Hapus penugasan ${ev.title}`}
                                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-100 hover:text-[#E91E8C] disabled:opacity-40"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-amber-600">
                            Belum ada event
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        {p.shift_start && p.shift_end ? (
                          <>
                            <span className="font-semibold text-slate-800">
                              {p.shift_name || "Shift"}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {p.shift_start}–{p.shift_end} WIB
                            </span>
                          </>
                        ) : (
                          <span className="text-xs font-medium text-amber-600">
                            Belum diatur
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => void openAssignModal(p)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-pink-200 bg-pink-50/70 px-3 py-1.5 text-xs font-semibold text-[#E91E8C] transition hover:bg-pink-100/70"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            Atur Event
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-100"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Profil Petugas */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(ev) => ev.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#EEE7F4] bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              {isNew ? "Tambah Petugas" : "Edit Petugas"}
            </h3>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-semibold text-slate-700">
                Nama
                <input
                  value={form.name}
                  onChange={(ev) => setForm({ ...form, name: ev.target.value })}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(ev) =>
                    setForm({ ...form, email: ev.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                No. telepon (opsional)
                <input
                  value={form.phone}
                  onChange={(ev) =>
                    setForm({ ...form, phone: ev.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                {isNew ? "Password" : "Password baru"}
                <input
                  type="password"
                  value={form.password}
                  onChange={(ev) =>
                    setForm({ ...form, password: ev.target.value })
                  }
                  placeholder={
                    isNew ? "Minimal 6 karakter" : "Kosongkan jika tidak diubah"
                  }
                  autoComplete="new-password"
                  className={inputClass}
                />
              </label>

              <hr className="border-slate-100" />

              <label className="block text-sm font-semibold text-slate-700">
                Gate
                <input
                  value={form.gate}
                  onChange={(ev) => setForm({ ...form, gate: ev.target.value })}
                  placeholder="Mis. Gate 1"
                  maxLength={100}
                  className={inputClass}
                />
              </label>

              {isNew ? (
                <div>
                  <span className="block text-sm font-semibold text-slate-700">
                    Event yang dijaga (opsional, bisa lebih dari satu)
                  </span>
                  {events.length === 0 ? (
                    <p className="mt-1.5 rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] px-3 py-2 text-xs text-slate-500">
                      Belum ada event tersedia.
                    </p>
                  ) : (
                    <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2">
                      {events.map((ev) => {
                        const checked = form.event_ids.includes(ev.id);
                        return (
                          <label
                            key={ev.id}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                              checked
                                ? "bg-[#F8F5FC] font-semibold text-[#7C3AED]"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleFormEventId(ev.id)}
                              className="h-4 w-4 rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]"
                            />
                            <span className="min-w-0 flex-1 truncate">
                              {ev.title}
                              {ev.status !== "published" ? ` (${ev.status})` : ""}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] px-3 py-2.5 text-xs text-slate-600">
                  Penugasan event dikelola terpisah melalui tombol{" "}
                  <span className="font-semibold text-[#E91E8C]">
                    Atur Event
                  </span>{" "}
                  agar daftar multi-event tetap terjaga.
                </div>
              )}

              <label className="block text-sm font-semibold text-slate-700">
                Nama shift
                <input
                  value={form.shift_name}
                  onChange={(ev) =>
                    setForm({ ...form, shift_name: ev.target.value })
                  }
                  placeholder="Mis. Shift 1"
                  maxLength={50}
                  className={inputClass}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-semibold text-slate-700">
                  Jam mulai
                  <input
                    type="time"
                    value={form.shift_start}
                    onChange={(ev) =>
                      setForm({ ...form, shift_start: ev.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Jam selesai
                  <input
                    type="time"
                    value={form.shift_end}
                    onChange={(ev) =>
                      setForm({ ...form, shift_end: ev.target.value })
                    }
                    className={inputClass}
                  />
                </label>
              </div>
              <p className="-mt-2 text-xs text-slate-500">
                Waktu dalam WIB. Shift lewat tengah malam didukung (mis.
                22:00–06:00).
              </p>
            </div>

            {formError && (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {formError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                }}
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Atur Event (Multi-select Assignment) */}
      {assignTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={closeAssignModal}
        >
          <form
            onSubmit={handleSaveAssignments}
            onClick={(ev) => ev.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#EEE7F4] bg-white shadow-xl"
          >
            <div className="border-b border-[#EEE7F4] px-6 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Atur Event Petugas
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Petugas:{" "}
                    <span className="font-semibold text-[#7C3AED]">
                      {assignTarget.name}
                    </span>
                    {assignTarget.gate ? ` · ${assignTarget.gate}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAssignModal}
                  disabled={assignSaving}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {/* Ringkasan event terpilih */}
              <div className="rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Event terpilih ({selectedEventIds.length})
                  </span>
                  {selectedEventIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedEventIds([])}
                      className="text-xs font-semibold text-[#E91E8C] hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
                {selectedEventIds.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedEventIds.map((id) => {
                      const evObj =
                        events.find((e) => e.id === id) ||
                        getAssignedEvents(assignTarget).find((e) => e.id === id);
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-white py-0.5 pl-2.5 pr-1.5 text-xs font-medium text-[#7C3AED]"
                        >
                          <span className="max-w-[200px] truncate">
                            {evObj?.title || `Event #${id}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleAssignEventId(id)}
                            className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-[#E91E8C]"
                            aria-label={`Hapus ${evObj?.title || id}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Belum ada event dipilih. Pilih satu atau lebih event di
                    bawah ini.
                  </p>
                )}
              </div>

              {/* Pencarian event */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder="Cari nama event atau kota..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
                />
              </div>

              {assignLoading ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Memuat daftar penugasan event...
                </div>
              ) : events.length === 0 ? (
                <div className="rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] p-5 text-center text-xs text-slate-500">
                  Belum ada event di sistem. Tambahkan event terlebih dahulu di
                  menu Kelola Event.
                </div>
              ) : filteredAssignEvents.length === 0 ? (
                <div className="rounded-xl border border-slate-100 p-5 text-center text-xs text-slate-500">
                  Tidak ada event yang cocok dengan pencarian &quot;
                  {assignSearch}&quot;.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredAssignEvents.map((ev) => {
                    const checked = selectedEventIds.includes(ev.id);
                    return (
                      <label
                        key={ev.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                          checked
                            ? "border-[#7C3AED] bg-[#F8F5FC]"
                            : "border-[#EEE7F4] bg-white hover:bg-purple-50/30"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                              checked
                                ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                                : "border-slate-300 bg-white text-transparent"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAssignEventId(ev.id)}
                            className="sr-only"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {ev.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {ev.city || "Kota belum diatur"}
                              {ev.status !== "published"
                                ? ` · ${ev.status}`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {assignError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {assignError}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#EEE7F4] bg-white px-6 py-4">
              <button
                type="button"
                onClick={closeAssignModal}
                disabled={assignSaving}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={assignSaving || assignLoading}
                className="rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                }}
              >
                {assignSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Akun Petugas?"
        description={
          deleteTarget
            ? `Hapus petugas "${deleteTarget.name}"? Akunnya tidak bisa login lagi dan tindakan ini tidak dapat dibatalkan.`
            : ""
        }
        confirmLabel="Ya, Hapus Petugas"
        tone="danger"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
