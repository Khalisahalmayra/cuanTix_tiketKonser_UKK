"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";

import {
  AdminBannerState,
  AdminConfirmModal,
  AdminStatePanel,
  AdminToastBanner,
} from "../components/AdminUi";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

type Petugas = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  gate: string | null;
  event_id: number | null;
  event_title: string | null;
  shift_name: string | null;
  shift_start: string | null;
  shift_end: string | null;
};

type EventOption = {
  id: number;
  title: string;
  status: string;
};

type FormState = {
  name: string;
  email: string;
  phone: string;
  password: string;
  gate: string;
  event_id: string;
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
  event_id: "",
  shift_name: "Shift 1",
  shift_start: "08:00",
  shift_end: "16:00",
};

export default function AdminPetugasPage() {
  const [petugas, setPetugas] = useState<Petugas[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  // null = modal tertutup, "new" = tambah, objek = edit
  const [editing, setEditing] = useState<Petugas | "new" | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // konfirmasi hapus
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
      event_id: p.event_id ? String(p.event_id) : "",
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
      event_id: form.event_id ? Number(form.event_id) : null,
      shift_name: form.shift_name.trim(),
      shift_start: form.shift_start,
      shift_end: form.shift_end,
    };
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
            Atur akun, gate, event yang dijaga, dan jam shift petugas scan.
            Petugas hanya bisa login dan scan pada jam shift (WIB).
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

      <div className="overflow-hidden rounded-2xl border border-purple-100/80 bg-white shadow-sm">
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
            message="Tambahkan petugas scan untuk mulai menugaskan gate dan shift event."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm text-slate-700">
              <thead className="border-b border-purple-100 bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Petugas</th>
                  <th className="px-5 py-3.5">Gate</th>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Shift</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {petugas.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-purple-50/30"
                  >
                    <td className="px-5 py-4">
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
                    <td className="px-5 py-4">
                      {p.gate ? (
                        <span className="inline-flex rounded-full border border-purple-100 bg-[#F8F5FC] px-2.5 py-0.5 text-xs font-medium text-[#7C3AED]">
                          {p.gate}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-600">
                          Belum diatur
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {p.event_title || (
                        <span className="text-xs font-medium text-amber-600">
                          Belum diatur
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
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
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(ev) => ev.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-purple-100 bg-white p-6 shadow-xl"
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

              <label className="block text-sm font-semibold text-slate-700">
                Event yang dijaga
                <select
                  value={form.event_id}
                  onChange={(ev) =>
                    setForm({ ...form, event_id: ev.target.value })
                  }
                  className={inputClass}
                >
                  <option value="">— Belum ada event —</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                      {ev.status !== "published" ? ` (${ev.status})` : ""}
                    </option>
                  ))}
                </select>
              </label>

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
