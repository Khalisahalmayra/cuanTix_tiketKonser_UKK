"use client";

import React, { useId } from "react";
import {
  BookedSeatRecord,
  SelectedSeatItem,
  SeatingZone,
  StagePosition,
  VenueType,
} from "@/types/seating";
import {
  formatSeatCode,
  getArchitectureGroupTransform,
  getBalconyInsetPath,
  getStageLayerCoords,
  getZonePath,
  isSeatBooked,
  mapArchitecturePoint,
} from "@/utils/seating";

interface VenueMapCanvasProps {
  zones: SeatingZone[];
  venueId?: string;
  venueType?: VenueType;
  stagePosition?: StagePosition;
  stageLabel?: string;
  hasCatwalk?: boolean;
  selectedZoneId?: string | null;
  highlightedZoneIds?: string[];
  bookedSeats?: BookedSeatRecord[];
  selectedSeats?: SelectedSeatItem[];
  onZoneClick?: (zone: SeatingZone) => void;
  showSeatGridInSvg?: boolean;
  className?: string;
}

function getArchLabelPos(
  px: number,
  py: number,
  stagePosition: StagePosition,
  degTopBottom: number,
  degLeftRight: number
) {
  const p = mapArchitecturePoint(px, py, stagePosition);
  const angle =
    stagePosition === "left" || stagePosition === "right"
      ? degLeftRight
      : degTopBottom;
  const transform = angle ? `rotate(${angle} ${p.x} ${p.y})` : undefined;
  return { p, transform };
}

