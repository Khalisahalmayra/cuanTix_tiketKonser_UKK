/* eslint-disable @next/next/no-img-element */
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import { QRCodeSVG } from "qrcode.react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const FALLBACK_IMAGE = "/image/snada-event.png";

type Ticket = {
  id: number | string;
  ticket_code: string;
  holder_name?: string;
  is_used?: boolean;
  gate?: string | null;
  section?: string | null;
  seat?: string | null;
};

type OrderItem = {
  id: number | string;
  quantity: number;
  unit_price: number;
  ticket_types?: {
    id: number | string;
    name: string;
  };
};

type OrderDetail = {
  id: number | string;
  order_code: string;
  total_amount: number;
  status: "pending" | "paid" | "cancelled" | "expired";
  expires_at: string;
  created_at: string;
  paid_at?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  events?: {
    id: number | string;
    title: string;
    slug: string;
    banner_url?: string;
    poster_url?: string;
    city: string;
    venue: string;
    start_at: string;
  };
  order_items?: OrderItem[];
  tickets?: Ticket[];
};

const formatPrice = (price: number) => "Rp" + price.toLocaleString("id-ID");

function formatEventDate(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function PembayaranHasilContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderCode = searchParams.get("orderCode");
  const statusParam = searchParams.get("status");

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [checking, setChecking] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (!orderCode) return;
    let cancelled = false;

    // Jika parameter status=success, pastikan backend mengonfirmasi dan menerbitkan tiket
    const syncAction =
      statusParam === "success"
        ? fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}/confirm`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
          }).catch(() => {})
        : fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}/status`, {
            credentials: "include",
          }).catch(() => {});

    syncAction
      .then(() =>
        fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}`, {
          credentials: "include",
        })
      )
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          router.push(
            `/auth/login?redirect=${encodeURIComponent(
              window.location.pathname + window.location.search
            )}`
          );
          return;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || "Gagal memuat status pesanan.");
        }
        return res.json();
      })
      .then((data: OrderDetail | undefined) => {
        if (cancelled || !data) return;
        setOrder(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Gagal memuat status pembayaran.");
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderCode, statusParam, router]);

  const refreshStatus = () => {
    if (!orderCode || checking) return;
    setChecking(true);

    const syncAction =
      statusParam === "success" || (order && order.status === "pending")
        ? fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}/confirm`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
          }).catch(() => {})
        : fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}/status`, {
            credentials: "include",
          }).catch(() => {});

    syncAction
      .then(() =>
        fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}`, {
          credentials: "include",
        })
      )
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal menyegarkan status.");
        return res.json();
      })
      .then((data: OrderDetail) => {
        if (data) setOrder(data);
      })
      .catch(() => { })
      .finally(() => setChecking(false));
  };

  if (!orderCode) {
    return (
      <main className="min-h-screen bg-white text-black">
        <HomeNavbar />
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-4 px-6 py-24 text-center">
          <GradientIcon type="ticket" size={48} />
          <h1 className="text-xl font-bold text-gray-900">
            Nomor Pesanan Tidak Ditemukan
          </h1>
          <p className="text-sm text-gray-600">
            URL status pembayaran tidak memiliki parameter nomor pesanan yang valid.
          </p>
          <button
            onClick={() => router.push("/home")}
            className="mt-4 rounded-full px-8 py-2.5 text-sm font-semibold text-white shadow-md transition hover:opacity-95"
            style={{
              background: "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
            }}
          >
            Kembali ke Beranda
          </button>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-white text-black">
        <HomeNavbar />
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-4 px-6 py-28 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-purple-200 border-t-purple-600" />
          <p className="text-sm font-semibold text-gray-600">
            Memverifikasi status pembayaran dari server…
          </p>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-screen bg-white text-black">
        <HomeNavbar />
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-4 px-6 py-24 text-center">
          <GradientIcon type="ticket" size={48} />
          <h1 className="text-xl font-bold text-gray-900">
            Status Pembayaran Tidak Ditemukan
          </h1>
          <p className="text-sm text-gray-600">
            {error || "Nomor pesanan tidak valid atau Anda belum memiliki akses ke pesanan ini."}
          </p>
          <button
            onClick={() => router.push("/home")}
            className="mt-4 rounded-full px-8 py-2.5 text-sm font-semibold text-white shadow-md transition hover:opacity-95"
            style={{
              background: "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
            }}
          >
            Kembali ke Beranda
          </button>
        </div>
      </main>
    );
  }

  const event = order.events;
  const posterImg = event?.poster_url || event?.banner_url || FALLBACK_IMAGE;
  const lokasi = event ? [event.venue, event.city].filter(Boolean).join(", ") : "Venue Konser";
  const tanggal = formatEventDate(event?.start_at);

  return (
    <main className="min-h-screen bg-[#F8F9FD] pb-16 text-black">
      <HomeNavbar />

      <div className="mx-auto max-w-[1000px] px-5 pt-8 sm:px-8">
        {/* ================= KONDISI 1: PEMBAYARAN BERHASIL (PAID) ================= */}
        {order.status === "paid" && (
          <section className="overflow-hidden rounded-3xl border border-purple-100 bg-white shadow-sm">
            {/* Header Sukses */}
            <div className="border-b border-gray-100 px-6 py-10 text-center sm:px-12">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <GradientIcon type="checkCircle" size={64} />
              </div>

              <h1 className="mt-5 bg-gradient-to-r from-purple-800 to-pink-600 bg-clip-text text-2xl font-black text-transparent md:text-3xl">
                PEMBAYARAN ANDA BERHASIL
              </h1>
              <p className="mt-2 text-sm text-gray-600 sm:text-base">
                Terima kasih! Tiket resmi Anda telah berhasil diterbitkan dan siap
                digunakan pada hari acara.
              </p>

              <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-purple-50/70 px-6 py-3 text-xs sm:text-sm">
                <span className="text-gray-500">Nomor Pesanan:</span>
                <span className="font-extrabold text-purple-900">
                  {order.order_code}
                </span>
                <span className="text-gray-300">|</span>
                <span className="text-gray-500">Total Dibayar:</span>
                <span className="font-extrabold text-purple-900">
                  {formatPrice(order.total_amount)}
                </span>
              </div>
            </div>

            {/* Rincian Event & E-Tiket */}
            <div className="space-y-6 px-6 py-8 sm:px-10">
              <div className="flex flex-col gap-5 rounded-2xl border border-gray-100 bg-gray-50/50 p-5 sm:flex-row sm:items-center">
                <img
                  src={posterImg}
                  alt={event?.title || "Event Poster"}
                  className="h-28 w-28 rounded-xl object-cover shadow-xs sm:h-24 sm:w-24"
                />
                <div className="space-y-1.5 text-sm">
                  <span className="rounded-md bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-800">
                    E-Tiket Terverifikasi
                  </span>
                  <h3 className="text-lg font-bold text-gray-900">
                    {event?.title || "Konser CuanTix"}
                  </h3>
                  <p className="flex items-center gap-1.5 text-gray-600">
                    <GradientIcon type="calendar" size={16} />
                    {tanggal}
                  </p>
                  <p className="flex items-center gap-1.5 text-gray-600">
                    <GradientIcon type="mapPin" size={16} />
                    {lokasi}
                  </p>
                </div>
              </div>

              {/* Daftar Kode Tiket / Barcode */}
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider text-gray-700">
                  Tiket Resmi Anda ({order.tickets?.length || order.order_items?.length || 1})
                </h4>

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {order.tickets && order.tickets.length > 0 ? (
                    order.tickets.map((t, idx) => (
                      <div
                        key={t.id}
                        className="flex flex-col justify-between rounded-2xl border border-pink-200 bg-gradient-to-br from-white to-purple-50/40 p-5 shadow-2xs"
                      >
                        <div>
                          <span className="text-xs font-semibold text-pink-600">
                            Tiket #{idx + 1}
                          </span>
                          <p className="mt-1 font-extrabold text-gray-900">
                            {t.holder_name || order.customer_name || "Pemegang Tiket"}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-gray-500">
                            Kode: {t.ticket_code}
                          </p>
                          <p className="mt-3 inline-flex rounded-md bg-purple-100 px-2.5 py-1 text-xs font-bold text-purple-800">
                            Pintu masuk: {t.gate || "akan diinformasikan"}
                          </p>
                          {(t.section || t.seat) && (
                            <p className="mt-1 text-xs text-gray-600">
                              {[t.section, t.seat ? `Kursi ${t.seat}` : null]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-dashed border-gray-200 pt-3">
                          <div className="rounded-lg bg-white p-1">
                            <QRCodeSVG
                              value={t.ticket_code}
                              size={140}
                              marginSize={4}
                            />
                          </div>
                          <span
                            className={`text-[11px] font-bold ${
                              t.is_used ? "text-gray-500" : "text-emerald-700"
                            }`}
                          >
                            {t.is_used ? "Sudah dipakai" : "Aktif"}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-2 rounded-xl border border-purple-100 bg-purple-50/50 p-4 text-center text-sm text-purple-900">
                      Tiket Anda telah terdaftar atas pesanan <strong>{order.order_code}</strong>.
                    </div>
                  )}
                </div>
              </div>

              {/* Tombol Aksi */}
              <div className="flex flex-col items-center justify-center gap-4 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full rounded-xl border border-purple-300 bg-white py-3 px-6 text-sm font-bold text-purple-800 shadow-xs transition hover:bg-purple-50 sm:w-auto"
                >
                  Cetak / Simpan PDF
                </button>

                <button
                  type="button"
                  onClick={() => router.push("/home")}
                  className="w-full rounded-xl py-3 px-8 text-sm font-extrabold text-white shadow-md transition hover:opacity-95 sm:w-auto"
                  style={{
                    background:
                      "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                  }}
                >
                  Kembali ke Beranda
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================= KONDISI 2: PEMBAYARAN PENDING ================= */}
        {order.status === "pending" && (
          <section className="overflow-hidden rounded-3xl border border-amber-200 bg-white p-8 shadow-sm text-center sm:p-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <GradientIcon type="clock" size={56} />
            </div>

            <h1 className="mt-5 text-2xl font-black text-amber-900 md:text-3xl">
              MENUNGGU PEMBAYARAN
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm text-gray-600 sm:text-base">
              Pesanan Anda dengan nomor{" "}
              <strong className="text-purple-900">{order.order_code}</strong> telah
              dibuat. Harap segera selesaikan pembayaran sebelum batas waktu berakhir.
            </p>

            <div className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-amber-50 px-6 py-3 text-sm font-semibold text-amber-900">
              <span>Total Tagihan:</span>
              <span className="text-lg font-extrabold text-purple-900">
                {formatPrice(order.total_amount)}
              </span>
            </div>

            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <button
                type="button"
                onClick={refreshStatus}
                disabled={checking}
                className="w-full rounded-xl border border-amber-300 bg-white py-3 px-6 text-sm font-bold text-amber-900 shadow-xs transition hover:bg-amber-50 disabled:opacity-50 sm:w-auto"
              >
                {checking ? "Memeriksa Status..." : "Periksa Ulang Status"}
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/pembayaran?orderCode=${encodeURIComponent(order.order_code)}`
                  )
                }
                className="w-full rounded-xl py-3 px-8 text-sm font-extrabold text-white shadow-md transition hover:opacity-95 sm:w-auto"
                style={{
                  background:
                    "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                }}
              >
                Bayar Sekarang (Midtrans)
              </button>
            </div>
          </section>
        )}

        {/* ================= KONDISI 3: PEMBAYARAN EXPIRED / CANCELLED ================= */}
        {(order.status === "expired" || order.status === "cancelled") && (
          <section className="overflow-hidden rounded-3xl border border-red-200 bg-white p-8 shadow-sm text-center sm:p-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-red-600">
              <GradientIcon type="close" size={56} />
            </div>

            <h1 className="mt-5 text-2xl font-black text-red-900 md:text-3xl">
              {order.status === "expired"
                ? "WAKTU PEMBAYARAN KADALUWARSA"
                : "PEMBAYARAN DIBATALKAN"}
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm text-gray-600 sm:text-base">
              Pesanan nomor <strong>{order.order_code}</strong> tidak berhasil
              diselesaikan dalam batas waktu yang ditentukan.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              {event?.slug && (
                <button
                  type="button"
                  onClick={() => router.push(`/detail-tiket/${event.slug}`)}
                  className="w-full rounded-xl py-3 px-8 text-sm font-extrabold text-white shadow-md transition hover:opacity-95 sm:w-auto"
                  style={{
                    background:
                      "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                  }}
                >
                  Pesan Ulang Tiket
                </button>
              )}

              <button
                type="button"
                onClick={() => router.push("/home")}
                className="w-full rounded-xl border border-gray-300 bg-white py-3 px-6 text-sm font-bold text-gray-700 shadow-xs transition hover:bg-gray-50 sm:w-auto"
              >
                Kembali ke Beranda
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default function PembayaranHasilPage() {
  return (
    <Suspense fallback={null}>
      <PembayaranHasilContent />
    </Suspense>
  );
}