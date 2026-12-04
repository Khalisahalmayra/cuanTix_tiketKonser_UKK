
/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import AccountSidebar, {
  type AccountUser,
} from "@/components/account/AccountSidebar";

const API_URL = `${
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
}/api/event-submissions`;

const FALLBACK_IMAGE = "/image/snada-event.png";

type TicketType = {
  id: number;
  name: string;
  price: number;
  quota: number;
  sale_start: string | null;
  sale_end: string | null;
  description: string | null;
};

type Submission = {
  id: number;
  title: string;
  description: string | null;
  poster_url: string | null;
  banner_url: string | null;
  city: string | null;
  venue: string | null;
  venue_address: string | null;
  location_info: string | null;
  start_at: string;
  end_at: string | null;
  status: string;
  admin_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  syarat_ketentuan: string[] | null;
  categories?: { name: string } | null;
  event_submission_ticket_types: TicketType[];
};

const STATUS: Record<string, { label: string; color: string }> = {
  pending_review: {
    label: "Menunggu Review",
    color: "bg-yellow-100 text-yellow-700",
  },
  needs_revision: {
    label: "Perlu Revisi",
    color: "bg-orange-100 text-orange-700",
  },
  approved: {
    label: "Disetujui",
    color: "bg-green-100 text-green-700",
  },
  rejected: {
    label: "Ditolak",
    color: "bg-red-100 text-red-700",
  },
  draft: {
    label: "Draft",
    color: "bg-gray-100 text-gray-700",
  },
};

const RESULT_STEP: Record<string, { label: string; dot: string }> = {
  approved: { label: "Disetujui", dot: "bg-green-500" },
  rejected: { label: "Ditolak", dot: "bg-red-500" },
  needs_revision: { label: "Perlu Revisi", dot: "bg-orange-500" },
};

const TIMEZONE = "Asia/Jakarta";

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TIMEZONE,
  });

const formatDateTime = (date: string) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIMEZONE,
  }).format(new Date(date)) + " WIB";

const formatPrice = (price: number) =>
  price === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(price);

function formatSalePeriod(start: string | null, end: string | null): string {
  if (start && end) return `${formatDate(start)} – ${formatDate(end)}`;
  if (start) return `Mulai ${formatDate(start)}`;
  if (end) return `Sampai ${formatDate(end)}`;
  return "Periode penjualan belum diatur";
}

