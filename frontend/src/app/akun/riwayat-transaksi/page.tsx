"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import AccountSidebar, { type AccountUser } from "@/components/account/AccountSidebar";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const BORDER_GRADIENT = "linear-gradient(90deg,#7C3AED 0%,#E91E8C 100%)";
const TITLE_GRADIENT = "linear-gradient(90deg,#E91E8C 0%,#5B1AA8 100%)";

type TrxStatus = "berhasil" | "menunggu" | "gagal";
type FilterId = "semua" | TrxStatus;

type ApiOrderItem = {
  id: number | string;
  quantity: number;
  unit_price: number;
  ticket_types?: {
    id: number | string;
    name: string;
  };
};

type ApiOrder = {
  id: number | string;
  order_code: string;
  total_amount: number;
  status: "pending" | "paid" | "cancelled" | "expired";
  expires_at: string;
  created_at: string;
  events?: {
    id: number | string;
    title: string;
    slug: string;
    city: string;
    venue: string;
    start_at: string;
  };
  order_items?: ApiOrderItem[];
};

type Transaction = {
  id: string;
  title: string;
  date: string;
  method: string;
  amount: number;
  status: TrxStatus;
  orderCode: string;
};

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "berhasil", label: "Berhasil" },
  { id: "menunggu", label: "Menunggu" },
  { id: "gagal", label: "Gagal" },
];

const STATUS_META: Record<TrxStatus, { label: string; className: string }> = {
  berhasil: { label: "Berhasil", className: "bg-green-50 text-green-700" },
  menunggu: { label: "Menunggu Pembayaran", className: "bg-amber-50 text-amber-700" },
  gagal: { label: "Gagal", className: "bg-red-50 text-red-600" },
};

const formatPrice = (price: number) => "Rp" + price.toLocaleString("id-ID");

function formatDate(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d) + " WIB";
}

export default function RiwayatTransaksiPage() {
  const router = useRouter();

  const [user, setUser] = useState<AccountUser>({
    nama: "Pengguna",
    tipe: "Personal",
    foto: "",
  });

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<FilterId>("semua");

  useEffect(() => {
    let cancelled = false;

    // 1. Ambil data profil user
fetch(`${API_URL}/api/auth/me`, {
  method: "GET",
  credentials: "include",
})
  .then((res) => (res.ok ? res.json() : null))
  .then((data) => {
    if (cancelled || !data?.user) return;

    setUser({
      nama: data.user.name || "Pengguna",
      tipe: data.user.role === "admin" ? "Admin" : "Personal",
      foto: "",
    });
  })
  .catch((error) => {
    console.error("Gagal mengambil data pengguna:", error);
  });

    // 2. Ambil daftar pesanan riil dari backend
    fetch(`${API_URL}/api/orders`, { credentials: "include" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          router.push(`/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        if (!res.ok) throw new Error("Gagal mengambil data pesanan");
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data?.orders) return;

        const mapped: Transaction[] = (data.orders as ApiOrder[]).map((o) => {
          let status: TrxStatus = "gagal";
          if (o.status === "paid") status = "berhasil";
          else if (o.status === "pending") status = "menunggu";

          const totalQty = (o.order_items || []).reduce(
            (sum, it) => sum + (Number(it.quantity) || 1),
            0
          );
          const eventTitle = o.events?.title || "Tiket Konser / Event";
          const title = totalQty > 1 ? `${eventTitle} (${totalQty} Tiket)` : eventTitle;

          return {
            id: o.order_code,
            orderCode: o.order_code,
            title,
            date: formatDate(o.created_at),
            method: "Midtrans Payment",
            amount: o.total_amount,
            status,
          };
        });

        setTransactions(mapped);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  const filtered = transactions.filter((t) => filter === "semua" || t.status === filter);

  return (
    <div className="min-h-screen bg-[#F2F2F2]" style={{ fontFamily: "'Poppins', 'Inter', sans-serif" }}>
      <HomeNavbar />

      <main className="flex flex-col gap-8 px-5 py-8 sm:px-8 lg:flex-row lg:px-16">
        {/* SIDEBAR */}
        <AccountSidebar user={user} active="riwayatTransaksi" />

        {/* KONTEN */}
        <div className="min-w-0 flex-1">
          <h1
            className="inline-block text-[22px] font-bold"
            style={{
              backgroundImage: TITLE_GRADIENT,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Riwayat Transaksi
          </h1>
          <p className="mt-1 text-[13px] text-gray-700">
            Semua pembayaran tiket yang pernah kamu lakukan.
          </p>

          {/* Filter */}
          <div
            role="tablist"
            aria-label="Filter transaksi"
            className="mt-5 flex gap-2 overflow-x-auto pb-1"
          >
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className="shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors"
                  style={{
                    color: active ? "#ffffff" : "#6D28D9",
                    border: "1.5px solid transparent",
                    backgroundImage: active
                      ? `${BORDER_GRADIENT}`
                      : `linear-gradient(white, white), ${BORDER_GRADIENT}`,
                    backgroundOrigin: "border-box",
                    backgroundClip: active ? "border-box" : "padding-box, border-box",
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-[10px] bg-white px-6 py-16 shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-200 border-t-purple-600" />
              <p className="mt-3 text-[13px] font-semibold text-gray-500">
                Memuat riwayat transaksi…
              </p>
            </div>
          ) : filtered.length === 0 ? (
            /* KOSONG */
            <section className="mt-6 flex flex-col items-center gap-3 rounded-[10px] bg-white px-6 py-16 text-center shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
              <GradientIcon type="fileText" size={48} />
              <p className="text-[15px] font-bold text-gray-900">
                {filter === "semua"
                  ? "Belum ada transaksi"
                  : "Tidak ada transaksi di filter ini"}
              </p>
              <p className="max-w-sm text-[12px] text-gray-600">
                Riwayat pembayaranmu akan muncul di sini.
              </p>
            </section>
          ) : (
            /* DAFTAR */
            <section className="mt-6 overflow-hidden rounded-[10px] bg-white shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
              <ul className="divide-y divide-gray-100">
                {filtered.map((t) => {
                  const meta = STATUS_META[t.status];
                  return (
                    <li
                      key={t.id}
                      onClick={() => {
                        if (t.status === "berhasil") {
                          router.push(`/pembayaran-berhasil?orderCode=${encodeURIComponent(t.orderCode)}`);
                        } else if (t.status === "menunggu") {
                          router.push(`/pembayaran?orderCode=${encodeURIComponent(t.orderCode)}`);
                        }
                      }}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-gray-50/80"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold text-gray-900 hover:text-purple-700">
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-[12px] text-gray-500">
                          {t.id} · {t.date}
                        </p>
                        <p className="text-[12px] text-gray-500">{t.method}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <p className="text-[14px] font-bold" style={{ color: "#E91E8C" }}>
                          {formatPrice(t.amount)}
                        </p>
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}