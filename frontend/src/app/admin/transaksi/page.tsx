"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";

import {
  AdminBannerState,
  AdminStatePanel,
  AdminToastBanner,
} from "../components/AdminUi";
import {
  ORDER_STATUS_CONFIG,
  formatCurrencyRupiah,
  formatDateTimeIndonesian,
  formatPaymentType,
} from "../utils";
import {
  AdminOrderDetail,
  TransactionDetailModal,
} from "./components/TransactionDetailModal";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

interface AdminOrderRow {
  id: number;
  order_code: string;
  user_id: number | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  event_id: number | null;
  event_title: string | null;
  total_amount: number;
  status: string;
  payment_type: string | null;
  created_at: string;
  expires_at: string | null;
  paid_at: string | null;
  ticket_count: number;
}

interface OrdersPagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

interface OrdersSummary {
  total: number;
  paid: number;
  pending: number;
  cancelled: number;
  expired: number;
  cancelled_expired: number;
}

interface OrdersResponse {
  orders: AdminOrderRow[];
  pagination: OrdersPagination;
  summary: OrdersSummary;
}

interface EventFilterOption {
  id: number;
  title: string;
}

const DEFAULT_SUMMARY: OrdersSummary = {
  total: 0,
  paid: 0,
  pending: 0,
  cancelled: 0,
  expired: 0,
  cancelled_expired: 0,
};

