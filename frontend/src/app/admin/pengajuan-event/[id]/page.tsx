"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import {
  AdminBannerState,
  AdminConfirmModal,
  AdminStatePanel,
  AdminToastBanner,
} from "../../components/AdminUi";
import {
  SUBMISSION_STATUS_CONFIG,
  formatCurrencyRupiah,
  formatDateTimeIndonesian,
} from "../../utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const API_URL = `${API_BASE}/api/event-submissions`;

function formatWhatsAppNumber(phone: string): string {
  let number = phone.replace(/\D/g, "");

  if (number.startsWith("0")) {
    number = "62" + number.slice(1);
  } else if (number.startsWith("8")) {
    number = "62" + number;
  }

  return number;
}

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
  city: string | null;
  venue: string | null;
  venue_address: string | null;
  location_info: string | null;
  poster_url: string | null;
  banner_url: string | null;
  start_at: string;
  end_at: string | null;
  seating_layout: {
    notes?: string;
    preset?: string;
  } | null;
  status: string;
  admin_notes: string | null;
  syarat_ketentuan:
    | {
        syarat: string[];
        ketentuan: string[];
      }
    | string[]
    | null;
  users: {
    name: string;
    email: string;
    phone: string | null;
  } | null;
  event_submission_ticket_types: TicketType[];
};

type ReviewAction = "approve" | "needs_revision" | "rejected";

const REVIEW_CONFIRM_COPY: Record<
  ReviewAction,
  {
    title: string;
    description: string;
    confirmLabel: string;
    tone: "primary" | "warning" | "danger";
  }
> = {
  approve: {
    title: "Setujui Pengajuan Event?",
    description: "Event akan disetujui dan siap diproses sesuai alur publikasi.",
    confirmLabel: "Ya, Setujui Event",
    tone: "primary",
  },
  needs_revision: {
    title: "Minta Revisi Pengajuan?",
    description:
      "Pengaju akan diminta memperbaiki detail pengajuan berdasarkan catatan admin yang Anda tulis.",
    confirmLabel: "Ya, Minta Revisi",
    tone: "warning",
  },
  rejected: {
    title: "Tolak Pengajuan Event?",
    description:
      "Pengajuan ini akan ditandai ditolak beserta alasan pada catatan admin.",
    confirmLabel: "Ya, Tolak Pengajuan",
    tone: "danger",
  },
};

