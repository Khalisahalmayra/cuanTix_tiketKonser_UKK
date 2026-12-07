"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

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

  // null = modal tertutup, "new" = tambah, objek = edit
  const [editing, setEditing] = useState<Petugas | "new" | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const isNew = editing === "new";

  const load = useCallback(async () => {
    try {
      const [pRes, eRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/petugas`, { credentials: "include" }),
        fetch(`${API_URL}/api/admin/events`, { credentials: "include" }),
      ]);
      const pData = await pRes.json();
      if (!pRes.ok) throw new Error(pData.message || "Gagal memuat petugas");
      setPetugas(pData);

      const eData = await eRes.json();
      if (eRes.ok && Array.isArray(eData)) setEvents(eData);

      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat petugas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
      await load();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan data petugas"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Petugas) => {
    if (
      !confirm(
        `Hapus petugas "${p.name}"? Akunnya tidak bisa login lagi dan tindakan ini tidak bisa dibatalkan.`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/admin/petugas/${p.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.message || "Gagal menghapus petugas");
        return;
      }
      load();
    } catch {
      alert("Gagal menghapus petugas");
    }
  };

  const inputClass =
    "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#7C3AED]";

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900">
            Kelola Petugas
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Atur akun, gate, event yang dijaga, dan jam shift petugas scan.
            Petugas hanya bisa login dan scan pada jam shift (WIB).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="shrink-0 rounded-[10px] px-4 py-2 text-sm font-bold text-white"
          style={{
            backgroundImage: "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
          }}
        >
          + Tambah Petugas
        </button>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl bg-white shadow-sm">
        {loading ? (
          <p className="p-5 text-sm text-gray-500">Memuat...</p>
        ) : error ? (
          <p className="p-5 text-sm text-red-500">{error}</p>
        ) : petugas.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">Belum ada akun petugas.</p>
        ) : (
          <table className="w-full text-left text-sm text-gray-700">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Petugas</th>
                <th className="px-4 py-3">Gate</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Shift</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {petugas.map((p) => (
                <tr key={p.id} className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-900">{p.name}</p>
                    <p className="text-xs text-gray-500">{p.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {p.gate || (
                      <span className="text-amber-600">Belum diatur</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {p.event_title || (
                      <span className="text-amber-600">Belum diatur</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {p.shift_start && p.shift_end ? (
                      <>
                        <span className="font-semibold">
                          {p.shift_name || "Shift"}
                        </span>
                        <span className="block text-xs text-gray-500">
                          {p.shift_start}–{p.shift_end} WIB
                        </span>
                      </>
                    ) : (
                      <span className="text-amber-600">Belum diatur</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded-lg bg-purple-50 px-3 py-1 text-xs font-semibold text-[#7C3AED] hover:bg-purple-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(ev) => ev.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-extrabold text-gray-900">
              {isNew ? "Tambah Petugas" : "Edit Petugas"}
            </h3>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-semibold text-gray-700">
                Nama
                <input
                  value={form.name}
                  onChange={(ev) => setForm({ ...form, name: ev.target.value })}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm font-semibold text-gray-700">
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

              <label className="block text-sm font-semibold text-gray-700">
                No. telepon (opsional)
                <input
                  value={form.phone}
                  onChange={(ev) =>
                    setForm({ ...form, phone: ev.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="block text-sm font-semibold text-gray-700">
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

              <hr className="border-gray-100" />

              <label className="block text-sm font-semibold text-gray-700">
                Gate
                <input
                  value={form.gate}
                  onChange={(ev) => setForm({ ...form, gate: ev.target.value })}
                  placeholder="Mis. Gate 1"
                  maxLength={100}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm font-semibold text-gray-700">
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

              <label className="block text-sm font-semibold text-gray-700">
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
                <label className="block text-sm font-semibold text-gray-700">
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
                <label className="block text-sm font-semibold text-gray-700">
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
              <p className="-mt-2 text-xs text-gray-500">
                Waktu dalam WIB. Shift lewat tengah malam didukung (mis.
                22:00–06:00).
              </p>
            </div>

            {formError && (
              <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                {formError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-[10px] border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-[10px] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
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
    </div>
  );
}