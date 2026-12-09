/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import { Eye, Info, Layers, X } from "lucide-react";
import {
  SeatingLayout,
  SeatingZone,
  StagePosition,
  VenuePresetDefinition,
  VenueType,
} from "@/types/seating";
import VenueMapCanvas from "@/components/seating/VenueMapCanvas";
import EventSeatingViewer from "@/components/event-detail/EventSeatingViewer";
import { getVenueById } from "@/data/venues";
import VenueSelectorPanel from "./VenueSelectorPanel";
import StageConfigBar from "./StageConfigBar";
import SeatingZoneEditorPanel, {
  ZoneColorOption,
  ZoneTicketOption,
} from "./SeatingZoneEditorPanel";

interface SeatingMapSectionProps {
  city: string;
  venue: string;
  venueId?: string;
  venueType: VenueType;
  stagePosition: StagePosition;
  stageLabel: string;
  hasCatwalk: boolean;
  onSelectVerifiedVenue: (v: VenuePresetDefinition) => void;
  onSelectCustomVenue: (type: VenueType) => void;
  onChangeVenueType: (type: VenueType) => void;
  onChangeStagePosition: (pos: StagePosition) => void;
  onChangeStageLabel: (label: string) => void;
  onToggleCatwalk: (val: boolean) => void;
  selectedZoneId: string | null;
  setSelectedZoneId: (id: string | null) => void;
  zones: SeatingZone[];
  tickets: ZoneTicketOption[];
  zoneColors: ZoneColorOption[];
  customLayoutImage: string | null;
  setCustomLayoutImage: (val: string | null) => void;
  setCustomImageFile: (val: File | null) => void;
  handleCustomImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  addZone: () => void;
  updateZone: (id: string, patch: Partial<SeatingZone>) => void;
  setZoneToDelete: (z: SeatingZone | null) => void;
}

