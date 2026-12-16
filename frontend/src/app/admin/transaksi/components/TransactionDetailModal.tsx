"use client";

import React, { useEffect } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Ticket,
  User,
  X,
} from "lucide-react";

import { AdminStatePanel } from "../../components/AdminUi";
import {
  ORDER_STATUS_CONFIG,
  formatCurrencyRupiah,
  formatDateTimeIndonesian,
  formatPaymentType,
} from "../../utils";

export interface AdminOrderDetailSeat {
  id: number;
  zone_id: string;
  section: string;
  seat_code: string;
  status: string;
}

export interface AdminOrderDetailTicket {
  id: number;
  ticket_code: string;
  holder_name: string | null;
  is_used: boolean;
  status: string | null;
  used_at: string | null;
  used_by_name: string | null;
  gate: string | null;
  section: string | null;
  seat: string | null;
  ticket_name: string;
}

export interface AdminOrderDetailItem {
  id: number;
  ticket_type_id: number;
  ticket_name: string;
  gate: string | null;
  unit_price: number;
  quantity: number;
  subtotal: number;
  seats: AdminOrderDetailSeat[];
  tickets: AdminOrderDetailTicket[];
}

export interface AdminOrderDetail {
  id: number;
  order_code: string;
  status: string;
  total_amount: number;
  payment_type: string | null;
  created_at: string;
  expires_at: string | null;
  paid_at: string | null;
  ticket_count: number;
  customer: {
    user_id: number | null;
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  event: {
    id: number;
    title: string;
    slug: string | null;
    city: string | null;
    venue: string | null;
    venue_address: string | null;
    start_at: string | null;
    end_at: string | null;
  } | null;
  items: AdminOrderDetailItem[];
  tickets: AdminOrderDetailTicket[];
}

interface TransactionDetailModalProps {
  open: boolean;
  orderCode: string | null;
  detail: AdminOrderDetail | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onClose: () => void;
}

export function TransactionDetailModal({
  open,
  orderCode,
  detail,
  loading,
  error,
  onRetry,
  onClose,
}: TransactionDetailModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const statusCfg = detail
    ? ORDER_STATUS_CONFIG[detail.status] ?? {
        label: detail.status,
        badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
        dotClass: "bg-slate-400",
      }
    : null;

  const eventLocation = detail?.event
    ? [detail.event.venue, detail.event.city].filter(Boolean).join(", ")
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detail Transaksi"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-2xl"
      >
        {/* Header Modal */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-purple-100 bg-[#F8F5FC] px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED]">
              Detail Transaksi
            </p>
            <h2 className="truncate font-mono text-base font-extrabold text-slate-900 sm:text-lg">
              {detail?.order_code ?? orderCode ?? "-"}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {statusCfg && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusCfg.badgeClass}`}
              >
                <span className={`h-2 w-2 rounded-full ${statusCfg.dotClass}`} />
                {statusCfg.label}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail transaksi"
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-purple-100/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Konten Modal */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <AdminStatePanel
              mode="loading"
              message="Memuat rincian transaksi..."
            />
          ) : error ? (
            <AdminStatePanel
              mode="error"
              title="Gagal memuat detail transaksi"
              message={error}
              onRetry={onRetry}
            />
          ) : !detail ? (
            <AdminStatePanel
              mode="empty"
              title="Transaksi tidak ditemukan"
              message="Data detail transaksi tidak tersedia."
            />
          ) : (
            <>
              {/* Informasi Transaksi & Pembayaran */}
              <section className="rounded-2xl border border-purple-100/80 bg-[#F8F5FC]/50 p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <CreditCard className="h-4 w-4 text-[#7C3AED]" />
                  <span>Informasi Transaksi</span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Total Pembayaran</p>
                    <p className="mt-0.5 text-base font-extrabold text-[#7C3AED]">
                      {formatCurrencyRupiah(detail.total_amount)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Metode Pembayaran</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {formatPaymentType(detail.payment_type)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Jumlah Tiket</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {detail.ticket_count} tiket
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Dibuat Pada</p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      {formatDateTimeIndonesian(detail.created_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Batas Pembayaran</p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      {formatDateTimeIndonesian(detail.expires_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Waktu Dibayar</p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      {detail.paid_at
                        ? formatDateTimeIndonesian(detail.paid_at)
                        : "-"}
                    </p>
                  </div>
                </div>
              </section>

              {/* Pembeli & Event */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <User className="h-4 w-4 text-[#7C3AED]" />
                    <span>Informasi Pembeli</span>
                  </div>
                  <dl className="space-y-2.5 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Nama</dt>
                      <dd className="font-semibold text-slate-900">
                        {detail.customer.name || "-"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Email</dt>
                      <dd className="break-all text-slate-700">
                        {detail.customer.email || "-"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">No. Telepon</dt>
                      <dd className="text-slate-700">
                        {detail.customer.phone || "-"}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Calendar className="h-4 w-4 text-[#E91E8C]" />
                    <span>Informasi Event</span>
                  </div>
                  {detail.event ? (
                    <dl className="space-y-2.5 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Nama Event</dt>
                        <dd className="font-semibold text-slate-900">
                          {detail.event.title}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Jadwal Event</dt>
                        <dd className="text-slate-700">
                          {formatDateTimeIndonesian(detail.event.start_at)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Lokasi</dt>
                        <dd className="flex items-start gap-1.5 text-slate-700">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>
                            {eventLocation || "-"}
                            {detail.event.venue_address
                              ? ` — ${detail.event.venue_address}`
                              : ""}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Informasi event tidak tersedia.
                    </p>
                  )}
                </section>
              </div>

              {/* Rincian Tiket Dibeli */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Ticket className="h-4 w-4 text-[#7C3AED]" />
                  <span>Rincian Kategori Tiket</span>
                </div>

                {detail.items.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Tidak ada rincian item tiket.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {detail.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-purple-100 bg-[#F8F5FC]/40 p-4"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {item.ticket_name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {formatCurrencyRupiah(item.unit_price)} ×{" "}
                              {item.quantity} tiket
                              {item.gate ? ` · Gate: ${item.gate}` : ""}
                            </p>
                          </div>
                          <p className="text-sm font-bold text-slate-900">
                            {formatCurrencyRupiah(item.subtotal)}
                          </p>
                        </div>

                        {item.seats.length > 0 && (
                          <div className="mt-3 border-t border-purple-100/80 pt-2.5">
                            <p className="mb-1.5 text-xs font-semibold text-slate-600">
                              Kursi Terkait ({item.seats.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {item.seats.map((seat) => (
                                <span
                                  key={seat.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                                >
                                  <span>
                                    {seat.section} · {seat.seat_code}
                                  </span>
                                  <span className="text-[10px] uppercase text-slate-400">
                                    ({seat.status})
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* E-Ticket yang Diterbitkan */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Daftar E-Ticket ({detail.tickets.length})
                  </h3>
                </div>

                {detail.tickets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-xs text-slate-500">
                    {detail.status === "paid"
                      ? "Belum ada data e-ticket yang tercatat untuk transaksi ini."
                      : `E-ticket belum diterbitkan karena status transaksi saat ini "${detail.status}".`}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-100">
                    <table className="w-full min-w-[580px] text-left text-xs text-slate-700">
                      <thead className="bg-[#F8F5FC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3.5 py-2.5">Kode E-Ticket</th>
                          <th className="px-3.5 py-2.5">Jenis & Pemegang</th>
                          <th className="px-3.5 py-2.5">Section / Kursi</th>
                          <th className="px-3.5 py-2.5">Status Check-in</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detail.tickets.map((ticket) => (
                          <tr key={ticket.id}>
                            <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                              {ticket.ticket_code}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <p className="font-semibold text-slate-800">
                                {ticket.ticket_name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {ticket.holder_name || "-"}
                                {ticket.gate ? ` · ${ticket.gate}` : ""}
                              </p>
                            </td>
                            <td className="px-3.5 py-2.5">
                              {ticket.section || ticket.seat ? (
                                <span className="font-medium text-slate-800">
                                  {[ticket.section, ticket.seat]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              ) : (
                                <span className="text-slate-400">
                                  Tanpa kursi bernomor
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5">
                              {ticket.is_used ? (
                                <div>
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Sudah Check-in
                                  </span>
                                  {ticket.used_at && (
                                    <p className="mt-1 text-[10px] text-slate-500">
                                      {formatDateTimeIndonesian(ticket.used_at)}
                                      {ticket.used_by_name
                                        ? ` · ${ticket.used_by_name}`
                                        : ""}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                  <Clock className="h-3 w-3" />
                                  Belum Check-in
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer Modal */}
        <div className="flex shrink-0 justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
