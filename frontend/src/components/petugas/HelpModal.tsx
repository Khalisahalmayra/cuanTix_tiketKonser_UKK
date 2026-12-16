"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Check, Copy, LifeBuoy, Phone, X } from "lucide-react";

import { HELP_OPTIONS, HelpCategory, PetugasProfile } from "@/types/petugas";

interface HelpModalProps {
  profile: PetugasProfile;
  onClose: () => void;
}

const HELP_GUIDE: Record<HelpCategory, string> = {
  scanner:
    "Pastikan izin kamera browser aktif, pencahayaan area gate cukup, atau gunakan input kode tiket manual di bawah scanner.",
  tiket:
    "Cocokkan kode tiket secara manual pada kolom input, cek nama pemilik tiket, dan arahkan pengunjung ke meja informasi jika status tetap ditolak.",
  keamanan:
    "Segera koordinasikan dengan petugas keamanan terdekat di area gate dan tahan arus masuk sementara bila antrean tidak kondusif.",
  medis:
    "Prioritaskan penanganan darurat di lokasi dan segera hubungi koordinator lapangan serta tim medis venue melalui kontak/HT.",
  lainnya:
    "Catat detail kendala beserta kode tiket atau gate terkait, lalu laporkan langsung kepada koordinator lapangan.",
};

export default function HelpModal({ profile, onClose }: HelpModalProps) {
  const [category, setCategory] = useState<HelpCategory | null>(null);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const selectedOption = HELP_OPTIONS.find((opt) => opt.id === category) ?? null;

  async function handleCopySummary() {
    const summaryLines = [
      `Laporan Petugas CuanTix`,
      `Petugas: ${profile.name}`,
      `Gate: ${profile.gate}`,
      `Shift: ${profile.shiftName} (${profile.shiftStart} - ${profile.shiftEnd})`,
      `Kendala: ${selectedOption ? selectedOption.label : "Belum dipilih"}`,
      note.trim() ? `Catatan: ${note.trim()}` : null,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(summaryLines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pusat bantuan petugas"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[20px] bg-white p-5 shadow-2xl"
      >
        <button
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
            style={{
              background: "linear-gradient(135deg,#E91E8C 0%,#4C1D95 100%)",
            }}
          >
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Bantuan Lapangan Petugas
            </h3>
            <p className="text-xs text-gray-500">
              {profile.gate} · {profile.name}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Pelaporan bantuan langsung ke sistem server belum tersedia saat ini.
            Pilih jenis kendala di bawah untuk melihat langkah penanganan atau
            hubungi koordinator lapangan secara langsung.
          </span>
        </div>

        <p className="mb-2 mt-4 text-sm font-semibold text-gray-900">
          Pilih jenis kendala
        </p>
        <div className="space-y-2">
          {HELP_OPTIONS.map((opt) => {
            const selected = category === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategory(opt.id)}
                className={`w-full rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                  selected
                    ? "border-[#E91E8C] bg-[#FDF0F8]"
                    : "border-gray-200 hover:border-[#7C3AED]"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  {opt.label}
                  {opt.urgent && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-600">
                      Darurat
                    </span>
                  )}
                </span>
                <span className="block text-xs text-gray-500">{opt.desc}</span>
              </button>
            );
          })}
        </div>

        {category && (
          <div className="mt-3 rounded-xl border border-purple-100 bg-[#F8F5FC] p-3 text-xs leading-relaxed text-[#24192D]">
            <p className="font-semibold text-[#7C3AED]">Tindakan disarankan:</p>
            <p className="mt-1">{HELP_GUIDE[category]}</p>
          </div>
        )}

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={300}
          placeholder="Catatan kendala untuk disalin ke koordinator (opsional)"
          className="mt-3 w-full resize-none rounded-xl border-2 border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
        />

        {!profile.coordinatorPhone && (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Nomor telepon koordinator belum tercantum di profil Anda. Silakan
            koordinasi langsung melalui HT atau grup operasional acara.
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleCopySummary}
            className="flex flex-1 items-center justify-center gap-2 rounded-full border border-purple-200 bg-[#F8F5FC] py-3 text-sm font-semibold text-[#7C3AED] transition-colors hover:bg-purple-100/70"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Detail Disalin
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Salin Detail Kendala
              </>
            )}
          </button>

          {profile.coordinatorPhone ? (
            <a
              href={`tel:${profile.coordinatorPhone}`}
              className="flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90"
              style={{
                background: "linear-gradient(90deg,#E91E8C 0%,#4C1D95 100%)",
              }}
            >
              <Phone className="h-4 w-4" />
              Telepon Koordinator
            </a>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-full py-3 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90"
              style={{
                background: "linear-gradient(90deg,#E91E8C 0%,#4C1D95 100%)",
              }}
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