export default function DetailPengajuanPage() {
  const params = useParams();
  const id = String(params.id);

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [banner, setBanner] = useState<AdminBannerState | null>(null);
  const [pendingAction, setPendingAction] = useState<ReviewAction | null>(null);

  const requestDetail = useCallback(async (): Promise<Submission> => {
    const res = await fetch(API_URL, {
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Gagal mengambil data pengajuan");
    }

    const result: Submission[] = await res.json();

    const found = Array.isArray(result)
      ? result.find((item) => String(item.id) === id)
      : undefined;

    if (!found) {
      throw new Error("Pengajuan tidak ditemukan");
    }

    return found;
  }, [id]);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const found = await requestDetail();
      setSubmission(found);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, [requestDetail]);

  useEffect(() => {
    let active = true;
    requestDetail()
      .then((found) => {
        if (!active) return;
        setSubmission(found);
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
  }, [requestDetail]);

  const requestReview = (action: ReviewAction) => {
    if (!submission) return;
    setActionMessage("");

    if (action !== "approve" && !adminNotes.trim()) {
      setActionMessage("Catatan admin wajib diisi.");
      return;
    }

    setPendingAction(action);
  };

  const executeReview = async () => {
    if (!submission || !pendingAction) return;

    try {
      setActionLoading(true);
      setActionMessage("");
      setBanner(null);

      const endpoint =
        pendingAction === "approve"
          ? `${API_URL}/${submission.id}/approve`
          : `${API_URL}/${submission.id}/review`;

      const body =
        pendingAction === "approve"
          ? undefined
          : JSON.stringify({
              status: pendingAction,
              admin_notes: adminNotes,
            });

      const res = await fetch(endpoint, {
        method: "PATCH",
        credentials: "include",
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body } : {}),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || "Gagal memproses pengajuan");
      }

      setPendingAction(null);
      setBanner({
        type: "success",
        message: result.message || "Pengajuan berhasil diproses.",
      });
      await fetchDetail();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setActionMessage(msg);
      setBanner({ type: "error", message: msg });
      setPendingAction(null);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <div className="rounded-2xl border border-purple-100/80 bg-white shadow-sm">
          <AdminStatePanel mode="loading" message="Memuat detail pengajuan..." />
        </div>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Link
          href="/admin/pengajuan-event"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7C3AED] hover:text-[#6D28D9]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Pengajuan Event
        </Link>
        <div className="rounded-2xl border border-purple-100/80 bg-white shadow-sm">
          <AdminStatePanel
            mode="error"
            title="Gagal memuat detail"
            message={error || "Pengajuan tidak ditemukan"}
            onRetry={() => void fetchDetail()}
          />
        </div>
      </div>
    );
  }

  const statusCfg =
    SUBMISSION_STATUS_CONFIG[submission.status] ?? {
      label: submission.status,
      badgeClass: "bg-slate-50 text-slate-600 border-slate-200/80",
      dotClass: "bg-slate-400",
    };

  const confirmCopy = pendingAction ? REVIEW_CONFIRM_COPY[pendingAction] : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/pengajuan-event"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#7C3AED] hover:text-[#6D28D9]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Pengajuan Event
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Detail Pengajuan
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Periksa informasi event sebelum melakukan review.
            </p>
          </div>

          <span
            className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusCfg.badgeClass}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusCfg.dotClass}`} />
            {statusCfg.label}
          </span>
        </div>
      </div>

      <AdminToastBanner banner={banner} onDismiss={() => setBanner(null)} />

      {submission.banner_url && (
        <div className="overflow-hidden rounded-2xl border border-purple-100/80 bg-white shadow-sm">
          <img
            src={submission.banner_url}
            alt={submission.title}
            className="max-h-96 w-full object-cover"
          />
        </div>
      )}

      <div className="space-y-6">
        {/* Informasi Event */}
        <section className="rounded-2xl border border-purple-100/80 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-slate-900">
            Informasi Event
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Nama Event
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {submission.title}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Deskripsi
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                {submission.description || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Kota
              </p>
              <p className="mt-1 text-sm text-slate-900">
                {submission.city || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Venue
              </p>
              <p className="mt-1 text-sm text-slate-900">
                {submission.venue || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Alamat Venue
              </p>
              <p className="mt-1 text-sm text-slate-900">
                {submission.venue_address || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Informasi Lokasi
              </p>
              <p className="mt-1 text-sm text-slate-900">
                {submission.location_info || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Mulai Event
              </p>
              <p className="mt-1 text-sm text-slate-900">
                {formatDateTimeIndonesian(submission.start_at)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Selesai Event
              </p>
              <p className="mt-1 text-sm text-slate-900">
                {formatDateTimeIndonesian(submission.end_at)}
              </p>
            </div>
          </div>
        </section>

        {/* Syarat & Ketentuan */}
        <section className="rounded-2xl border border-purple-100/80 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-slate-900">
            Syarat & Ketentuan
          </h2>

          {(() => {
            const data = submission.syarat_ketentuan;

            const syarat = Array.isArray(data) ? [] : data?.syarat || [];
            const ketentuan = Array.isArray(data)
              ? data
              : data?.ketentuan || [];

            const renderList = (items: string[], emptyText: string) =>
              items.length > 0 ? (
                <ol className="list-decimal space-y-2.5 pl-5 text-sm text-slate-700">
                  {items.map((item, index) => (
                    <li key={index} className="pl-1">
                      {item}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-slate-500">{emptyText}</p>
              );

            return (
              <div className="space-y-6">
                <div>
                  <h3 className="mb-2.5 text-sm font-semibold text-slate-900">
                    Syarat
                  </h3>
                  {renderList(syarat, "Belum ada syarat yang ditambahkan.")}
                </div>

                <div className="border-t border-slate-100" />

                <div>
                  <h3 className="mb-2.5 text-sm font-semibold text-slate-900">
                    Ketentuan
                  </h3>
                  {renderList(
                    ketentuan,
                    "Belum ada ketentuan yang ditambahkan."
                  )}
                </div>
              </div>
            );
          })()}
        </section>

        {/* Informasi Pengaju */}
        <section className="rounded-2xl border border-purple-100/80 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-slate-900">
            Informasi Pengaju
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Nama Pengaju
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {submission.users?.name || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Email
              </p>
              <p className="mt-1 text-sm text-slate-700">
                {submission.users?.email || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Nomor WhatsApp
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {submission.users?.phone || "Nomor belum ditambahkan"}
              </p>
            </div>
          </div>

          {submission.users?.phone &&
            formatWhatsAppNumber(submission.users.phone) && (
              <div className="mt-5">
                <a
                  href={`https://wa.me/${formatWhatsAppNumber(
                    submission.users.phone
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  Hubungi via WhatsApp
                </a>
              </div>
            )}
        </section>

        {/* Jenis Tiket */}
        <section className="rounded-2xl border border-purple-100/80 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-slate-900">Jenis Tiket</h2>

          {submission.event_submission_ticket_types?.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {submission.event_submission_ticket_types.map((ticket) => (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-purple-100 bg-[#F8F5FC]/50 p-4"
                >
                  <h3 className="font-semibold text-slate-900">
                    {ticket.name}
                  </h3>

                  <p className="mt-1.5 text-base font-bold text-[#7C3AED]">
                    {formatCurrencyRupiah(ticket.price)}
                  </p>

                  <p className="mt-1 text-xs font-medium text-slate-600">
                    Kuota: {ticket.quota} tiket
                  </p>

                  <p className="mt-2 text-xs text-slate-500">
                    Penjualan mulai: {formatDateTimeIndonesian(ticket.sale_start)}
                  </p>

                  <p className="text-xs text-slate-500">
                    Penjualan berakhir: {formatDateTimeIndonesian(ticket.sale_end)}
                  </p>

                  <p className="mt-2 text-xs text-slate-700">
                    {ticket.description || "-"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Belum ada jenis tiket.</p>
          )}
        </section>

        {/* Denah & Pengaturan Tempat Duduk */}
        <section className="rounded-2xl border border-purple-100/80 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-slate-900">
            Denah & Pengaturan Tempat Duduk
          </h2>

          {submission.seating_layout ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Preset Denah
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {submission.seating_layout.preset === "festival_standing"
                    ? "Festival Standing"
                    : submission.seating_layout.preset || "-"}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Catatan Denah
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-900">
                  {submission.seating_layout.notes || "-"}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Belum ada pengaturan denah dan tempat duduk.
            </p>
          )}
        </section>

        {/* Review Pengajuan */}
        <section className="rounded-2xl border border-purple-100/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Review Pengajuan
          </h2>

          <p className="mb-4 text-sm text-slate-500">
            Status saat ini:{" "}
            <span className="font-semibold text-[#7C3AED]">
              {statusCfg.label}
            </span>
          </p>

          {submission.admin_notes && (
            <div className="mb-5 rounded-xl border border-purple-100 bg-[#F8F5FC] p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Catatan review sebelumnya
              </p>
              <p className="whitespace-pre-line text-sm text-slate-700">
                {submission.admin_notes}
              </p>
            </div>
          )}

          {submission.status === "pending_review" ? (
            <>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Catatan Admin
              </label>

              <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Tulis catatan jika ingin meminta revisi atau menolak pengajuan..."
                rows={4}
                className="mb-4 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-800 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
              />

              {actionMessage && (
                <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {actionMessage}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => requestReview("approve")}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {actionLoading ? "Memproses..." : "Setujui Event"}
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => requestReview("needs_revision")}
                  className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-600 disabled:opacity-50"
                >
                  {actionLoading ? "Memproses..." : "Minta Revisi"}
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => requestReview("rejected")}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {actionLoading ? "Memproses..." : "Tolak Pengajuan"}
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">
              Pengajuan ini sudah diproses dan tidak tersedia untuk review
              ulang melalui halaman ini.
            </p>
          )}
        </section>
      </div>

      <AdminConfirmModal
        open={Boolean(pendingAction)}
        title={confirmCopy?.title ?? ""}
        description={confirmCopy?.description ?? ""}
        confirmLabel={confirmCopy?.confirmLabel}
        tone={confirmCopy?.tone ?? "primary"}
        loading={actionLoading}
        onConfirm={() => void executeReview()}
        onCancel={() => {
          if (!actionLoading) setPendingAction(null);
        }}
      />
    </div>
  );
}
