"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CalendarRange,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Ticket,
} from "lucide-react";

import {
  AdminBannerState,
  AdminStatePanel,
  AdminToastBanner,
} from "../components/AdminUi";
import { formatCurrencyRupiah, formatDateIndonesian } from "../utils";
import {
  DailyReportPoint,
  DailyRevenueChart,
} from "./components/DailyRevenueChart";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

interface ReportSummary {
  total_revenue: number;
  paid_transactions: number;
  tickets_sold: number;
}

interface EventReportRow {
  event_id: number | null;
  event_title: string;
  transactions: number;
  tickets_sold: number;
  total_revenue: number;
}

interface ReportPeriod {
  start_date: string | null;
  end_date: string | null;
}

interface ReportsResponse {
  summary: ReportSummary;
  daily_report: DailyReportPoint[];
  event_report: EventReportRow[];
  period: ReportPeriod;
}

const DEFAULT_SUMMARY: ReportSummary = {
  total_revenue: 0,
  paid_transactions: 0,
  tickets_sold: 0,
};

function formatPeriodLabel(period: ReportPeriod): string {
  if (!period.start_date && !period.end_date) {
    return "Semua Periode";
  }
  const startLabel = period.start_date
    ? formatDateIndonesian(`${period.start_date}T00:00:00+07:00`)
    : "Awal";
  const endLabel = period.end_date
    ? formatDateIndonesian(`${period.end_date}T00:00:00+07:00`)
    : "Sekarang";
  return `${startLabel} – ${endLabel}`;
}

