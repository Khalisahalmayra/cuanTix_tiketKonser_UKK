"use client";

import React from "react";
import { Compass, LayoutGrid } from "lucide-react";
import { StagePosition, VenueType } from "@/types/seating";
import { VENUE_TYPE_META } from "@/data/venues";

interface StageConfigBarProps {
  venueType: VenueType;
  onChangeVenueType: (type: VenueType) => void;
  stagePosition: StagePosition;
  onChangeStagePosition: (pos: StagePosition) => void;
  stageLabel: string;
  onChangeStageLabel: (label: string) => void;
  hasCatwalk: boolean;
  onToggleCatwalk: (val: boolean) => void;
}

const VENUE_TYPES: Array<{ id: VenueType; label: string }> = [
  { id: "stadium", label: "Stadion" },
  { id: "indoor_arena", label: "Indoor Arena" },
  { id: "convention_hall", label: "Convention Hall" },
  { id: "auditorium", label: "Auditorium" },
  { id: "outdoor_festival", label: "Outdoor Festival" },
  { id: "custom", label: "Custom" },
];

const STAGE_POSITIONS: Array<{ id: StagePosition; label: string }> = [
  { id: "top", label: "Atas (Utara)" },
  { id: "bottom", label: "Bawah (Selatan)" },
  { id: "left", label: "Kiri (Barat)" },
  { id: "right", label: "Kanan (Timur)" },
];

export default function StageConfigBar({
  venueType,
  onChangeVenueType,
  stagePosition,
  onChangeStagePosition,
  stageLabel,
  onChangeStageLabel,
  hasCatwalk,
  onToggleCatwalk,
}: StageConfigBarProps) {
  return (
    <div className="mb-5 space-y-3 rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5">
      {/* Baris 1: Jenis Layout Venue */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
          <LayoutGrid className="h-3.5 w-3.5 text-[#7C3AED]" />
          Jenis Arsitektur Venue:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {VENUE_TYPES.map((vt) => (
            <button
              key={vt.id}
              type="button"
              onClick={() => onChangeVenueType(vt.id)}
              title={VENUE_TYPE_META[vt.id].description}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                venueType === vt.id
                  ? "bg-gradient-to-r from-[#7C3AED] to-[#E91E8C] text-white shadow-xs"
                  : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              {vt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Baris 2: Posisi Panggung + Label + Catwalk */}
      <div className="grid grid-cols-1 gap-3 border-t border-gray-200/80 pt-3 sm:grid-cols-12 sm:items-center">
        <div className="flex flex-wrap items-center gap-1.5 sm:col-span-6">
          <span className="mr-1 flex items-center gap-1 text-[11px] font-bold text-gray-700">
            <Compass className="h-3.5 w-3.5 text-[#E91E8C]" />
            Posisi Panggung:
          </span>
          {STAGE_POSITIONS.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => onChangeStagePosition(sp.id)}
              className={`rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                stagePosition === sp.id
                  ? "bg-slate-900 text-white"
                  : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              {sp.label}
            </button>
          ))}
        </div>

        <div className="sm:col-span-4">
          <input
            type="text"
            value={stageLabel}
            onChange={(e) => onChangeStageLabel(e.target.value)}
            placeholder="Label Panggung (cth: MAIN STAGE)"
            className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-800 outline-none focus:border-[#7C3AED]"
          />
        </div>

        <div className="flex items-center justify-end sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-gray-700">
            <input
              type="checkbox"
              checked={hasCatwalk}
              onChange={(e) => onToggleCatwalk(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#7C3AED]"
            />
            <span>Catwalk</span>
          </label>
        </div>
      </div>
    </div>
  );
}
