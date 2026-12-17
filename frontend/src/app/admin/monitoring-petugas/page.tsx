"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  Users,
} from "lucide-react";

import {
  AdminBannerState,
  AdminStatePanel,
  AdminToastBanner,
} from "../components/AdminUi";
import { formatDateTimeIndonesian } from "../utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

interface MonitoringSummary {
  total_scans: number;
  valid_scans: number;
  checked_in_scans: number;
  invalid_scans: number;
  used_scans: number;
  invalid_exact_scans: number;
  other_rejected_scans: number;
  active_officers: number;
}

interface OfficerRecap {
  petugas_id: number;
  name: string;
  email: string | null;
  gate: string | null;
  assigned_event_id: number | null;
  assigned_event_title: string | null;
  assigned_events?: { id: number; title: string }[];
  shift_name: string | null;
  shift_start: string | null;
  shift_end: string | null;
  total_scans: number;
  valid_scans: number;
  checked_in_scans: number;
  used_scans: number;
  invalid_scans: number;
  last_scanned_at: string | null;
}

interface ScanActivityLog {
  id: number;
  ticket_id: number | null;
  ticket_code: string;
  holder_name: string | null;
  ticket_type: string | null;
  gate: string | null;
  section: string | null;
  seat: string | null;
  event_id: number | null;
  event_title: string | null;
  petugas_id: number | null;
  petugas_name: string | null;
  petugas_email: string | null;
  status: string | null;
  checked_in: boolean;
  scanned_at: string;
}

interface FilterOptions {
  officers: { id: number; name: string; gate: string | null }[];
  events: { id: number; title: string }[];
}

interface MonitoringResponse {
  summary: MonitoringSummary;
  officer_summary: OfficerRecap[];
  logs: ScanActivityLog[];
  filters: FilterOptions;
}

const DEFAULT_SUMMARY: MonitoringSummary = {
  total_scans: 0,
  valid_scans: 0,
  checked_in_scans: 0,
  invalid_scans: 0,
  used_scans: 0,
  invalid_exact_scans: 0,
  other_rejected_scans: 0,
  active_officers: 0,
};

function getScanResultBadge(status: string | null, checkedIn: boolean) {
  if (status === "valid" && checkedIn) {
    return {
      label: "Valid · Check-in",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      dotClass: "bg-emerald-500",
    };
  }
  if (status === "valid") {
    return {
      label: "Valid",
      badgeClass: "bg-teal-50 text-teal-700 border-teal-200/80",
      dotClass: "bg-teal-500",
    };
  }
  if (status === "used") {
    return {
      label: "Sudah Digunakan",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
      dotClass: "bg-amber-500",
    };
  }
  if (status === "wrong_gate") {
    return {
      label: "Salah Gate",
      badgeClass: "bg-orange-50 text-orange-700 border-orange-200/80",
      dotClass: "bg-orange-500",
    };
  }
  if (status === "cancelled") {
    return {
      label: "Dibatalkan",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
      dotClass: "bg-rose-500",
    };
  }
  if (status === "expired") {
    return {
      label: "Kedaluwarsa",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
      dotClass: "bg-slate-400",
    };
  }
  if (status === "invalid") {
    return {
      label: "Tidak Valid",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
      dotClass: "bg-rose-500",
    };
  }
  return {
    label: status || "Tidak Tersedia",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
    dotClass: "bg-slate-400",
  };
}