export default function AdminLaporanPage() {
  // Input tanggal pada form filter
  const [startDateInput, setStartDateInput] = useState("");
  const [endDateInput, setEndDateInput] = useState("");

  // Periode yang benar-benar diterapkan untuk query backend
  const [appliedPeriod, setAppliedPeriod] = useState<ReportPeriod>({
    start_date: null,
    end_date: null,
  });

  // Data laporan
  const [summary, setSummary] = useState<ReportSummary>(DEFAULT_SUMMARY);
  const [dailyReport, setDailyReport] = useState<DailyReportPoint[]>([]);
  const [eventReport, setEventReport] = useState<EventReportRow[]>([]);
  const [responsePeriod, setResponsePeriod] = useState<ReportPeriod>({
    start_date: null,
    end_date: null,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  const fetchReportsFromApi = useCallback(
    async (period: ReportPeriod): Promise<ReportsResponse> => {
      const params = new URLSearchParams();
      if (period.start_date) params.set("start_date", period.start_date);
      if (period.end_date) params.set("end_date", period.end_date);

      const query = params.toString();
      const url = `${API_BASE}/api/admin/reports${query ? `?${query}` : ""}`;

      const res = await fetch(url, {
        credentials: "include",
      });

      const rawText = await res.text();
      let parsed: Partial<ReportsResponse> & { message?: string } = {};
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          throw new Error(
            res.ok
              ? "Respons server laporan tidak valid."
              : `Gagal memuat laporan (HTTP ${res.status}).`
          );
        }
      }

      if (!res.ok) {
        throw new Error(parsed.message || "Gagal mengambil data laporan.");
      }

      return {
        summary: parsed.summary ?? DEFAULT_SUMMARY,
        daily_report: Array.isArray(parsed.daily_report)
          ? parsed.daily_report
          : [],
        event_report: Array.isArray(parsed.event_report)
          ? parsed.event_report
          : [],
        period: parsed.period ?? period,
      };
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetchReportsFromApi(appliedPeriod)
      .then((result) => {
        if (!active) return;
        setSummary(result.summary);
        setDailyReport(result.daily_report);
        setEventReport(result.event_report);
        setResponsePeriod(result.period);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memuat laporan."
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
  }, [appliedPeriod, fetchReportsFromApi]);

  const handleApplyFilter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBanner(null);

    if (startDateInput && endDateInput && startDateInput > endDateInput) {
      setBanner({
        type: "error",
        message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.",
      });
      return;
    }

    setLoading(true);
    setAppliedPeriod({
      start_date: startDateInput || null,
      end_date: endDateInput || null,
    });
  };

  const handleReset = () => {
    setBanner(null);
    setStartDateInput("");
    setEndDateInput("");

    if (appliedPeriod.start_date || appliedPeriod.end_date) {
      setLoading(true);
      setAppliedPeriod({ start_date: null, end_date: null });
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setBanner(null);
    try {
      const result = await fetchReportsFromApi(appliedPeriod);
      setSummary(result.summary);
      setDailyReport(result.daily_report);
      setEventReport(result.event_report);
      setResponsePeriod(result.period);
      setError("");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menyegarkan data laporan.";
      setError(msg);
      setBanner({ type: "error", message: msg });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const hasFilter =
    Boolean(startDateInput) ||
    Boolean(endDateInput) ||
    Boolean(appliedPeriod.start_date) ||
    Boolean(appliedPeriod.end_date);

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Laporan Penjualan
            </h1>
            <span className="inline-flex items-center rounded-full border border-[#EEE7F4] bg-white px-3 py-0.5 text-xs font-semibold text-[#7C3AED] shadow-2xs">
              {formatPeriodLabel(responsePeriod)}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Rekapitulasi pendapatan dan tiket terjual dari transaksi berstatus paid.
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

      {/* Filter Periode */}
      <form
        onSubmit={handleApplyFilter}
        className="rounded-2xl border border-[#EEE7F4] bg-white p-4 sm:p-5 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="report-start-date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600"
            >
              <CalendarRange className="h-3.5 w-3.5 text-[#7C3AED]" />
              <span>Tanggal Mulai</span>
            </label>
            <input
              id="report-start-date"
              type="date"
              value={startDateInput}
              onChange={(e) => setStartDateInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            />
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="report-end-date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600"
            >
              <CalendarRange className="h-3.5 w-3.5 text-[#E91E8C]" />
              <span>Tanggal Akhir</span>
            </label>
            <input
              id="report-end-date"
              type="date"
              value={endDateInput}
              onChange={(e) => setEndDateInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4 lg:justify-end">
            <button
              type="submit"
              disabled={loading || refreshing}
              className="inline-flex flex-1 items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95 disabled:opacity-50 sm:flex-none cursor-pointer"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
              }}
            >
              Terapkan
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={!hasFilter || loading || refreshing}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] px-4 py-2.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100/70 disabled:opacity-45 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </form>

      {/* Kartu Ringkasan (3 Kartu) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#EEE7F4] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Pendapatan
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
              <Banknote className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {formatCurrencyRupiah(summary.total_revenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Akumulasi pembayaran lunas (status paid)
          </p>
        </div>

        <div className="rounded-2xl border border-[#EEE7F4] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Transaksi Berhasil
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600 sm:text-3xl">
            {summary.paid_transactions}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tidak termasuk pending, cancelled, atau expired
          </p>
        </div>

        <div className="rounded-2xl border border-[#EEE7F4] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tiket Terjual
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 text-[#E91E8C]">
              <Ticket className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {summary.tickets_sold}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total kuantitas tiket dari transaksi berhasil
          </p>
        </div>
      </div>

      {/* Konten Utama: Loading / Error / Empty / Grafik + Tabel */}
      {loading ? (
        <div className="rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
          <AdminStatePanel mode="loading" message="Memuat data laporan..." />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
          <AdminStatePanel
            mode="error"
            title="Gagal memuat laporan"
            message={error}
            onRetry={() => void handleRefresh()}
          />
        </div>
      ) : summary.paid_transactions === 0 ? (
        <div className="rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
          <AdminStatePanel
            mode="empty"
            title="Belum ada transaksi berhasil"
            message={
              appliedPeriod.start_date || appliedPeriod.end_date
                ? "Tidak ditemukan transaksi berstatus paid pada rentang tanggal yang dipilih."
                : "Belum ada transaksi berstatus paid yang tercatat untuk dilaporkan."
            }
          />
        </div>
      ) : (
        <>
          <DailyRevenueChart data={dailyReport} />

          {/* Tabel Laporan Per Event */}
          <section className="overflow-hidden rounded-2xl border border-[#EEE7F4] bg-white shadow-sm">
            <div className="border-b border-[#EEE7F4] px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Laporan Penjualan per Event
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Diurutkan berdasarkan total pendapatan terbesar pada periode aktif.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm text-slate-700">
                <thead className="border-b border-[#EEE7F4] bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Nama Event</th>
                    <th className="px-5 py-3.5 text-center">
                      Jumlah Transaksi
                    </th>
                    <th className="px-5 py-3.5 text-center">Tiket Terjual</th>
                    <th className="px-5 py-3.5 text-right">
                      Total Pendapatan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {eventReport.map((row, idx) => (
                    <tr
                      key={row.event_id ?? `unknown-${idx}`}
                      className="transition-colors hover:bg-purple-50/30"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {row.event_title}
                      </td>
                      <td className="px-5 py-4 text-center font-medium text-slate-700">
                        {row.transactions}
                      </td>
                      <td className="px-5 py-4 text-center font-medium text-slate-700">
                        {row.tickets_sold}
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-[#7C3AED]">
                        {formatCurrencyRupiah(row.total_revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
