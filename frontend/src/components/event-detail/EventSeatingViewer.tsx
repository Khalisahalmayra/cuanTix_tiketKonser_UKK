/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useMemo, useState } from "react";
import { Armchair, Footprints, Info, ZoomIn, X } from "lucide-react";
import {
  BookedSeatRecord,
  SelectedSeatItem,
  SeatingLayout,
  SeatingZone,
} from "@/types/seating";
import { getVenueById, VENUE_TYPE_META } from "@/data/venues";
import { resolveStagePosition, resolveVenueType } from "@/utils/seating";
import VenueMapCanvas from "@/components/seating/VenueMapCanvas";
import SeatGridPicker from "@/components/seating/SeatGridPicker";

export type { SeatingZone, SeatingLayout };

interface EventSeatingViewerProps {
  seatingLayout?: SeatingLayout | null;
  denahUrl?: string | null;
  eventTitle?: string;
  highlightedTicketName?: string | null;
  onSelectTicketName?: (ticketName: string) => void;
  bookedSeats?: BookedSeatRecord[];
  selectedSeats?: SelectedSeatItem[];
  interactiveSeats?: boolean;
  maxSelectableSeats?: number;
  onToggleSeat?: (seat: SelectedSeatItem) => void;
  showSeatInspect?: boolean;
}