export default function AdminTransaksiPage() {
  // Filter state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Data state
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [pagination, setPagination] = useState<OrdersPagination>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [summary, setSummary] = useState<OrdersSummary>(DEFAULT_SUMMARY);
  const [eventsList, setEventsList] = useState<EventFilterOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  // Detail modal state
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<AdminOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Muat opsi filter event dari backend
  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/admin/events`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        setEventsList(
          data.map((ev: { id: number; title: string }) => ({
            id: ev.id,
            title: ev.title,
          }))
        );
      })
      .catch(() => {
        // Opsi event bersifat pendukung filter
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchOrdersFromApi = useCallback(async (): Promise<OrdersResponse> => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (statusFilter && statusFilter !== "all") params.set("status", statusFilter);
    if (eventFilter && eventFilter !== "all") params.set("event_id", eventFilter);
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);

    const res = await fetch(`${API_BASE}/api/admin/orders?${params.toString()}`, {
      credentials: "include",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Gagal mengambil daftar transaksi");
    }
    return {
      orders: Array.isArray(data.orders) ? data.orders : [],
      pagination: data.pagination ?? {
        page,
        limit,
        total: 0,
        total_pages: 1,
      },
      summary: data.summary ?? DEFAULT_SUMMARY,
    };
  }, [page, limit, debouncedSearch, statusFilter, eventFilter, startDate, endDate]);

  useEffect(() => {
    let active = true;
    fetchOrdersFromApi()
      .then((result) => {
        if (!active) return;
        setOrders(result.orders);
        setPagination(result.pagination);
        setSummary(result.summary);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memuat transaksi"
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
  }, [fetchOrdersFromApi]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setBanner(null);
    try {
      const result = await fetchOrdersFromApi();
      setOrders(result.orders);
      setPagination(result.pagination);
      setSummary(result.summary);
      setError("");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menyegarkan data transaksi.";
      setError(msg);
      setBanner({ type: "error", message: msg });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setEventFilter("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
    setBanner(null);
  };

  const loadOrderDetail = useCallback(async (orderCode: string) => {
    setSelectedCode(orderCode);
    setDetailData(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/admin/orders/${encodeURIComponent(orderCode)}`,
        { credentials: "include" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Gagal mengambil detail transaksi");
      }
      setDetailData(data as AdminOrderDetail);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Gagal memuat detail transaksi"
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const hasActiveFilter =
    Boolean(searchInput.trim()) ||
    statusFilter !== "all" ||
    eventFilter !== "all" ||
    Boolean(startDate) ||
    Boolean(endDate);

  const rangeStart =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const rangeEnd = Math.min(
    pagination.total,
    pagination.page * pagination.limit
  );

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Kelola Transaksi
            </h1>
            <span className="inline-flex items-center rounded-full border border-purple-200 bg-white px-3 py-0.5 text-xs font-bold text-[#7C3AED] shadow-2xs">
              {pagination.total} transaksi
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Pantau seluruh transaksi pembelian tiket lintas pengguna dan rincian pembayarannya.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleManualRefresh()}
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

      {/* Ringkasan Transaksi */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-purple-100/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Transaksi
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Sesuai filter query aktif
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Transaksi Berhasil
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">
            {summary.paid}
          </p>
          <p className="mt-1 text-xs text-slate-500">Status pembayaran paid</p>
        </div>

        <div className="rounded-2xl border border-amber-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Transaksi Pending
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-amber-600">
            {summary.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500">Menunggu pembayaran</p>
        </div>

        <div className="rounded-2xl border border-rose-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Dibatalkan / Kedaluwarsa
            </p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-600">
            {summary.cancelled_expired}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.cancelled} dibatalkan · {summary.expired} kedaluwarsa
          </p>
        </div>
      </div>

      {/* Pencarian & Filter */}
      <section className="rounded-2xl border border-purple-100/80 bg-white p-4 sm:p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="xl:col-span-4">
            <label
              htmlFor="trx-search"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Cari Transaksi
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="trx-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Kode transaksi, nama, atau email..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
              />
            </div>
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="trx-status"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Status
            </label>
            <select
              id="trx-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            >
              <option value="all">Semua Status</option>
              <option value="paid">Paid (Berhasil)</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
            </select>
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="trx-event"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Event
            </label>
            <select
              id="trx-event"
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            >
              <option value="all">Semua Event</option>
              {eventsList.map((ev) => (
                <option key={ev.id} value={String(ev.id)}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="trx-start-date"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Tanggal Mulai
            </label>
            <input
              id="trx-start-date"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            />
          </div>

          <div className="xl:col-span-2">
            <label
              htmlFor="trx-end-date"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Tanggal Akhir
            </label>
            <input
              id="trx-end-date"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
            />
          </div>
        </div>

        {hasActiveFilter && (
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-[#F8F5FC] px-3.5 py-1.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100/70 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        )}
      </section>

      {/* Tabel Transaksi */}
      <div className="overflow-hidden rounded-2xl border border-purple-100/80 bg-white shadow-sm">
        {loading ? (
          <AdminStatePanel mode="loading" message="Memuat data transaksi..." />
        ) : error ? (
          <AdminStatePanel
            mode="error"
            title="Gagal memuat transaksi"
            message={error}
            onRetry={() => void handleManualRefresh()}
          />
        ) : orders.length === 0 ? (
          <AdminStatePanel
            mode="empty"
            title="Tidak ada transaksi ditemukan"
            message={
              hasActiveFilter
                ? "Tidak ada transaksi yang cocok dengan filter atau kata kunci pencarian."
                : "Belum ada transaksi pembelian tiket yang tercatat."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm text-slate-700">
                <thead className="border-b border-purple-100 bg-[#F8F5FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Kode Transaksi</th>
                    <th className="px-5 py-3.5">Pembeli</th>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5 text-center">Tiket</th>
                    <th className="px-5 py-3.5">Total</th>
                    <th className="px-5 py-3.5">Metode</th>
                    <th className="px-5 py-3.5">Tanggal Transaksi</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => {
                    const statusCfg = ORDER_STATUS_CONFIG[order.status] ?? {
                      label: order.status,
                      badgeClass:
                        "bg-slate-100 text-slate-600 border-slate-200/80",
                      dotClass: "bg-slate-400",
                    };

                    return (
                      <tr
                        key={order.id}
                        className="transition-colors hover:bg-purple-50/30"
                      >
                        <td className="px-5 py-4 font-mono text-xs font-bold text-slate-900">
                          {order.order_code}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {order.customer_name || "Tidak diketahui"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {order.customer_email || "-"}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="max-w-[220px] truncate font-medium text-slate-800">
                            {order.event_title || "-"}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-center font-semibold text-slate-800">
                          {order.ticket_count}
                        </td>
                        <td className="px-5 py-4 font-bold text-slate-900">
                          {formatCurrencyRupiah(order.total_amount)}
                        </td>
                        <td className="px-5 py-4 text-xs font-medium text-slate-700">
                          {formatPaymentType(order.payment_type)}
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {formatDateTimeIndonesian(order.created_at)}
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
                          <button
                            type="button"
                            onClick={() => void loadOrderDetail(order.order_code)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-[#7C3AED] transition hover:bg-purple-100 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detail</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  Menampilkan{" "}
                  <strong className="text-slate-900">
                    {rangeStart}–{rangeEnd}
                  </strong>{" "}
                  dari{" "}
                  <strong className="text-slate-900">
                    {pagination.total}
                  </strong>{" "}
                  transaksi
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span>Per halaman:</span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-[#7C3AED]"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Sebelumnya</span>
                </button>

                <span className="px-2 text-xs font-semibold text-slate-700">
                  Halaman {pagination.page} / {pagination.total_pages}
                </span>

                <button
                  type="button"
                  disabled={
                    pagination.page >= pagination.total_pages || loading
                  }
                  onClick={() =>
                    setPage((p) => Math.min(pagination.total_pages, p + 1))
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Detail Transaksi */}
      <TransactionDetailModal
        open={Boolean(selectedCode)}
        orderCode={selectedCode}
        detail={detailData}
        loading={detailLoading}
        error={detailError}
        onRetry={() => {
          if (selectedCode) void loadOrderDetail(selectedCode);
        }}
        onClose={() => {
          setSelectedCode(null);
          setDetailData(null);
          setDetailError("");
        }}
      />
    </div>
  );
}
