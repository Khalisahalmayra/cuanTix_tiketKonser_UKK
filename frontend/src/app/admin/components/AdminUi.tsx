"use client";

import React from "react";
import { AlertCircle, CheckCircle2, RefreshCw, X } from "lucide-react";

export interface AdminBannerState {
  type: "success" | "error";
  message: string;
}

export function AdminToastBanner({
  banner,
  onDismiss,
}: {
  banner: AdminBannerState | null;
  onDismiss: () => void;
}) {
  if (!banner) return null;

  const isError = banner.type === "error";

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xs ${
        isError
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        )}
        <p className="font-medium break-words">{banner.message}</p>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="shrink-0 rounded-lg p-1 opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function AdminConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Ya, Lanjutkan",
  cancelLabel = "Batal",
  tone = "danger",
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary" | "warning";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  const confirmStyle =
    tone === "danger"
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : tone === "warning"
        ? "bg-amber-500 hover:bg-amber-600 text-white"
        : "text-white hover:opacity-95";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-purple-100 bg-white p-6 shadow-2xl"
      >
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {description}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-bold shadow-xs transition disabled:opacity-60 cursor-pointer ${confirmStyle}`}
            style={
              tone === "primary"
                ? {
                    backgroundImage:
                      "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
                  }
                : undefined
            }
          >
            {loading ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminStatePanel({
  mode,
  title,
  message,
  onRetry,
}: {
  mode: "loading" | "empty" | "error";
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-purple-100 bg-white px-6 py-12 text-center shadow-xs">
      {mode === "loading" ? (
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#7C3AED] border-t-transparent" />
      ) : (
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
            mode === "error"
              ? "bg-rose-50 text-rose-600"
              : "bg-[#F8F5FC] text-[#7C3AED]"
          }`}
        >
          <AlertCircle className="h-6 w-6" />
        </div>
      )}

      {title && (
        <h3 className="mt-3 text-sm font-bold text-slate-900">{title}</h3>
      )}
      <p className="mt-1 max-w-sm text-xs sm:text-sm text-slate-500">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-[#F8F5FC] px-4 py-2 text-xs font-semibold text-[#7C3AED] hover:bg-purple-100 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Muat Ulang</span>
        </button>
      )}
    </div>
  );
}
