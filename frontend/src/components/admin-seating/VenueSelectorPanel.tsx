"use client";

import React from "react";
import { Building2, CheckCircle2, Info, MapPin, Sparkles, Users } from "lucide-react";
import { VenuePresetDefinition, VenueType } from "@/types/seating";
import {
  getVenuesByCity,
  VENUE_TYPE_META,
} from "@/data/venues";

interface VenueSelectorPanelProps {
  city: string;
  selectedVenueId?: string;
  currentVenueName: string;
  currentVenueType: VenueType;
  onSelectVerifiedVenue: (venue: VenuePresetDefinition) => void;
  onSelectCustomVenue: (venueType: VenueType) => void;
}

export default function VenueSelectorPanel({
  city,
  selectedVenueId,
  currentVenueName,
  currentVenueType,
  onSelectVerifiedVenue,
  onSelectCustomVenue,
}: VenueSelectorPanelProps) {
  const cityVenues = getVenuesByCity(city);
  const selectedVenue = cityVenues.find((v) => v.id === selectedVenueId);
  const isCustomMode = !selectedVenueId || selectedVenueId === "custom";

  return (
    <div className="mb-6 rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50/50 via-white to-pink-50/40 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-100 text-[#7C3AED]">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Pilih Venue Konser di {city || "Kota Event"}
            </h3>
            <p className="text-[11px] text-gray-500">
              {cityVenues.length > 0
                ? `${cityVenues.length} venue terverifikasi tersedia. Memilih venue otomatis memuat template denah & alamat.`
                : "Belum ada venue terverifikasi di kota ini. Gunakan Venue Custom di bawah."}
            </p>
          </div>
        </div>

        <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-purple-800 border border-purple-200">
          {selectedVenue ? selectedVenue.name : currentVenueName || "Venue Custom"}
        </span>
      </div>

      {/* Daftar Card Venue Terverifikasi + Custom */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {cityVenues.map((v) => {
          const isSelected = selectedVenueId === v.id;
          const typeMeta = VENUE_TYPE_META[v.venueType];
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => onSelectVerifiedVenue(v)}
              className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                isSelected
                  ? "border-[#7C3AED] bg-white ring-2 ring-[#7C3AED]/20 shadow-sm"
                  : "border-gray-200 bg-white/90 hover:border-purple-300 hover:bg-white"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold ${typeMeta.badgeColor}`}
                  >
                    {typeMeta.label}
                  </span>
                  {isSelected && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7C3AED]" />
                  )}
                </div>
                <p className="mt-1.5 text-xs font-extrabold text-gray-900 group-hover:text-[#7C3AED]">
                  {v.name}
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] text-gray-500">
                  {v.address}
                </p>
              </div>

              {v.verifiedCapacity ? (
                <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-purple-700">
                  <Users className="h-3 w-3 shrink-0" />
                  <span className="truncate">Ref. venue: {v.verifiedCapacity}</span>
                </p>
              ) : (
                <p className="mt-2 flex items-center gap-1 text-[10px] font-medium text-gray-400">
                  <Users className="h-3 w-3 shrink-0" />
                  <span>Kapasitas venue: Belum terverifikasi</span>
                </p>
              )}
            </button>
          );
        })}

        {/* Opsi Venue Custom (selalu tersedia) */}
        <button
          type="button"
          onClick={() =>
            onSelectCustomVenue(
              currentVenueType === "custom" ? "convention_hall" : currentVenueType
            )
          }
          className={`flex flex-col justify-between rounded-xl border border-dashed p-3 text-left transition cursor-pointer ${
            isCustomMode
              ? "border-[#E91E8C] bg-pink-50/40 ring-2 ring-[#E91E8C]/15"
              : "border-gray-300 bg-white/80 hover:border-[#E91E8C] hover:bg-pink-50/20"
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-md bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-[#E91E8C]">
                <Sparkles className="h-3 w-3" />
                Venue Custom
              </span>
              {isCustomMode && (
                <CheckCircle2 className="h-4 w-4 text-[#E91E8C]" />
              )}
            </div>
            <p className="mt-1.5 text-xs font-extrabold text-gray-900">
              Buat Denah / Venue Sendiri
            </p>
            <p className="mt-1 text-[11px] text-gray-500">
              Gunakan nama gedung sendiri dan atur bentuk denah secara bebas.
            </p>
          </div>
        </button>
      </div>

      {/* Info Detail Venue Terpilih */}
      {selectedVenue && (
        <div className="mt-3 rounded-xl border border-purple-200/80 bg-white p-3.5 text-xs">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <div className="space-y-1">
              <p className="flex items-start gap-1.5 text-gray-700">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E91E8C]" />
                <span>
                  <strong className="text-gray-900">Alamat:</strong>{" "}
                  {selectedVenue.address}
                </span>
              </p>
              <p className="flex items-start gap-1.5 text-gray-700">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C3AED]" />
                <span>
                  <strong className="text-gray-900">Karakteristik:</strong>{" "}
                  {selectedVenue.characteristics}
                </span>
              </p>
            </div>
            <div className="space-y-1">
              {selectedVenue.tribuneInfo && (
                <p className="text-gray-700">
                  <strong className="text-gray-900">Info Tribun:</strong>{" "}
                  {selectedVenue.tribuneInfo}
                </p>
              )}
              <p className="text-gray-700">
                <strong className="text-gray-900">Referensi Kapasitas Venue:</strong>{" "}
                {selectedVenue.verifiedCapacity ? (
                  <>
                    <span>{selectedVenue.verifiedCapacity}</span>
                    <span className="mt-0.5 block text-[11px] text-gray-500">
                      Hanya informasi referensi kapasitas tempat — tidak otomatis menjadi jumlah tiket yang dijual. Atur kuota tiket dan kapasitas zona secara terpisah.
                    </span>
                  </>
                ) : (
                  <span className="text-gray-500">
                    Belum terverifikasi (atur kapasitas zona &amp; kuota tiket sesuai kondisi acara).
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
