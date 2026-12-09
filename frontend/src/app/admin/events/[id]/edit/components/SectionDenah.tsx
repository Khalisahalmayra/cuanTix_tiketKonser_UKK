"use client";

import React from "react";
import {
  SeatingZone,
  StagePosition,
  TicketItem,
  VenuePresetDefinition,
  VenueType,
} from "../types";
import { ZONE_COLORS } from "../constants";
import SeatingMapSection from "@/components/admin-seating/SeatingMapSection";

interface SectionDenahProps {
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
  tickets: TicketItem[];
  customLayoutImage: string | null;
  setCustomLayoutImage: (val: string | null) => void;
  setCustomImageFile: (val: File | null) => void;
  handleCustomImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  addZone: () => void;
  updateZone: (id: string, patch: Partial<SeatingZone>) => void;
  setZoneToDelete: (z: SeatingZone | null) => void;
}

export function SectionDenah({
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
  customLayoutImage,
  setCustomLayoutImage,
  setCustomImageFile,
  handleCustomImageChange,
  addZone,
  updateZone,
  setZoneToDelete,
}: SectionDenahProps) {
  return (
    <SeatingMapSection
      city={city}
      venue={venue}
      venueId={venueId}
      venueType={venueType}
      stagePosition={stagePosition}
      stageLabel={stageLabel}
      hasCatwalk={hasCatwalk}
      onSelectVerifiedVenue={onSelectVerifiedVenue}
      onSelectCustomVenue={onSelectCustomVenue}
      onChangeVenueType={onChangeVenueType}
      onChangeStagePosition={onChangeStagePosition}
      onChangeStageLabel={onChangeStageLabel}
      onToggleCatwalk={onToggleCatwalk}
      selectedZoneId={selectedZoneId}
      setSelectedZoneId={setSelectedZoneId}
      zones={zones}
      tickets={tickets.map((t, idx) => ({
        id: String(t.id ?? `ticket-${idx}`),
        name: t.name,
        quota: Number(t.quota) || 0,
      }))}
      zoneColors={ZONE_COLORS}
      customLayoutImage={customLayoutImage}
      setCustomLayoutImage={setCustomLayoutImage}
      setCustomImageFile={setCustomImageFile}
      handleCustomImageChange={handleCustomImageChange}
      addZone={addZone}
      updateZone={updateZone}
      setZoneToDelete={setZoneToDelete}
    />
  );
}