export default function EventSeatingViewer({
  seatingLayout,
  denahUrl,
  eventTitle = "Event",
  highlightedTicketName,
  onSelectTicketName,
  bookedSeats = [],
  selectedSeats = [],
  interactiveSeats = false,
  maxSelectableSeats = 4,
  onToggleSeat,
  showSeatInspect = true,
}: EventSeatingViewerProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inspectedZoneId, setInspectedZoneId] = useState<string | null>(null);

  // 1. Cek apakah ada denah gambar kustom (bukan data URL svg internal)
  const customImageUrl =
    seatingLayout?.image_url ||
    (denahUrl && !denahUrl.startsWith("data:") ? denahUrl : null);

  const zones = useMemo(
    () => (Array.isArray(seatingLayout?.zones) ? seatingLayout.zones : []),
    [seatingLayout]
  );
  const hasZones = zones.length > 0;

  const venueType = resolveVenueType(seatingLayout);
  const stagePosition = resolveStagePosition(seatingLayout);
  const venueTypeMeta = VENUE_TYPE_META[venueType];
  const refCapacity =
    seatingLayout?.venueMeta?.verifiedCapacity ||
    getVenueById(seatingLayout?.venueId)?.verifiedCapacity ||
    null;

  const isTargetZone = (z: SeatingZone) => {
    if (!highlightedTicketName) return false;
    const target = highlightedTicketName.trim().toLowerCase();
    const zTicket = (z.ticketName || "").trim().toLowerCase();
    const zName = z.name.trim().toLowerCase();
    return zTicket === target || zName === target;
  };

  const highlightedZoneIds = useMemo(() => {
    const ids = zones.filter((z) => isTargetZone(z)).map((z) => z.id);
    if (inspectedZoneId && !ids.includes(inspectedZoneId)) {
      ids.push(inspectedZoneId);
    }
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, highlightedTicketName, inspectedZoneId]);

  const inspectedZone = useMemo(() => {
    if (inspectedZoneId) {
      const found = zones.find((z) => z.id === inspectedZoneId);
      if (
        found &&
        (!interactiveSeats || !highlightedTicketName || isTargetZone(found))
      ) {
        return found;
      }
    }
    if (interactiveSeats && highlightedTicketName) {
      const matchedSeated = zones.find(
        (z) => isTargetZone(z) && z.type === "seated" && z.isNumbered !== false
      );
      if (matchedSeated) return matchedSeated;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspectedZoneId, zones, interactiveSeats, highlightedTicketName]);

  // Jika tidak ada denah gambar maupun zona SVG
  if (!customImageUrl && !hasZones) {
    return (
      <p className="text-[15px] text-gray-600">
        Pilih kategori tiket yang tersedia di panel sebelah kanan.
      </p>
    );
  }

  // A. RENDER JIKA CUSTOM IMAGE TERSEDIA
  if (customImageUrl) {
    return (
      <div className="space-y-3">
        <div className="group relative overflow-hidden rounded-xl border border-gray-200 bg-slate-50 p-2 shadow-xs transition hover:shadow-md">
          <img
            src={customImageUrl}
            alt={`Denah venue ${eventTitle}`}
            className="mx-auto max-h-[460px] w-full cursor-pointer object-contain transition duration-200 group-hover:scale-[1.01]"
            onClick={() => setIsModalOpen(true)}
          />
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="absolute bottom-4 right-4 flex cursor-pointer items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white shadow backdrop-blur-xs transition hover:bg-black/85"
          >
            <ZoomIn className="h-3.5 w-3.5" />
            <span>Perbesar Denah</span>
          </button>
        </div>

        {isModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
            onClick={() => setIsModalOpen(false)}
          >
            <div
              className="relative max-h-[90vh] max-w-4xl overflow-auto rounded-2xl bg-white p-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="absolute right-3 top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-900/70 text-white transition hover:bg-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={customImageUrl}
                alt={`Denah venue ${eventTitle}`}
                className="max-h-[85vh] w-auto object-contain"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // B. RENDER DENAH VENUE REALISTIS + KURSI INDIVIDUAL
  const handleZoneClick = (z: SeatingZone) => {
    const targetTicket = z.ticketName || z.name;
    if (targetTicket && onSelectTicketName) {
      onSelectTicketName(targetTicket);
    }
    if (showSeatInspect) {
      setInspectedZoneId((prev) =>
        interactiveSeats ? z.id : prev === z.id ? null : z.id
      );
    }
  };

  const hasSeatedZones = zones.some((z) => z.type === "seated");
  const hasStandingZones = zones.some((z) => z.type !== "seated");

  return (
    <div className="space-y-4">
      {/* Header Info Karakteristik Venue */}
      {(seatingLayout?.venueName || venueType !== "custom") && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-100 bg-purple-50/40 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${venueTypeMeta.badgeColor}`}
            >
              {venueTypeMeta.label}
            </span>
            {seatingLayout?.venueName && (
              <span className="font-bold text-gray-900">
                {seatingLayout.venueName}
              </span>
            )}
            {refCapacity && (
              <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-purple-700 border border-purple-200">
                Ref. Venue: {refCapacity}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-gray-600">
            {hasStandingZones && (
              <span className="flex items-center gap-1">
                <Footprints className="h-3.5 w-3.5 text-[#E91E8C]" />
                Standing
              </span>
            )}
            {hasSeatedZones && (
              <span className="flex items-center gap-1">
                <Armchair className="h-3.5 w-3.5 text-[#7C3AED]" />
                Seated
              </span>
            )}
          </div>
        </div>
      )}

      {/* Container SVG Denah Panggung */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-2 shadow-inner">
        <VenueMapCanvas
          zones={zones}
          venueId={seatingLayout?.venueId}
          venueType={venueType}
          stagePosition={stagePosition}
          stageLabel={seatingLayout?.stageLabel || "PANGGUNG / STAGE"}
          hasCatwalk={Boolean(seatingLayout?.hasCatwalk)}
          highlightedZoneIds={highlightedZoneIds}
          bookedSeats={bookedSeats}
          selectedSeats={selectedSeats}
          onZoneClick={handleZoneClick}
        />

        {/* Petunjuk Interaksi */}
        <div className="pointer-events-none absolute bottom-2.5 right-3 flex items-center gap-1.5 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-medium text-slate-300 backdrop-blur-xs">
          <Info className="h-3 w-3 text-purple-400" />
          <span>
            {interactiveSeats
              ? "Klik zona untuk melihat tiket & pilih kursi"
              : "Klik zona untuk melihat detail kategori & kursi"}
          </span>
        </div>
      </div>

      {/* Panel Susunan Kursi Individual (Muncul saat Zona Seated Diklik / Dipilih) */}
      {showSeatInspect && inspectedZone && (
        <SeatGridPicker
          zone={inspectedZone}
          bookedSeats={bookedSeats}
          selectedSeats={selectedSeats}
          maxSelectable={maxSelectableSeats}
          readOnly={!interactiveSeats || inspectedZone.isNumbered === false}
          onToggleSeat={onToggleSeat}
          onClose={() => setInspectedZoneId(null)}
        />
      )}

      {/* Legend Kategori, Tipe Zona & Warna */}
      <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3.5">
        <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-gray-500">
          Keterangan Zona & Kategori
        </p>
        <div className="flex flex-wrap gap-2">
          {zones.map((z) => {
            const isHighlighted = highlightedZoneIds.includes(z.id);
            const zoneColor = z.color || "#7C3AED";
            const isSeated = z.type === "seated";

            return (
              <button
                key={z.id}
                type="button"
                onClick={() => handleZoneClick(z)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  isHighlighted
                    ? "border-purple-400 bg-purple-50 text-purple-900 shadow-xs ring-2 ring-purple-200"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                  style={{ backgroundColor: zoneColor }}
                />
                <span className="font-bold">{z.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    isSeated
                      ? "bg-purple-100 text-purple-700"
                      : "bg-pink-100 text-pink-700"
                  }`}
                >
                  {isSeated ? "Seated" : "Standing"}
                </span>
                {z.ticketName && z.ticketName !== z.name && (
                  <span className="text-[11px] font-medium text-gray-500">
                    ({z.ticketName})
                  </span>
                )}
                {z.capacity ? (
                  <span className="rounded bg-gray-100 px-1 py-0.5 text-[10px] text-gray-500">
                    {z.capacity} kuota zona
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