export default function PengajuanSayaPage() {
  const [user, setUser] = useState<AccountUser>({
    nama: "Pengguna",
    tipe: "Personal",
    foto: "",
  });

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Ambil data pengguna untuk sidebar
  useEffect(() => {
    let active = true;

    async function fetchUser() {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/auth/me`,
          {
            method: "GET",
            credentials: "include",
          }
        );

        if (!res.ok) return;

        const data = await res.json();

        if (active && data.user) {
          setUser({
            nama: data.user.name || "Pengguna",
            tipe: data.user.role === "admin" ? "Admin" : "Personal",
            foto: "",
          });
        }
      } catch (error) {
        console.error("Gagal mengambil data pengguna:", error);
      }
    }

    fetchUser();

    return () => {
      active = false;
    };
  }, []);

  // Ambil data pengajuan
  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        const response = await fetch(`${API_URL}/my`, {
          credentials: "include",
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
          if (response.status === 401) {
            setNeedsLogin(true);
            throw new Error("Silakan login terlebih dahulu.");
          }
          throw new Error(data?.message || "Gagal mengambil data pengajuan.");
        }

        setSubmissions(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengambil data."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSubmissions();
  }, []);

  return (
    <div
      className="min-h-screen bg-[#F2F2F2]"
      style={{ fontFamily: "'Poppins', 'Inter', sans-serif" }}
    >
      <HomeNavbar />

      <main className="flex flex-col gap-8 px-5 py-8 sm:px-8 lg:flex-row lg:px-16">
        {/* SIDEBAR */}
        <AccountSidebar user={user} active="pengajuanSaya" />

        {/* KONTEN */}
        <div className="min-w-0 flex-1">
          <div className="mb-8">
            <h1 className="text-[22px] font-bold text-gray-900">
              Pengajuan Saya
            </h1>
            <p className="mt-1 text-[13px] text-gray-600">
              Pantau status pengajuan event yang sudah kamu kirim.
            </p>
          </div>

          {loading ? (
            <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
              Memuat pengajuan...
            </div>
          ) : error ? (
            <div className="rounded-xl bg-white p-8 text-center shadow-sm">
              <p className="text-red-600">{error}</p>
              {needsLogin && (
                <Link
                  href="/auth/login"
                  className="mt-4 inline-block rounded-lg bg-purple-700 px-5 py-2 text-sm font-semibold text-white hover:bg-purple-800"
                >
                  Masuk
                </Link>
              )}
            </div>
          ) : submissions.length === 0 ? (
            <div className="rounded-xl bg-white p-10 text-center shadow-sm">
              <h2 className="text-lg font-semibold text-gray-800">
                Belum ada pengajuan event
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Pengajuan event yang kamu kirim akan muncul di sini.
              </p>
              <Link
                href="/buat-event"
                className="mt-5 inline-block rounded-lg bg-purple-700 px-5 py-3 text-sm font-semibold text-white hover:bg-purple-800"
              >
                Buat Pengajuan Event
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {submissions.map((item) => {
                const status = STATUS[item.status] || {
                  label: item.status,
                  color: "bg-gray-100 text-gray-700",
                };

                const tickets = item.event_submission_ticket_types ?? [];
                const totalQuota = tickets.reduce(
                  (sum, t) => sum + t.quota,
                  0
                );
                const potentialRevenue = tickets.reduce(
                  (sum, t) => sum + t.price * t.quota,
                  0
                );
                const terms = Array.isArray(item.syarat_ketentuan)
                  ? item.syarat_ketentuan
                  : [];

                const isExpanded = expandedId === item.id;
                const detailId = `detail-pengajuan-${item.id}`;
                const reviewed =
                  Boolean(item.reviewed_at) ||
                  !["pending_review", "draft"].includes(item.status);
                const result = RESULT_STEP[item.status];

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm"
                  >
                    {/* RINGKASAN */}
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div>
                        <h2 className="text-lg font-bold text-gray-900">
                          {item.title}
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                          {item.city || "Kota belum diisi"}
                          {item.venue ? ` • ${item.venue}` : ""}
                        </p>
                        <p className="mt-2 text-sm text-gray-500">
                          Tanggal event: {formatDate(item.start_at)}
                        </p>
                      </div>

                      <span
                        className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${status.color}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    {/* ALUR STATUS */}
                    <ol
                      className="mt-5 flex items-start"
                      aria-label="Alur status pengajuan"
                    >
                      {[
                        {
                          label: "Diajukan",
                          date: item.created_at,
                          dot: "bg-purple-600",
                          done: true,
                        },
                        {
                          label: "Ditinjau admin",
                          date: item.reviewed_at,
                          dot: "bg-purple-600",
                          done: reviewed,
                        },
                        {
                          label: result ? result.label : "Hasil review",
                          date: result ? item.reviewed_at : null,
                          dot: result ? result.dot : "bg-gray-300",
                          done: Boolean(result),
                        },
                      ].map((step, index, arr) => (
                        <li
                          key={step.label}
                          className="flex flex-1 flex-col items-center text-center"
                        >
                          <div className="flex w-full items-center">
                            <span
                              className={`h-1 flex-1 ${
                                index === 0
                                  ? "bg-transparent"
                                  : step.done
                                  ? "bg-purple-300"
                                  : "bg-gray-200"
                              }`}
                            />
                            <span
                              className={`h-3.5 w-3.5 shrink-0 rounded-full ${
                                step.done ? step.dot : "bg-gray-300"
                              }`}
                            />
                            <span
                              className={`h-1 flex-1 ${
                                index === arr.length - 1
                                  ? "bg-transparent"
                                  : arr[index + 1].done
                                  ? "bg-purple-300"
                                  : "bg-gray-200"
                              }`}
                            />
                          </div>
                          <p
                            className={`mt-2 text-xs font-semibold ${
                              step.done ? "text-gray-800" : "text-gray-400"
                            }`}
                          >
                            {step.label}
                          </p>
                          {step.done && step.date && (
                            <p className="text-[11px] text-gray-500">
                              {formatDate(step.date)}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>

                    {/* CATATAN ADMIN */}
                    {item.admin_notes && (
                      <div className="mt-5 rounded-lg bg-orange-50 p-4">
                        <h3 className="text-sm font-semibold text-orange-800">
                          Catatan Admin
                        </h3>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-orange-700">
                          {item.admin_notes}
                        </p>
                      </div>
                    )}

                    {/* TOMBOL EDIT PENGAJUAN */}
                    {item.status === "needs_revision" && (
                      <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4">
                        <p className="text-sm font-semibold text-orange-800">
                          Pengajuan perlu diperbaiki
                        </p>

                        <p className="mt-1 text-xs text-orange-700">
                          Silakan perbaiki informasi event sesuai catatan admin, lalu kirim ulang
                          pengajuanmu.
                        </p>

                        <Link
                          href={`/buat-event?edit=${item.id}`}
                          className="mt-3 inline-flex items-center justify-center rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
                        >
                          Edit Pengajuan
                        </Link>
                      </div>
                    )}

                    {/* TOMBOL DETAIL */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : item.id)
                      }
                      aria-expanded={isExpanded}
                      aria-controls={detailId}
                      className="mt-5 text-sm font-semibold text-purple-700 hover:underline"
                    >
                      {isExpanded
                        ? "Sembunyikan detail ▲"
                        : "Lihat detail pengajuan ▼"}
                    </button>

                    {/* DETAIL LENGKAP */}
                    {isExpanded && (
                      <div
                        id={detailId}
                        className="mt-4 space-y-6 border-t border-gray-100 pt-5"
                      >
                        {/* Poster + deskripsi */}
                        <div className="flex flex-col gap-4 sm:flex-row">
                          <img
                            src={
                              item.poster_url ||
                              item.banner_url ||
                              FALLBACK_IMAGE
                            }
                            alt={`Poster ${item.title}`}
                            className="aspect-[1.7/1] w-full rounded-lg object-cover sm:w-[220px] sm:shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-gray-800">
                              Deskripsi
                            </h3>
                            <p className="mt-1 whitespace-pre-line break-words text-sm text-gray-600">
                              {item.description?.trim() ||
                                "Belum ada deskripsi."}
                            </p>
                          </div>
                        </div>

                        {/* Informasi acara */}
                        <div>
                          <h3 className="mb-3 text-sm font-semibold text-gray-800">
                            Informasi Acara
                          </h3>
                          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                            <div>
                              <dt className="text-gray-500">Kategori</dt>
                              <dd className="font-medium text-gray-800">
                                {item.categories?.name || "-"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-gray-500">Mulai</dt>
                              <dd className="font-medium text-gray-800">
                                {formatDateTime(item.start_at)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-gray-500">Selesai</dt>
                              <dd className="font-medium text-gray-800">
                                {item.end_at
                                  ? formatDateTime(item.end_at)
                                  : "-"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-gray-500">Kota</dt>
                              <dd className="font-medium text-gray-800">
                                {item.city || "-"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-gray-500">Tempat</dt>
                              <dd className="font-medium text-gray-800">
                                {item.venue || "-"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-gray-500">
                                Alamat lengkap
                              </dt>
                              <dd className="break-words font-medium text-gray-800">
                                {item.venue_address || "-"}
                              </dd>
                            </div>
                            {item.location_info && (
                              <div className="sm:col-span-2">
                                <dt className="text-gray-500">
                                  Info lokasi
                                </dt>
                                <dd className="whitespace-pre-line break-words font-medium text-gray-800">
                                  {item.location_info}
                                </dd>
                              </div>
                            )}
                          </dl>
                        </div>

                        {/* Tiket */}
                        <div>
                          <h3 className="mb-3 text-sm font-semibold text-gray-800">
                            Tiket yang diajukan
                          </h3>

                          {tickets.length ? (
                            <>
                              <div className="space-y-3">
                                {tickets.map((ticket) => (
                                  <div
                                    key={ticket.id}
                                    className="rounded-lg border border-gray-100 p-3 text-sm"
                                  >
                                    <div className="flex flex-wrap justify-between gap-2">
                                      <span className="font-semibold text-gray-800">
                                        {ticket.name}
                                      </span>
                                      <span className="font-medium text-gray-800">
                                        {formatPrice(ticket.price)}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-gray-600">
                                      Kuota:{" "}
                                      {ticket.quota.toLocaleString("id-ID")}{" "}
                                      tiket
                                    </p>
                                    <p className="text-gray-600">
                                      Penjualan:{" "}
                                      {formatSalePeriod(
                                        ticket.sale_start,
                                        ticket.sale_end
                                      )}
                                    </p>
                                    {ticket.description && (
                                      <p className="mt-1 whitespace-pre-line break-words text-gray-500">
                                        {ticket.description}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>

                              <div className="mt-3 rounded-lg bg-purple-50 p-3 text-sm text-purple-900">
                                <p>
                                  Total kuota:{" "}
                                  <b>
                                    {totalQuota.toLocaleString("id-ID")} tiket
                                  </b>{" "}
                                  dari {tickets.length} jenis tiket
                                </p>
                                <p className="mt-0.5">
                                  Perkiraan pendapatan kotor jika semua
                                  terjual: <b>{formatPrice(potentialRevenue)}</b>
                                </p>
                              </div>
                            </>
                          ) : (
                            <p className="text-sm text-gray-500">
                              Belum ada informasi tiket.
                            </p>
                          )}
                        </div>

                        {/* Syarat & ketentuan */}
                        <div>
                          <h3 className="mb-3 text-sm font-semibold text-gray-800">
                            Syarat & Ketentuan
                          </h3>
                          {terms.length ? (
                            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-600">
                              {terms.map((term, index) => (
                                <li key={index} className="break-words">
                                  {term}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-gray-500">
                              Belum ada syarat dan ketentuan.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <p className="mt-4 text-xs text-gray-400">
                      Diajukan pada {formatDate(item.created_at)}
                      {item.reviewed_at
                        ? ` • Ditinjau pada ${formatDate(item.reviewed_at)}`
                        : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
