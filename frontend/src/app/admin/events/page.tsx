"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Plus, Ticket } from "lucide-react";

import {
  AdminBannerState,
  AdminConfirmModal,
  AdminStatePanel,
  AdminToastBanner,
} from "../components/AdminUi";
import { EVENT_STATUS_CONFIG, formatDateIndonesian } from "../utils";

type AdminEvent = {
  id: number;
  title: string;
  city: string;
  start_at: string;
  status: string;
  categories: { name: string } | null;
  ticket_types: { price: number; quota: number; sold: number }[];
};

const STATUS_OPTIONS = ["draft", "published", "cancelled", "finished"];
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const API = `${API_BASE}/api/admin/events`;

export default function AdminEventsPage() {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchEventsList = useCallback(async (): Promise<AdminEvent[]> => {
    const res = await fetch(API, {
      credentials: "include",
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Gagal memuat event");
    return Array.isArray(data) ? data : [];
  }, []);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchEventsList();
      setEvents(list);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat event");
    } finally {
      setLoading(false);
    }
  }, [fetchEventsList]);

  useEffect(() => {
    let active = true;
    fetchEventsList()
      .then((list) => {
        if (!active) return;
        setEvents(list);
        setError("");
      })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Gagal memuat event");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchEventsList]);

  const changeStatus = async (id: number, status: string) => {
    setUpdatingId(id);
    setBanner(null);
    try {
      const res = await fetch(`${API}/${id}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          message: data.message || "Gagal mengubah status event.",
        });
        return;
      }
      setBanner({
        type: "success",
        message: `Status event berhasil diperbarui ke "${EVENT_STATUS_CONFIG[status]?.label ?? status}".`,
      });
      await loadEvents();
    } catch (e) {
      setBanner({
        type: "error",
        message: e instanceof Error ? e.message : "Gagal mengubah status event.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await fetch(`${API}/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          message: data.message || "Gagal menghapus event.",
        });
        return;
      }
      setBanner({
        type: "success",
        message: `Event "${deleteTarget.title}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await loadEvents();
    } catch (e) {
      setBanner({
        type: "error",
        message: e instanceof Error ? e.message : "Gagal menghapus event.",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Kelola Event
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau status publikasi, kuota tiket, dan kelola seluruh event CuanTix.
          </p>
        </div>

        <Link
          href="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95"
          style={{
            backgroundImage: "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Event
        </Link>
      </div>

      <AdminToastBanner banner={banner} onDismiss={() => setBanner(null)} />

      <div className="overflow-hidden rounded-2xl border border-purple-100/80 bg-white shadow-sm">
        {loading ? (
          <AdminStatePanel mode="loading" message="Memuat daftar event..." />
        ) : error ? (
          <AdminStatePanel
            mode="error"
            title="Gagal memuat event"
            message={error}
            onRetry={() => void loadEvents()}
          />
        ) : events.length === 0 ? (
          <AdminStatePanel
            mode="empty"
            title="Belum ada event"
            message="Buat event pertama untuk mulai menjual tiket di CuanTix."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm text-slate-700">
              <thead className="border-b border-purple-100 bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Kota</th>
                  <th className="px-5 py-3.5">Tanggal</th>
                  <th className="px-5 py-3.5">Kategori</th>
                  <th className="px-5 py-3.5">Terjual / Kuota</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((e) => {
                  const sold = e.ticket_types.reduce((s, t) => s + t.sold, 0);
                  const quota = e.ticket_types.reduce((s, t) => s + t.quota, 0);
                  const statusInfo =
                    EVENT_STATUS_CONFIG[e.status] ?? {
                      label: e.status,
                      badgeClass:
                        "bg-slate-50 text-slate-600 border-slate-200/80",
                      dotClass: "bg-slate-400",
                    };

                  return (
                    <tr
                      key={e.id}
                      className="transition-colors hover:bg-purple-50/30"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {e.title}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{e.city}</td>
                      <td className="px-5 py-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateIndonesian(e.start_at)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-full border border-purple-100 bg-[#F8F5FC] px-2.5 py-0.5 text-xs font-medium text-[#7C3AED]">
                          {e.categories?.name || "-"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Ticket className="h-3.5 w-3.5 text-slate-400" />
                          {sold} / {quota}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`}
                            />
                            {statusInfo.label}
                          </span>
                          <select
                            value={e.status}
                            disabled={updatingId === e.id}
                            aria-label={`Ubah status ${e.title}`}
                            onChange={(ev) =>
                              void changeStatus(e.id, ev.target.value)
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-[#7C3AED] disabled:opacity-50"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {EVENT_STATUS_CONFIG[s]?.label ?? s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/admin/events/${e.id}/edit`}
                            className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(e)}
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

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Event?"
        description={
          deleteTarget
            ? `Event "${deleteTarget.title}" akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.`
            : ""
        }
        confirmLabel="Ya, Hapus Event"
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
