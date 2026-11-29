"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import EventBanner from "@/components/banner/EventBanner";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        options?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const MIDTRANS_CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "";
const IS_PRODUCTION =
  process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true";

const SNAP_SCRIPT_URL = IS_PRODUCTION
  ? "https://app.midtrans.com/snap/snap.js"
  : "https://app.sandbox.midtrans.com/snap/snap.js";

const FALLBACK_IMAGE = "/image/snada-event.png";

type OrderItem = {
  id: number | string;
  quantity: number;
  unit_price: number;
  ticket_types?: {
    id: number | string;
    name: string;
    description?: string;
  };
};

type OrderDetail = {
  id: number | string;
  order_code: string;
  total_amount: number;
  status: "pending" | "paid" | "cancelled" | "expired";
  expires_at: string;
  created_at: string;
  snap_token?: string | null;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  midtrans_configured?: boolean;
  events?: {
    id: number | string;
    title: string;
    slug: string;
    banner_url?: string;
    poster_url?: string;
    city: string;
    venue: string;
    start_at: string;
    end_at?: string;
  };
  order_items?: OrderItem[];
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

function PembayaranContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderCode = searchParams.get("orderCode");

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [isPaying, setIsPaying] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // 1. Fetch order details from backend
  useEffect(() => {
    if (!orderCode) return;
    let cancelled = false;

    fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}`, {
      credentials: "include",
    })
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
          throw new Error(errData.message || "Pesanan tidak ditemukan.");
        }
        return res.json();
      })
      .then((data: OrderDetail | undefined) => {
        if (cancelled || !data) return;
        setOrder(data);

        // Hitung sisa waktu pembayaran
        if (data.expires_at) {
          const expiry = new Date(data.expires_at).getTime();
          const now = Date.now();
          const diff = Math.max(0, Math.floor((expiry - now) / 1000));
          setSecondsLeft(diff);
        }

        // Jika pesanan sudah dibayar, langsung alihkan ke halaman hasil
        if (data.status === "paid") {
          router.push(
            `/pembayaran-berhasil?orderCode=${encodeURIComponent(orderCode)}`
          );
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Gagal memuat pesanan.");
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderCode, router]);

  const refreshOrder = useCallback(() => {
    if (!orderCode) return;
    fetch(`${API_URL}/api/orders/${encodeURIComponent(orderCode)}`, {
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: OrderDetail | null) => {
        if (data) setOrder(data);
      })
      .catch(() => {});
  }, [orderCode]);

  // 2. Countdown timer
  useEffect(() => {
    if (secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsLeft]);

  // Format detik menjadi MM:SS
  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const isExpired = secondsLeft === 0 && Boolean(order?.expires_at);

  // 3. Trigger Midtrans Snap Payment
  const handlePayNow = async () => {
    if (!order || isPaying || isExpired || order.status !== "pending") return;

    setIsPaying(true);
    setErrorMessage("");

    try {
      let snapToken = order.snap_token;

      // Jika token belum ada di order, mintakan ke backend
      if (!snapToken) {
        const tokenRes = await fetch(
          `${API_URL}/api/orders/${encodeURIComponent(order.order_code)}/snap-token`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
          }
        );

        const tokenData = await tokenRes.json();
        if (!tokenRes.ok) {
          throw new Error(
            tokenData.message || "Gagal mendapatkan Snap Token pembayaran."
          );
        }

        snapToken = tokenData.snap_token;
      }

      if (!snapToken) {
        throw new Error("Snap Token tidak diterima dari Midtrans.");
      }

      // Periksa apakah Snap JS sudah dimuat di window
      if (typeof window !== "undefined" && window.snap) {
        window.snap.pay(snapToken, {
          onSuccess: async function (result: unknown) {
            setIsPaying(false);
            try {
              const resObj = (result && typeof result === "object" ? result : {}) as Record<string, unknown>;
              await fetch(
                `${API_URL}/api/orders/${encodeURIComponent(order.order_code)}/confirm`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  credentials: "include",
                  body: JSON.stringify({
                    payment_type: resObj.payment_type,
                    result: resObj,
                  }),
                }
              );
            } catch (e) {
              console.warn("Konfirmasi otomatis pembayaran ke backend:", e);
            }
            router.push(
              `/pembayaran-berhasil?orderCode=${encodeURIComponent(
                order.order_code
              )}&status=success`
            );
          },
          onPending: function () {
            setIsPaying(false);
            router.push(
              `/pembayaran-berhasil?orderCode=${encodeURIComponent(
                order.order_code
              )}&status=pending`
            );
          },
          onError: function () {
            setIsPaying(false);
            router.push(
              `/pembayaran-berhasil?orderCode=${encodeURIComponent(
                order.order_code
              )}&status=error`
            );
          },
          onClose: function () {
            setIsPaying(false);
            // Refresh status pesanan jika pembayaran selesai sebelum popup ditutup
            refreshOrder();
          },
        });
      } else {
        throw new Error(
          "SDK Midtrans Snap sedang dimuat atau koneksi terhalang. Mohon segarkan (refresh) halaman."
        );
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Terjadi kesalahan saat memulai pembayaran Midtrans.");
      }
      setIsPaying(false);
    }
  };

  /* ---------- Loading / Error View ---------- */
  if (!orderCode) {
    return (
      <main className="min-h-screen bg-white text-black">
        <HomeNavbar />
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-3 px-6 py-24 text-center">
          <GradientIcon type="ticket" size={48} />
          <h1 className="text-xl font-bold text-gray-900">
            Nomor Pesanan Tidak Ditemukan
          </h1>
          <p className="text-sm text-gray-600">
            URL pembayaran tidak memiliki parameter nomor pesanan.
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
            Memuat informasi pembayaran pesanan…
          </p>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-screen bg-white text-black">
        <HomeNavbar />
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-3 px-6 py-24 text-center">
          <GradientIcon type="ticket" size={48} />
          <h1 className="text-xl font-bold text-gray-900">
            Pesanan Tidak Ditemukan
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
  const bannerImg = event?.banner_url || event?.poster_url || FALLBACK_IMAGE;
  const lokasi = event ? [event.venue, event.city].filter(Boolean).join(", ") : "Venue Konser";
  const tanggal = formatEventDate(event?.start_at);
  const items = order.order_items || [];
  const totalQty = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);

  return (
    <main className="min-h-screen bg-[#F8F9FD] text-black">
      {/* Midtrans Snap Script Loader */}
      <Script
        src={SNAP_SCRIPT_URL}
        data-client-key={MIDTRANS_CLIENT_KEY}
        strategy="afterInteractive"
      />

      {/* NAVBAR */}
      <HomeNavbar />

      {/* BANNER EVENT HEADER */}
      <EventBanner
        image={bannerImg}
        title={event?.title || "Pembayaran Tiket Konser"}
        location={lokasi}
        date={tanggal}
        price={formatPrice(order.total_amount)}
        category="Pembayaran Tiket Resmi"
      />

      {/* COUNTDOWN TIMER BAR */}
      <div className="w-full border-b border-purple-100 bg-purple-50/70 py-3 text-center">
        <div className="mx-auto flex max-w-[1450px] items-center justify-center gap-3 px-5 text-sm font-semibold text-purple-900">
          <GradientIcon type="clock" size={18} />
          <span>
            {isExpired
              ? "Waktu pembayaran telah habis. Pesanan ini sudah kadaluwarsa."
              : `Selesaikan pembayaran dalam ${formatTimer(secondsLeft)} untuk mengamankan tiket Anda.`}
          </span>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <div className="mx-auto grid max-w-[1450px] grid-cols-1 items-start gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-10 lg:px-10">
        {/* ================= KOLOM KIRI ================= */}
        <section className="space-y-6">
          {/* Status Alert Error jika ada */}
          {errorMessage && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
              <p className="font-bold">Kendala Pembayaran</p>
              <p className="mt-1">{errorMessage}</p>
            </div>
          )}

          {/* Notice jika Midtrans Server Key belum diatur */}
          {order.midtrans_configured === false && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 shadow-sm">
              <h4 className="font-bold text-amber-950">
                Informasi Konfigurasi Midtrans
              </h4>
              <p className="mt-1 leading-relaxed">
                Kredensial <code>MIDTRANS_SERVER_KEY</code> belum diisi di file{" "}
                <code>backend/.env</code>. Anda dapat memasukkan Server Key dan
                Client Key dari Midtrans Sandbox Anda untuk mencoba proses bayar secara live.
              </p>
            </div>
          )}

          {/* 1. INFORMASI PESANAN */}
          <div className="rounded-2xl border border-purple-100 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Nomor Pesanan
                </span>
                <p className="mt-0.5 text-lg font-extrabold text-purple-900">
                  {order.order_code}
                </p>
              </div>
              <span className="inline-flex items-center rounded-full bg-purple-50 px-3.5 py-1 text-xs font-bold text-purple-700">
                {order.status === "pending"
                  ? "Menunggu Pembayaran"
                  : order.status === "paid"
                  ? "Sudah Dibayar"
                  : "Kadaluwarsa"}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-gray-600">
                Rincian Tiket
              </h3>

              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50/60 p-4"
                >
                  <div>
                    <h4 className="font-bold text-gray-900">
                      {item.ticket_types?.name || "Kategori Tiket"}
                    </h4>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {item.quantity} Tiket &times; {formatPrice(item.unit_price)}
                    </p>
                  </div>
                  <p className="text-base font-extrabold text-purple-900">
                    {formatPrice(item.quantity * item.unit_price)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. INFORMASI PEMESAN */}
          <div className="rounded-2xl border border-purple-100 bg-white p-6 shadow-sm">
            <h3 className="flex items-center gap-2.5 text-base font-bold text-gray-900">
              <GradientIcon type="users" size={20} />
              Informasi Data Pemesan
            </h3>

            <div className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-3.5">
                <span className="text-xs text-gray-500">Nama Lengkap</span>
                <p className="mt-1 font-semibold text-gray-900">
                  {order.customer_name || "Customer CuanTix"}
                </p>
              </div>

              <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-3.5">
                <span className="text-xs text-gray-500">Alamat Email</span>
                <p className="mt-1 font-semibold text-gray-900">
                  {order.customer_email || "-"}
                </p>
              </div>

              <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-3.5 sm:col-span-2">
                <span className="text-xs text-gray-500">Nomor Telepon / WhatsApp</span>
                <p className="mt-1 font-semibold text-gray-900">
                  {order.customer_phone || "-"}
                </p>
              </div>
            </div>
          </div>

          {/* 3. METODE PEMBAYARAN VIA MIDTRANS SNAP */}
          <div className="rounded-2xl border border-purple-100 bg-white p-6 shadow-sm">
            <h3 className="flex items-center gap-2.5 text-base font-bold text-gray-900">
              <GradientIcon type="wallet" size={20} />
              Metode Pembayaran (Midtrans Snap)
            </h3>

            <p className="mt-2 text-sm text-gray-600 leading-relaxed">
              Pembayaran tiket CuanTix diproses secara instan dan aman melalui{" "}
              <strong>Midtrans Payment Gateway</strong>. Seluruh opsi metode pembayaran
              resmi berikut tersedia langsung saat Anda menekan tombol <strong>Bayar Sekarang</strong>:
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-center">
                <span className="text-xs font-bold text-purple-900">Virtual Account</span>
                <span className="mt-0.5 text-[11px] text-gray-500">BCA, Mandiri, BNI, BRI</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-center">
                <span className="text-xs font-bold text-pink-600">QRIS / E-Wallet</span>
                <span className="mt-0.5 text-[11px] text-gray-500">GoPay, ShopeePay, DANA</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-center">
                <span className="text-xs font-bold text-blue-700">Kartu Kredit</span>
                <span className="mt-0.5 text-[11px] text-gray-500">Visa, Mastercard, JCB</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-center">
                <span className="text-xs font-bold text-emerald-700">Convenience Store</span>
                <span className="mt-0.5 text-[11px] text-gray-500">Indomaret &amp; Alfamart</span>
              </div>
            </div>

            <p className="mt-4 text-xs text-gray-500">
              *Setelah pembayaran berhasil diverifikasi, e-tiket resmi beserta kode barcode akan langsung aktif dan diterbitkan secara instan.
            </p>
          </div>
        </section>

        {/* ================= KOLOM KANAN: RINGKASAN & TOMBOL BAYAR ================= */}
        <aside className="min-w-0 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-2xl border border-pink-200 bg-white shadow-md">
            {/* Header Ringkasan */}
            <div className="border-b border-gray-100 px-6 py-5">
              <h3 className="text-lg font-bold text-gray-900">
                Ringkasan Pembayaran
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Total {totalQty} tiket untuk {event?.title || "Konser"}
              </p>
            </div>

            {/* Rincian Harga */}
            <div className="space-y-3 px-6 py-5 text-sm">
              <div className="flex justify-between text-gray-700">
                <span>Subtotal Tiket</span>
                <span className="font-semibold">{formatPrice(order.total_amount)}</span>
              </div>
              <div className="flex justify-between text-gray-700">
                <span>Biaya Layanan &amp; Penanganan</span>
                <span className="font-semibold text-emerald-600">GRATIS</span>
              </div>
              <div className="flex justify-between text-gray-700">
                <span>Pajak Hiburan</span>
                <span className="text-xs italic text-gray-500">Termasuk</span>
              </div>
            </div>

            {/* Garis Gradasi Khas CuanTix */}
            <div className="h-1.5 bg-gradient-to-r from-[#7C3AED] to-[#E91E8C]" />

            {/* Total Pembayaran & Tombol Bayar */}
            <div className="space-y-4 px-6 py-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-500">Total Tagihan</span>
                  <p className="text-2xl font-black text-purple-950">
                    {formatPrice(order.total_amount)}
                  </p>
                </div>
                <span className="rounded-lg bg-pink-50 px-2.5 py-1 text-xs font-bold text-pink-600">
                  IDR
                </span>
              </div>

              {/* Tombol Utama Bayar Sekarang */}
              <button
                type="button"
                onClick={handlePayNow}
                disabled={isPaying || isExpired || order.status !== "pending"}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3.5 text-base font-extrabold text-white shadow-md transition-all duration-200 hover:opacity-95 hover:shadow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:opacity-60 disabled:shadow-none"
                style={{
                  background:
                    isPaying || isExpired || order.status !== "pending"
                      ? "#9CA3AF"
                      : "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                }}
              >
                {isPaying ? (
                  <>
                    <svg
                      className="h-5 w-5 animate-spin text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      />
                    </svg>
                    <span>Membuka Midtrans Snap...</span>
                  </>
                ) : isExpired ? (
                  <span>Waktu Pembayaran Habis</span>
                ) : (
                  <span>Bayar Sekarang</span>
                )}
              </button>

              {/* Jaminan Keamanan */}
              <div className="flex items-center justify-center gap-2 pt-1 text-center text-xs text-gray-500">
                <GradientIcon type="checkCircle" size={15} />
                <span>Transaksi dienkripsi 256-bit aman oleh Midtrans</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function PembayaranPage() {
  return (
    <Suspense fallback={null}>
      <PembayaranContent />
    </Suspense>
  );
}