export default function AdminMonitoringPetugasPage() {
  // Filter state
  const [petugasFilter, setPetugasFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Data state
  const [summary, setSummary] = useState<MonitoringSummary>(DEFAULT_SUMMARY);
  const [officerSummary, setOfficerSummary] = useState<OfficerRecap[]>([]);
  const [logs, setLogs] = useState<ScanActivityLog[]>([]);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    officers: [],
    events: [],
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  const fetchMonitoringFromApi =
    useCallback(async (): Promise<MonitoringResponse> => {
      const params = new URLSearchParams();
      if (petugasFilter && petugasFilter !== "all") {
        params.set("petugas_id", petugasFilter);
      }
      if (eventFilter && eventFilter !== "all") {
        params.set("event_id", eventFilter);
      }
      if (statusFilter && statusFilter !== "all") {
        params.set("status", statusFilter);
      }
      if (startDate) params.set("start_date", startDate);
      if (endDate) params.set("end_date", endDate);

      const query = params.toString();
      const url = `${API_BASE}/api/admin/monitoring-petugas${
        query ? `?${query}` : ""
      }`;

      const res = await fetch(url, {
        credentials: "include",
      });

      const rawText = await res.text();
      let parsed: Partial<MonitoringResponse> & { message?: string } = {};
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          throw new Error(
            res.ok
              ? "Respons server monitoring tidak valid."
              : `Gagal memuat monitoring petugas (HTTP ${res.status}).`
          );
        }
      }

      if (!res.ok) {
        throw new Error(
          parsed.message || "Gagal mengambil data monitoring petugas."
        );
      }

      return {
        summary: parsed.summary ?? DEFAULT_SUMMARY,
        officer_summary: Array.isArray(parsed.officer_summary)
          ? parsed.officer_summary
          : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        filters: parsed.filters ?? { officers: [], events: [] },
      };
    }, [petugasFilter, eventFilter, statusFilter, startDate, endDate]);

  useEffect(() => {
    if (startDate && endDate && startDate > endDate) {
      return;
    }

    let active = true;
    fetchMonitoringFromApi()
      .then((result) => {
        if (!active) return;
        setSummary(result.summary);
        setOfficerSummary(result.officer_summary);
        setLogs(result.logs);
        setFilterOptions(result.filters);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memuat monitoring petugas."
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchMonitoringFromApi, startDate, endDate]);

  const handleRefresh = async () => {
    setBanner(null);
    if (startDate && endDate && startDate > endDate) {
      setBanner({
        type: "error",
        message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.",
      });
      return;
    }

    setRefreshing(true);
    try {
      const result = await fetchMonitoringFromApi();
      setSummary(result.summary);
      setOfficerSummary(result.officer_summary);
      setLogs(result.logs);
      setFilterOptions(result.filters);
      setError("");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menyegarkan data monitoring petugas.";
      setError(msg);
      setBanner({ type: "error", message: msg });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleDateChange = (kind: "start" | "end", value: string) => {
    const nextStart = kind === "start" ? value : startDate;
    const nextEnd = kind === "end" ? value : endDate;

    if (kind === "start") setStartDate(value);
    else setEndDate(value);

    if (nextStart && nextEnd && nextStart > nextEnd) {
      setBanner({
        type: "error",
        message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.",
      });
    } else {
      setBanner(null);
    }
  };

  const handleResetFilters = () => {
    setBanner(null);
    setPetugasFilter("all");
    setEventFilter("all");
    setStatusFilter("all");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilter =
    petugasFilter !== "all" ||
    eventFilter !== "all" ||
    statusFilter !== "all" ||
    Boolean(startDate) ||
    Boolean(endDate);

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Monitoring Petugas
            </h1>
            <span className="inline-flex items-center rounded-full border border-[#EEE7F4] bg-white px-3 py-0.5 text-xs font-bold text-[#7C3AED] shadow-2xs">
              {summary.total_scans} aktivitas scan
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Pantau aktivitas scan tiket seluruh petugas secara langsung berdasarkan riwayat check-in di Supabase.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing || loading}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#7C3AED] shadow-xs transition hover:bg-[#F8F5FC] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>{refreshing ? "Menyegarkan..." : "Refresh"}</span>
        </button>
      </div>

      <AdminToastBanner banner={banner} onDismiss={() => setBanner(null)} />

      {/* Statistik Monitoring (4 Kartu) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#EEE7F4] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Scan Tiket
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
              <ScanLine className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {summary.total_scans}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Seluruh log scan sesuai filter
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Scan Valid
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">
            {summary.valid_scans}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.checked_in_scans} di antaranya sudah check-in
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Scan Tidak Valid
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-600">
            {summary.invalid_scans}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.used_scans} sudah dipakai · {summary.invalid_exact_scans}{" "}
            tidak valid
            {summary.other_rejected_scans > 0
              ? ` · ${summary.other_rejected_scans} lainnya`
              : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EEE7F4] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Petugas Aktif Scan
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 text-[#E91E8C]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {summary.active_officers}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Petugas memiliki aktivitas scan
          </p>
        </div>
      </div>

      {/* Filter Monitoring */}
      <section className="rounded-2xl border border-[#EEE7F4] bg-white p-4 sm:p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-12">
          <div className="xl:col-span-3">
            <label
              htmlFor="mon-petugas"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Nama Petugas
            </label>
            <select
              id="mon-petugas"
              value={petugasFilter}
              onChange={(e) => setPetugasFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            >
              <option value="all">Semua Petugas</option>
              {filterOptions.officers.map((o) => (
                <option key={o.id} value={String(o.id)}>
                  {o.name}
                  {o.gate ? ` (${o.gate})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3">
            <label
              htmlFor="mon-event"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Event
            </label>
            <select
              id="mon-event"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            >
              <option value="all">Semua Event</option>
              {filterOptions.events.map((ev) => (
                <option key={ev.id} value={String(ev.id)}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="mon-status"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Hasil Scan
            </label>
            <select
              id="mon-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            >
              <option value="all">Semua Hasil</option>
              <option value="valid">Valid</option>
              <option value="used">Sudah Digunakan</option>
              <option value="invalid">Tidak Valid</option>
              <option value="wrong_gate">Salah Gate</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="expired">Kedaluwarsa</option>
              <option value="non_valid">Semua Non-Valid</option>
            </select>
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="mon-start-date"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Tanggal Mulai
            </label>
            <input
              id="mon-start-date"
              type="date"
              value={startDate}
              onChange={(e) => handleDateChange("start", e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            />
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="mon-end-date"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Tanggal Akhir
            </label>
            <input
              id="mon-end-date"
              type="date"
              value={endDate}
              onChange={(e) => handleDateChange("end", e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            />
          </div>
        </div>

        {hasActiveFilter && (
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] px-3.5 py-1.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100/70 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        )}
      </section>

      {loading ? (
        <div className="rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
          <AdminStatePanel
            mode="loading"
            message="Memuat aktivitas monitoring petugas..."
          />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
          <AdminStatePanel
            mode="error"
            title="Gagal memuat monitoring petugas"
            message={error}
            onRetry={() => void handleRefresh()}
          />
        </div>
      ) : (
        <>
          {/* Rekap Per Petugas */}
          <section className="overflow-hidden rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-[#EEE7F4] px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Rekap Pemeriksaan per Petugas
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Jumlah pemeriksaan masing-masing petugas berdasarkan riwayat scan asli.
                </p>
              </div>
              <Activity className="h-5 w-5 shrink-0 text-[#7C3AED]" />
            </div>

            {officerSummary.length === 0 ? (
              <AdminStatePanel
                mode="empty"
                title="Belum ada data petugas"
                message="Belum ada akun petugas atau aktivitas scan pada filter yang dipilih."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm text-slate-700">
                  <thead className="border-b border-[#EEE7F4] bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Petugas</th>
                      <th className="px-5 py-3.5">Penugasan Saat Ini</th>
                      <th className="px-5 py-3.5 text-center">Total Scan</th>
                      <th className="px-5 py-3.5 text-center">Valid</th>
                      <th className="px-5 py-3.5 text-center">Tidak Valid</th>
                      <th className="px-5 py-3.5">Scan Terakhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {officerSummary.map((officer) => (
                      <tr
                        key={officer.petugas_id}
                        className="transition-colors hover:bg-purple-50/30"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {officer.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {officer.email || "-"}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          {officer.assigned_events &&
                          officer.assigned_events.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {officer.assigned_events.map((ev) => (
                                <span
                                  key={ev.id}
                                  className="inline-flex rounded-full border border-[#EEE7F4] bg-[#F8F5FC] px-2.5 py-0.5 text-xs font-medium text-[#7C3AED]"
                                >
                                  {ev.title}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="font-medium text-slate-800">
                              {officer.assigned_event_title || "Belum ada event"}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-500">
                            {officer.gate || "Gate belum diatur"}
                            {officer.shift_start && officer.shift_end
                              ? ` · ${
                                  officer.shift_name || "Shift"
                                } (${officer.shift_start}–${
                                  officer.shift_end
                                } WIB)`
                              : ""}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-center font-extrabold text-slate-900">
                          {officer.total_scans}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="inline-flex rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            {officer.valid_scans}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="inline-flex rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            {officer.invalid_scans}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {officer.last_scanned_at
                            ? formatDateTimeIndonesian(officer.last_scanned_at)
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Riwayat Aktivitas Scan */}
          <section className="overflow-hidden rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
            <div className="border-b border-[#EEE7F4] px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Riwayat Aktivitas Scan ({logs.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Log scan tiket terbaru dari seluruh petugas di aplikasi scanner.
              </p>
            </div>

            {logs.length === 0 ? (
              <AdminStatePanel
                mode="empty"
                title="Belum ada riwayat scan"
                message={
                  hasActiveFilter
                    ? "Tidak ada aktivitas scan yang cocok dengan filter yang dipilih."
                    : "Belum ada aktivitas pemindaian tiket yang tersimpan di database."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm text-slate-700">
                  <thead className="border-b border-[#EEE7F4] bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Nama Petugas</th>
                      <th className="px-5 py-3.5">Nama Event</th>
                      <th className="px-5 py-3.5">Kode & Identitas Tiket</th>
                      <th className="px-5 py-3.5">Waktu Scan</th>
                      <th className="px-5 py-3.5">Hasil Scan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((log) => {
                      const badge = getScanResultBadge(
                        log.status,
                        log.checked_in
                      );
                      const seatInfo = [log.section, log.seat]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <tr
                          key={log.id}
                          className="transition-colors hover:bg-purple-50/30"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {log.petugas_name ||
                                (log.petugas_id
                                  ? `Petugas #${log.petugas_id}`
                                  : "-")}
                            </p>
                            {log.gate && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {log.gate}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <p className="max-w-[240px] truncate font-medium text-slate-800">
                              {log.event_title || "-"}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-mono text-xs font-bold text-slate-900">
                              {log.ticket_code}
                            </p>
                            {(log.holder_name ||
                              log.ticket_type ||
                              seatInfo) && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {[log.holder_name, log.ticket_type, seatInfo]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4 text-xs text-slate-600">
                            {formatDateTimeIndonesian(log.scanned_at)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`}
                              />
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