function VenueArchitectureLayer({
  venueId,
  venueType,
  stagePosition,
}: {
  venueId?: string;
  venueType: VenueType;
  stagePosition: StagePosition;
}) {
  const archTransform = getArchitectureGroupTransform(stagePosition);

  // 1. Arsitektur Khusus berdasarkan Venue ID
  if (venueId === "dps-ardha-chandra") {
    return (
      <g opacity="0.92" pointerEvents="none" transform={archTransform}>
        {/* Amfiteater Terbuka Setengah Lingkaran */}
        <path
          d="M 52 96 L 748 96 A 352 385 0 0 1 48 96 Z"
          fill="#0B1726"
          stroke="#F59E0B"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 105 112 Q 400 325 695 112"
          fill="none"
          stroke="#334155"
          strokeWidth="1.5"
          strokeDasharray="6 5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 62 185 Q 400 475 738 185"
          fill="none"
          stroke="#334155"
          strokeWidth="1.5"
          strokeDasharray="6 5"
          vectorEffect="non-scaling-stroke"
        />
        {/* Jalur tangga radial amfiteater */}
        <line x1="330" y1="120" x2="220" y2="455" stroke="#475569" strokeOpacity="0.4" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <line x1="470" y1="120" x2="580" y2="455" stroke="#475569" strokeOpacity="0.4" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </g>
    );
  }

  if (venueId === "yog-gsp-ugm") {
    const barat = getArchLabelPos(64, 232, stagePosition, -90, 0);
    const timur = getArchLabelPos(736, 232, stagePosition, 90, 0);
    const selatan = getArchLabelPos(
      400,
      476,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return (
      <g opacity="0.92" pointerEvents="none">
        <g transform={archTransform}>
          {/* Aula Utama GSP UGM (Bentuk U: Lantai Tengah + Tribun 3 Sisi) */}
          <rect
            x="50"
            y="16"
            width="700"
            height="468"
            rx="18"
            fill="#0F172A"
            stroke="#4338CA"
            strokeOpacity="0.55"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
          {/* Area Lantai Tengah Datar */}
          <rect
            x="232"
            y="110"
            width="336"
            height="232"
            rx="12"
            fill="#1E1B4B"
            fillOpacity="0.22"
            stroke="#6366F1"
            strokeOpacity="0.3"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        {/* Penanda Sisi Tribun Permanen (Barat, Timur, Selatan) */}
        <text x={barat.p.x} y={barat.p.y} fontSize="8" fontWeight="800" fill="#94A3B8" transform={barat.transform} textAnchor="middle">
          TRIBUN BARAT
        </text>
        <text x={timur.p.x} y={timur.p.y} fontSize="8" fontWeight="800" fill="#94A3B8" transform={timur.transform} textAnchor="middle">
          TRIBUN TIMUR
        </text>
        <text x={selatan.p.x} y={selatan.p.y} fontSize="8" fontWeight="800" fill="#94A3B8" transform={selatan.transform} textAnchor="middle">
          TRIBUN SELATAN
        </text>
      </g>
    );
  }

  if (venueId === "dpk-balairung-ui") {
    return (
      <g opacity="0.92" pointerEvents="none" transform={archTransform}>
        {/* Kerangka Tapal Kuda / Setengah Lingkaran Balairung UI */}
        <path
          d="M 55 28 L 745 28 L 745 245 Q 745 486 400 486 Q 55 486 55 245 Z"
          fill="#0B1324"
          stroke="#7C3AED"
          strokeOpacity="0.5"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 80 120 L 80 245 Q 80 462 400 462 Q 720 462 720 245 L 720 120"
          fill="none"
          stroke="#334155"
          strokeWidth="1.5"
          strokeDasharray="7 5"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    );
  }

  if (venueId === "jkt-balai-sarbini") {
    return (
      <g opacity="0.92" pointerEvents="none" transform={archTransform}>
        {/* Kubah & Kipas Balai Sarbini */}
        <path
          d="M 145 20 L 655 20 L 746 476 Q 400 494 54 476 Z"
          fill="#0F172A"
          stroke="#EC4899"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        {/* Garis Sektor Kipas Radial */}
        <line x1="300" y1="96" x2="215" y2="472" stroke="#334155" strokeOpacity="0.5" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <line x1="500" y1="96" x2="585" y2="472" stroke="#334155" strokeOpacity="0.5" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        {/* Garis Tingkat Balkon 1 & 2 */}
        <line x1="95" y1="305" x2="705" y2="305" stroke="#0D9488" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
        <line x1="72" y1="396" x2="728" y2="396" stroke="#10B981" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
      </g>
    );
  }

  if (venueId === "bgr-lmac") {
    const spk1 = mapArchitecturePoint(47, 229, stagePosition);
    const spk2 = mapArchitecturePoint(753, 229, stagePosition);
    const foh = getArchLabelPos(
      400,
      337,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    const ent = getArchLabelPos(
      400,
      479,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return (
      <g opacity="0.92" pointerEvents="none">
        <g transform={archTransform}>
          {/* Kawasan Festival Outdoor Luas LMAC */}
          <rect
            x="26"
            y="14"
            width="748"
            height="472"
            rx="32"
            fill="#05231B"
            fillOpacity="0.38"
            stroke="#10B981"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeDasharray="10 6"
            vectorEffect="non-scaling-stroke"
          />
          {/* Kontur Amfiteater Outdoor Terbuka */}
          <path
            d="M 65 200 Q 400 250 735 200"
            fill="none"
            stroke="#10B981"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M 45 340 Q 400 398 755 340"
            fill="none"
            stroke="#10B981"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          {/* Delay Towers & FOH */}
          <rect x="36" y="218" width="22" height="22" rx="4" fill="#1E293B" stroke="#10B981" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
          <rect x="742" y="218" width="22" height="22" rx="4" fill="#1E293B" stroke="#10B981" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
          <rect x="358" y="330" width="84" height="14" rx="4" fill="#1E293B" stroke="#10B981" strokeOpacity="0.6" vectorEffect="non-scaling-stroke" />
          <rect x="270" y="472" width="260" height="14" rx="4" fill="#0F172A" stroke="#EC4899" vectorEffect="non-scaling-stroke" />
        </g>
        <text x={spk1.x} y={spk1.y + 3} fontSize="6" fontWeight="800" fill="#6EE7B7" textAnchor="middle">SPK</text>
        <text x={spk2.x} y={spk2.y + 3} fontSize="6" fontWeight="800" fill="#6EE7B7" textAnchor="middle">SPK</text>
        <text x={foh.p.x} y={foh.p.y + 3} fontSize="7" fontWeight="800" fill="#6EE7B7" transform={foh.transform} textAnchor="middle">FOH TOWER</text>
        <text x={ent.p.x} y={ent.p.y + 3} fontSize="7.5" fontWeight="800" fill="#F472B6" transform={ent.transform} textAnchor="middle">
          ▲ MAIN FESTIVAL ENTRANCE ▲
        </text>
      </g>
    );
  }

  // 2. Fallback Arsitektur berdasarkan VenueType
  if (venueType === "stadium") {
    return (
      <g opacity="0.85" pointerEvents="none" transform={archTransform}>
        {/* Outer Stadium Bowl */}
        <ellipse
          cx="400"
          cy="255"
          rx="382"
          ry="236"
          fill="#0B1324"
          stroke="#334155"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        <ellipse
          cx="400"
          cy="255"
          rx="362"
          ry="218"
          fill="none"
          stroke="#1E293B"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          vectorEffect="non-scaling-stroke"
        />
        {/* Running track / stadium inner bowl */}
        <rect
          x="228"
          y="96"
          width="344"
          height="248"
          rx="48"
          fill="#064E3B"
          fillOpacity="0.16"
          stroke="#10B981"
          strokeOpacity="0.28"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pitch center markings */}
        <circle
          cx="400"
          cy="220"
          r="34"
          fill="none"
          stroke="#10B981"
          strokeOpacity="0.16"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
        {/* Stadium floodlight corner towers */}
        {[
          [68, 52],
          [732, 52],
          [68, 458],
          [732, 458],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="7" fill="#1E293B" stroke="#7C3AED" strokeOpacity="0.45" vectorEffect="non-scaling-stroke" />
            <circle cx={cx} cy={cy} r="2.5" fill="#C4B5FD" fillOpacity="0.7" />
          </g>
        ))}
      </g>
    );
  }

  if (venueType === "indoor_arena") {
    const foh = getArchLabelPos(
      400,
      341,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return (
      <g opacity="0.9" pointerEvents="none">
        <g transform={archTransform}>
          {/* Arena Octagonal/Rounded Outer Shell */}
          <rect
            x="30"
            y="16"
            width="740"
            height="468"
            rx="90"
            fill="#0B1120"
            stroke="#334155"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
          {/* Upper/Lower Tier divider */}
          <rect
            x="65"
            y="42"
            width="670"
            height="418"
            rx="64"
            fill="none"
            stroke="#1E293B"
            strokeWidth="1.5"
            strokeDasharray="8 5"
            vectorEffect="non-scaling-stroke"
          />
          {/* Arena Floor Boundary */}
          <rect
            x="240"
            y="108"
            width="320"
            height="232"
            rx="20"
            fill="#1E1B4B"
            fillOpacity="0.2"
            stroke="#6366F1"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          {/* FOH Sound Console Marker */}
          <rect
            x="362"
            y="334"
            width="76"
            height="14"
            rx="4"
            fill="#1E293B"
            stroke="#475569"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        <text
          x={foh.p.x}
          y={foh.p.y + 3}
          fontSize="7"
          fontWeight="700"
          fill="#94A3B8"
          transform={foh.transform}
          textAnchor="middle"
        >
          FOH / SOUND
        </text>
      </g>
    );
  }

  if (venueType === "convention_hall") {
    const gateA = getArchLabelPos(52, 250, stagePosition, -90, 0);
    const gateB = getArchLabelPos(748, 250, stagePosition, 90, 0);
    const foh = getArchLabelPos(
      400,
      475,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return (
      <g opacity="0.9" pointerEvents="none">
        <g transform={archTransform}>
          {/* Exhibition Hall Walls */}
          <rect
            x="36"
            y="16"
            width="728"
            height="468"
            rx="14"
            fill="#0F172A"
            stroke="#334155"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
          {/* Subtle Hall Floor Grid */}
          {[160, 280, 400, 520, 640].map((gx) => (
            <line
              key={`gx-${gx}`}
              x1={gx}
              y1={24}
              x2={gx}
              y2={476}
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="4 6"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {/* Entrance Doors */}
          <rect x="36" y="210" width="8" height="80" rx="2" fill="#EC4899" fillOpacity="0.7" />
          <rect x="756" y="210" width="8" height="80" rx="2" fill="#EC4899" fillOpacity="0.7" />
          {/* FOH Console */}
          <rect
            x="355"
            y="468"
            width="90"
            height="14"
            rx="4"
            fill="#1E293B"
            stroke="#475569"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        <text
          x={gateA.p.x}
          y={gateA.p.y}
          fontSize="7.5"
          fontWeight="700"
          fill="#F472B6"
          transform={gateA.transform}
          textAnchor="middle"
        >
          GATE A
        </text>
        <text
          x={gateB.p.x}
          y={gateB.p.y}
          fontSize="7.5"
          fontWeight="700"
          fill="#F472B6"
          transform={gateB.transform}
          textAnchor="middle"
        >
          GATE B
        </text>
        <text
          x={foh.p.x}
          y={foh.p.y + 3}
          fontSize="7"
          fontWeight="700"
          fill="#94A3B8"
          transform={foh.transform}
          textAnchor="middle"
        >
          FOH / MIXER
        </text>
      </g>
    );
  }

  if (venueType === "auditorium") {
    return (
      <g opacity="0.92" pointerEvents="none" transform={archTransform}>
        {/* Acoustic Concert Hall Envelope */}
        <path
          d="M 110 20 L 690 20 L 745 470 Q 400 492 55 470 Z"
          fill="#0F172A"
          stroke="#4C1D95"
          strokeOpacity="0.65"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        {/* Side Acoustic Wall Baffles */}
        <line x1="88" y1="110" x2="72" y2="450" stroke="#312E81" strokeWidth="2" strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />
        <line x1="712" y1="110" x2="728" y2="450" stroke="#312E81" strokeWidth="2" strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />
        {/* Proscenium Stage Apron Arc */}
        <path
          d="M 170 84 Q 400 108 630 84"
          fill="none"
          stroke="#EC4899"
          strokeOpacity="0.45"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {/* Balcony Overhang Marker */}
        <line
          x1="96"
          y1="354"
          x2="704"
          y2="354"
          stroke="#0D9488"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    );
  }

  if (venueType === "outdoor_festival") {
    const spk1 = mapArchitecturePoint(110, 215, stagePosition);
    const spk2 = mapArchitecturePoint(690, 215, stagePosition);
    const foh = getArchLabelPos(
      400,
      397,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    const ent = getArchLabelPos(
      400,
      479,
      stagePosition,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return (
      <g opacity="0.9" pointerEvents="none">
        <g transform={archTransform}>
          {/* Open-Air Festival Perimeter */}
          <rect
            x="36"
            y="16"
            width="728"
            height="468"
            rx="26"
            fill="#06281E"
            fillOpacity="0.32"
            stroke="#10B981"
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeDasharray="10 6"
            vectorEffect="non-scaling-stroke"
          />
          {/* Sound Delay Towers */}
          {[
            [110, 215],
            [690, 215],
          ].map(([tx, ty], i) => (
            <rect
              key={i}
              x={tx - 12}
              y={ty - 12}
              width="24"
              height="24"
              rx="4"
              fill="#1E293B"
              stroke="#10B981"
              strokeOpacity="0.5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {/* FOH Sound Tower */}
          <rect
            x="360"
            y="390"
            width="80"
            height="14"
            rx="4"
            fill="#1E293B"
            stroke="#10B981"
            strokeOpacity="0.5"
            vectorEffect="non-scaling-stroke"
          />
          {/* Festival Gates */}
          <rect x="290" y="472" width="220" height="14" rx="4" fill="#0F172A" stroke="#EC4899" vectorEffect="non-scaling-stroke" />
        </g>
        <text x={spk1.x} y={spk1.y + 3} fontSize="6.5" fontWeight="800" fill="#6EE7B7" textAnchor="middle">SPK</text>
        <text x={spk2.x} y={spk2.y + 3} fontSize="6.5" fontWeight="800" fill="#6EE7B7" textAnchor="middle">SPK</text>
        <text x={foh.p.x} y={foh.p.y + 3} fontSize="7" fontWeight="800" fill="#6EE7B7" transform={foh.transform} textAnchor="middle">
          FOH TOWER
        </text>
        <text x={ent.p.x} y={ent.p.y + 3} fontSize="7.5" fontWeight="800" fill="#F472B6" transform={ent.transform} textAnchor="middle">
          ▲ PINTU MASUK FESTIVAL ▲
        </text>
      </g>
    );
  }

  return null;
}

function StageLayer({
  stagePosition,
  stageLabel,
  hasCatwalk,
  glowId,
}: {
  stagePosition: StagePosition;
  stageLabel: string;
  hasCatwalk?: boolean;
  glowId: string;
}) {
  const coords = getStageLayerCoords(stagePosition);
  return (
    <g pointerEvents="none">
      <path d={coords.glowPath} fill={`url(#${glowId})`} opacity={stagePosition === "top" ? undefined : "0.5"} />
      {hasCatwalk && (
        <rect
          x={coords.catwalk.x}
          y={coords.catwalk.y}
          width={coords.catwalk.width}
          height={coords.catwalk.height}
          rx="6"
          fill="#1E293B"
          stroke="#E91E8C"
          strokeWidth="1.5"
        />
      )}
      <rect
        x={coords.stage.x}
        y={coords.stage.y}
        width={coords.stage.width}
        height={coords.stage.height}
        rx="10"
        fill="#1E293B"
        stroke="#7C3AED"
        strokeWidth="2.5"
      />
      <text
        x={coords.text.x}
        y={coords.text.y}
        transform={coords.text.transform}
        fontFamily="sans-serif"
        fontSize={coords.text.fontSize}
        fontWeight="900"
        fill="#F8FAFC"
        textAnchor="middle"
        letterSpacing={coords.text.letterSpacing}
      >
        ★ {stageLabel} ★
      </text>
    </g>
  );
}

/**
 * Menggambar kursi individual mini di dalam zona seated agar visualnya langsung
 * membedakan area seated (berbaris & berkursi) vs area standing.
 */
function SeatedZoneMiniGrid({
  zone,
  bookedSeats = [],
  selectedSeats = [],
}: {
  zone: SeatingZone;
  bookedSeats?: BookedSeatRecord[];
  selectedSeats?: SelectedSeatItem[];
}) {
  const rows = Math.max(2, Math.min(14, Number(zone.rows) || 4));
  const cols = Math.max(3, Math.min(26, Number(zone.cols) || 10));

  const padX = Math.min(14, zone.width * 0.08);
  const topHeaderOffset = zone.height >= 85 ? 30 : 24;
  const padBottom = 8;

  const availW = Math.max(20, zone.width - padX * 2);
  const availH = Math.max(16, zone.height - topHeaderOffset - padBottom);

  const cellW = availW / cols;
  const cellH = availH / rows;
  const seatW = Math.max(2.5, Math.min(9, cellW * 0.68));
  const seatH = Math.max(2.5, Math.min(7.5, cellH * 0.65));

  const startX = zone.x + padX + (cellW - seatW) / 2;
  const startY = zone.y + topHeaderOffset + (cellH - seatH) / 2;

  const seats: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const code = formatSeatCode(zone, r, c);
      const booked = isSeatBooked(bookedSeats, zone.name, code);
      const isSelected = selectedSeats.some(
        (s) => s.zoneId === zone.id && s.seat.toUpperCase() === code.toUpperCase()
      );

      let fill = zone.color || "#7C3AED";
      let fillOpacity = 0.85;
      if (booked) {
        fill = "#475569";
        fillOpacity = 0.45;
      } else if (isSelected) {
        fill = "#FFFFFF";
        fillOpacity = 1;
      }

      seats.push(
        <rect
          key={`${r}-${c}`}
          x={startX + c * cellW}
          y={startY + r * cellH}
          width={seatW}
          height={seatH}
          rx={1.5}
          fill={fill}
          fillOpacity={fillOpacity}
        />
      );
    }
  }

  return <g pointerEvents="none">{seats}</g>;
}

export default function VenueMapCanvas({
  zones,
  venueId,
  venueType = "custom",
  stagePosition = "top",
  stageLabel = "PANGGUNG / STAGE",
  hasCatwalk = false,
  selectedZoneId,
  highlightedZoneIds = [],
  bookedSeats = [],
  selectedSeats = [],
  onZoneClick,
  showSeatGridInSvg = true,
  className = "",
}: VenueMapCanvasProps) {
  const uid = useId().replace(/:/g, "");
  const glowId = `stageGlow_${uid}`;
  const glowFilterId = `zoneGlow_${uid}`;
  const crowdPatternId = `standingDots_${uid}`;

  return (
    <svg
      viewBox="0 0 800 500"
      className={`h-full w-full select-none ${className}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={glowId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#E91E8C" stopOpacity="0.0" />
        </linearGradient>
        <filter id={glowFilterId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="4.5" floodColor="#FFFFFF" floodOpacity="0.65" />
        </filter>
        <pattern
          id={crowdPatternId}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="3" cy="3" r="1.1" fill="#FFFFFF" fillOpacity="0.16" />
          <circle cx="9" cy="9" r="1.1" fill="#FFFFFF" fillOpacity="0.12" />
        </pattern>
      </defs>

      {/* Lapisan Arsitektur Venue Sesuai Venue ID / Tipe */}
      <VenueArchitectureLayer venueId={venueId} venueType={venueType} stagePosition={stagePosition} />

      {/* Panggung & Efek Sorot */}
      <StageLayer
        stagePosition={stagePosition}
        stageLabel={stageLabel}
        hasCatwalk={hasCatwalk}
        glowId={glowId}
      />

      {/* Zona Penonton */}
      {zones.map((z) => {
        const isHighlighted =
          selectedZoneId === z.id || highlightedZoneIds.includes(z.id);
        const zoneColor = z.color || "#7C3AED";
        const pathData = getZonePath(z, stagePosition);
        const insetBalconyPath = z.isBalcony
          ? getBalconyInsetPath(z, stagePosition)
          : null;
        const isSeated = z.type === "seated";
        const hasSelectedSeats = selectedSeats.some((s) => s.zoneId === z.id);
        const titleY = isSeated
          ? z.y + (z.height >= 85 ? 14 : 12)
          : z.y + z.height / 2 - 8;
        const subtitleY = isSeated ? titleY + 11 : z.y + z.height / 2 + 9;
        const balconyTag =
          z.isBalcony && !z.name.toLowerCase().includes("balkon")
            ? " · Balkon"
            : "";

        const subtitleText = isSeated
          ? `${z.ticketName || `${z.capacity || 0} Kursi`}${
              z.rows && z.cols ? ` · ${z.rows}×${z.cols}` : ""
            }${balconyTag}`
          : `${z.ticketName ? `${z.ticketName} · ` : ""}${z.capacity || 0} Standing${balconyTag}`;

        return (
          <g
            key={z.id}
            onClick={() => onZoneClick?.(z)}
            className={onZoneClick ? "cursor-pointer transition-all duration-200" : ""}
            filter={isHighlighted || hasSelectedSeats ? `url(#${glowFilterId})` : undefined}
          >
            {pathData ? (
              <path
                d={pathData}
                fill={zoneColor}
                fillOpacity={isHighlighted ? 0.34 : isSeated ? 0.16 : 0.24}
                stroke={isHighlighted || hasSelectedSeats ? "#FFFFFF" : zoneColor}
                strokeWidth={isHighlighted || hasSelectedSeats ? 3 : 2}
                strokeDasharray={!isSeated ? "6 3" : undefined}
              />
            ) : (
              <>
                <rect
                  x={z.x}
                  y={z.y}
                  width={z.width}
                  height={z.height}
                  rx={z.shape === "balcony" ? 16 : 10}
                  ry={z.shape === "balcony" ? 16 : 10}
                  fill={zoneColor}
                  fillOpacity={isHighlighted ? 0.34 : isSeated ? 0.16 : 0.24}
                  stroke={isHighlighted || hasSelectedSeats ? "#FFFFFF" : zoneColor}
                  strokeWidth={isHighlighted || hasSelectedSeats ? 3 : 2}
                  strokeDasharray={!isSeated ? "6 3" : undefined}
                />
                {!isSeated && (
                  <rect
                    x={z.x + 2}
                    y={z.y + 2}
                    width={Math.max(0, z.width - 4)}
                    height={Math.max(0, z.height - 4)}
                    rx={8}
                    fill={`url(#${crowdPatternId})`}
                    pointerEvents="none"
                  />
                )}
              </>
            )}

            {/* Balkon double frame indicator */}
            {z.isBalcony && insetBalconyPath && (
              <path
                d={insetBalconyPath}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.32"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                pointerEvents="none"
              />
            )}
            {z.isBalcony && !pathData && (
              <rect
                x={z.x + 4}
                y={z.y + 4}
                width={Math.max(0, z.width - 8)}
                height={Math.max(0, z.height - 8)}
                rx={12}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.28"
                strokeWidth="1"
                strokeDasharray="4 4"
                pointerEvents="none"
              />
            )}

            {/* Grid Kursi Individual untuk Zona Seated */}
            {isSeated && showSeatGridInSvg && (
              <SeatedZoneMiniGrid
                zone={z}
                bookedSeats={bookedSeats}
                selectedSeats={selectedSeats}
              />
            )}

            {/* Label Nama Zona */}
            <text
              x={z.x + z.width / 2}
              y={titleY}
              fontFamily="sans-serif"
              fontSize={z.width < 150 ? "10" : "12"}
              fontWeight="800"
              fill="#F8FAFC"
              textAnchor="middle"
              pointerEvents="none"
            >
              {z.name}
            </text>

            {/* Subjudul Kategori / Kapasitas */}
            <text
              x={z.x + z.width / 2}
              y={subtitleY}
              fontFamily="sans-serif"
              fontSize={z.width < 150 ? "8.5" : "9.5"}
              fontWeight="600"
              fill="#CBD5E1"
              textAnchor="middle"
              pointerEvents="none"
            >
              {subtitleText}
            </text>

            {/* Pill STANDING / SEATED di zona standing */}
            {!isSeated && z.height >= 64 && (
              <g pointerEvents="none">
                <rect
                  x={z.x + z.width / 2 - 32}
                  y={subtitleY + 6}
                  width="64"
                  height="14"
                  rx="7"
                  fill="#0F172A"
                  fillOpacity="0.7"
                  stroke={zoneColor}
                  strokeWidth="1"
                />
                <text
                  x={z.x + z.width / 2}
                  y={subtitleY + 15.5}
                  fontFamily="sans-serif"
                  fontSize="7.5"
                  fontWeight="800"
                  fill="#E2E8F0"
                  textAnchor="middle"
                  letterSpacing="0.8"
                >
                  STANDING
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
