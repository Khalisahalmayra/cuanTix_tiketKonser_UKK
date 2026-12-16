"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Eye, FileText } from "lucide-react";

import { AdminStatePanel } from "../components/AdminUi";
import { SUBMISSION_STATUS_CONFIG, formatDateIndonesian } from "../utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const API_URL = `${API_BASE}/api/event-submissions`;

type Submission = {
  id: number;
  title: string;
  city: string | null;
  venue: string | null;
  start_at: string;
  status: string;
  created_at: string;
  users: {
    name: string;
    email: string;
  } | null;
  event_submission_ticket_types: {
    id: number;
    name: string;
    price: number;
    quota: number;
  }[];
};

export default function PengajuanEventPage() {
  const [data, setData] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const requestSubmissions = useCallback(async (): Promise<Submission[]> => {
    const res = await fetch(API_URL, {
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Gagal mengambil data pengajuan");
    }

    const result = await res.json();
    return Array.isArray(result) ? result : [];
  }, []);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await requestSubmissions();
      setData(result);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, [requestSubmissions]);

  useEffect(() => {
    let active = true;
    requestSubmissions()
      .then((result) => {
        if (!active) return;
        setData(result);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Terjadi kesalahan");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestSubmissions]);

  const pendingCount = data.filter(
    (item) => item.status === "pending_review"
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/dashboard"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#7C3AED] hover:text-[#6D28D9]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>

        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Pengajuan Event
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola dan review pengajuan event dari penyelenggara eksternal.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-purple-100/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Pengajuan</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {data.length}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Menunggu Review</p>
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-amber-600">
            {pendingCount}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-purple-100/80 bg-white shadow-sm">
        {loading ? (
          <AdminStatePanel mode="loading" message="Memuat data pengajuan..." />
        ) : error ? (
          <AdminStatePanel
            mode="error"
            title="Gagal memuat pengajuan"
            message={error}
            onRetry={() => void fetchSubmissions()}
          />
        ) : data.length === 0 ? (
          <AdminStatePanel
            mode="empty"
            title="Belum ada pengajuan event"
            message="Pengajuan event dari penyelenggara akan muncul di sini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm text-slate-700">
              <thead className="border-b border-purple-100 bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Pengaju</th>
                  <th className="px-5 py-3.5">Tanggal Event</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Detail</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {data.map((item) => {
                  const statusCfg =
                    SUBMISSION_STATUS_CONFIG[item.status] ?? {
                      label: item.status,
                      badgeClass:
                        "bg-slate-50 text-slate-600 border-slate-200/80",
                      dotClass: "bg-slate-400",
                    };

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-purple-50/30"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.city || "-"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">
                          {item.users?.name || "Tidak diketahui"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.users?.email || "-"}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateIndonesian(item.start_at)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusCfg.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusCfg.dotClass}`}
                          />
                          {statusCfg.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/admin/pengajuan-event/${item.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3.5 py-1.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