export default function SeatingMapSection({
  city,
  venue,
  venueId,
  venueType,
  stagePosition,
  stageLabel,
  hasCatwalk,
  onSelectVerifiedVenue,
  onSelectCustomVenue,
  onChangeVenueType,
  onChangeStagePosition,
  onChangeStageLabel,
  onToggleCatwalk,
  selectedZoneId,
  setSelectedZoneId,
  zones,
  tickets,
  zoneColors,
  customLayoutImage,
  setCustomLayoutImage,
  setCustomImageFile,
  handleCustomImageChange,
  addZone,
  updateZone,
  setZoneToDelete,
}: SeatingMapSectionProps) {
  const [showBuyerPreview, setShowBuyerPreview] = useState(false);

  const totalZoneCapacity = zones.reduce(
    (sum, z) => sum + (Number(z.capacity) || 0),
    0
  );
  const totalTicketQuota = tickets.reduce(
    (sum, t) => sum + (Number(t.quota) || 0),
    0
  );

  const matchedVenue = getVenueById(venueId);

  const previewLayout: SeatingLayout = {
    preset: venueType,
    venueId,
    venueName: venue,
    venueType,
    stagePosition,
    stageLabel,
    hasCatwalk,
    zones,
    image_url: customLayoutImage,
    venueMeta: matchedVenue
      ? {
          city: matchedVenue.city,
          address: matchedVenue.address,
          characteristics: matchedVenue.characteristics,
          tribuneInfo: matchedVenue.tribuneInfo,
          verifiedCapacity: matchedVenue.verifiedCapacity,
        }
      : undefined,
  };

  return (
    <section
      id="denah"
      className="scroll-mt-24 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"
    >
      {/* Header Section */}
      <div className="mb-6 flex flex-col gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              4. Pengaturan Denah Venue (Seating Map)
            </h2>
            <p className="text-xs text-gray-500">
              Pilih venue terverifikasi di kota pilihan atau buat denah custom sesuai karakteristik lokasi.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowBuyerPreview(true)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 cursor-pointer sm:self-auto"
          style={{
            background: "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)",
          }}
        >
          <Eye className="h-4 w-4" />
          Lihat Preview Pembeli
        </button>
      </div>

      {/* 1. Pemilih Venue Konser per Kota */}
      <VenueSelectorPanel
        city={city}
        selectedVenueId={venueId}
        currentVenueName={venue}
        currentVenueType={venueType}
        onSelectVerifiedVenue={onSelectVerifiedVenue}
        onSelectCustomVenue={onSelectCustomVenue}
      />

      {/* 2. Konfigurasi Arsitektur & Posisi Panggung */}
      {!customLayoutImage && (
        <StageConfigBar
          venueType={venueType}
          onChangeVenueType={onChangeVenueType}
          stagePosition={stagePosition}
          onChangeStagePosition={onChangeStagePosition}
          stageLabel={stageLabel}
          onChangeStageLabel={onChangeStageLabel}
          hasCatwalk={hasCatwalk}
          onToggleCatwalk={onToggleCatwalk}
        />
      )}

      {/* Keterangan Kapasitas Template vs Kuota Penyelenggara */}
      <div className="mb-5 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="leading-relaxed text-[11px] text-amber-900">
            <strong>Kapasitas &amp; jumlah kursi pada template denah adalah konfigurasi awal</strong>{" "}
            untuk membantu penataan visual, <strong>bukan kapasitas resmi venue</strong> maupun kuota jual otomatis. Sesuaikan kapasitas zona, jumlah baris/kolom kursi, dan kuota tiket (Langkah 3) sesuai kebutuhan acara Anda.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 text-[11px] font-bold">
          <span className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-gray-800">
            Total Zona Denah: {totalZoneCapacity.toLocaleString("id-ID")}
          </span>
          <span className="rounded-lg border border-purple-200 bg-white px-2.5 py-1 text-[#7C3AED]">
            Total Kuota Tiket: {totalTicketQuota.toLocaleString("id-ID")}
          </span>
        </div>
      </div>

      {/* 3. Kanvas Denah + Editor Zona */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="flex items-center justify-between text-xs font-bold text-gray-700">
            <span>Kanvas Interaktif Denah Venue</span>
            <span className="text-[11px] font-normal text-gray-500">
              Klik zona pada denah untuk mengedit detailnya
            </span>
          </div>

          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-2 shadow-inner">
            {customLayoutImage ? (
              <div className="relative h-full w-full">
                <img
                  src={customLayoutImage}
                  alt="Custom Denah"
                  className="h-full w-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCustomLayoutImage(null);
                    setCustomImageFile(null);
                  }}
                  className="absolute right-2 top-2 rounded-lg bg-red-600/90 px-2.5 py-1 text-[10px] font-bold text-white shadow hover:bg-red-700 cursor-pointer"
                >
                  Kembali ke Editor Denah
                </button>
              </div>
            ) : (
              <VenueMapCanvas
                zones={zones}
                venueId={venueId}
                venueType={venueType}
                stagePosition={stagePosition}
                stageLabel={stageLabel || "PANGGUNG / STAGE"}
                hasCatwalk={hasCatwalk}
                selectedZoneId={selectedZoneId}
                onZoneClick={(z) => setSelectedZoneId(z.id)}
              />
            )}
          </div>

          {/* Upload Gambar Denah Kustom */}
          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50/60 p-3 text-xs">
            <div>
              <span className="font-bold text-gray-800">
                Punya gambar denah resmi dari promotor?
              </span>
              <p className="text-[11px] text-gray-500">
                Opsional: Unggah gambar statis (JPG/PNG/WEBP, maks. 2 MB) jika tidak memakai editor interaktif.
              </p>
            </div>
            <label className="cursor-pointer rounded-xl border border-gray-300 bg-white px-3 py-1.5 font-bold text-gray-700 shadow-sm transition hover:bg-gray-100">
              Unggah File
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCustomImageChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Panel Editor Zona */}
        <SeatingZoneEditorPanel
          zones={zones}
          selectedZoneId={selectedZoneId}
          setSelectedZoneId={setSelectedZoneId}
          tickets={tickets}
          zoneColors={zoneColors}
          addZone={addZone}
          updateZone={updateZone}
          setZoneToDelete={setZoneToDelete}
        />
      </div>

      {/* Modal Preview Denah Pembeli */}
      {showBuyerPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShowBuyerPreview(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Pratinjau Tampilan Pembeli — {venue || "Venue Konser"}
                </h3>
                <p className="text-xs text-gray-500">
                  Tampilan denah yang akan dilihat pembeli pada halaman detail event & checkout. Klik zona seated untuk melihat susunan kursinya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuyerPreview(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <EventSeatingViewer
              seatingLayout={previewLayout}
              eventTitle={venue || "Preview Event"}
              showSeatInspect={true}
            />
          </div>
        </div>
      )}
    </section>
  );
}
