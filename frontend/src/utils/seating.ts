import {
  BookedSeatRecord,
  SelectedSeatItem,
  SeatingLayout,
  SeatingZone,
  StagePosition,
  VenueType,
  ZoneShape,
} from "@/types/seating";

/**
 * Menghasilkan label baris (A, B, ..., Z, AA, AB...) berdasarkan indeks baris 0-based
 */
export function getRowLabel(rowIndex: number): string {
  if (rowIndex < 26) {
    return String.fromCharCode(65 + rowIndex);
  }
  const first = String.fromCharCode(64 + Math.floor(rowIndex / 26));
  const second = String.fromCharCode(65 + (rowIndex % 26));
  return `${first}${second}`;
}

/**
 * Menghasilkan label kursi deterministik untuk satu sel baris & kolom
 * Contoh: rowPrefix="A" atau "" -> "A1", "A2"; rowPrefix="W" -> "WA1", "WA2"
 */
export function formatSeatCode(
  zone: Pick<SeatingZone, "rowPrefix">,
  rowIndex: number,
  colIndex: number
): string {
  const rowLetter = getRowLabel(rowIndex);
  const colNum = colIndex + 1;
  const prefix = (zone.rowPrefix || "").trim().toUpperCase();

  if (!prefix || prefix === "A") {
    return `${rowLetter}${colNum}`;
  }
  return `${prefix}${rowLetter}${colNum}`;
}

/**
 * Daftar semua kursi dalam satu zona seated bernomor
 */
export function getZoneSeatMatrix(zone: SeatingZone): Array<{
  rowIndex: number;
  rowLabel: string;
  seats: Array<{ seatCode: string; colIndex: number }>;
}> {
  if (zone.type !== "seated") return [];

  const rows = Math.max(1, Math.min(30, Number(zone.rows) || 4));
  const cols = Math.max(1, Math.min(40, Number(zone.cols) || 10));

  const matrix = [];
  for (let r = 0; r < rows; r++) {
    const rowLabel = getRowLabel(r);
    const seats = [];
    for (let c = 0; c < cols; c++) {
      seats.push({
        seatCode: formatSeatCode(zone, r, c),
        colIndex: c,
      });
    }
    matrix.push({ rowIndex: r, rowLabel, seats });
  }
  return matrix;
}

/**
 * Mengecek apakah suatu kursi sudah dipesan berdasarkan daftar bookedSeats dari server
 */
export function isSeatBooked(
  bookedSeats: BookedSeatRecord[],
  zoneName: string,
  seatCode: string
): boolean {
  const normSeat = seatCode.trim().toLowerCase();
  const normZone = zoneName.trim().toLowerCase();
  return bookedSeats.some((b) => {
    const bSeat = (b.seat || "").trim().toLowerCase();
    if (bSeat !== normSeat) return false;
    if (!b.section) return true;
    return b.section.trim().toLowerCase() === normZone;
  });
}

/**
 * Menentukan VenueType efektif dari objek SeatingLayout (termasuk fallback untuk data event lama)
 */
export function resolveVenueType(layout?: SeatingLayout | null): VenueType {
  if (layout?.venueType) return layout.venueType;
  const preset = (layout?.preset || "").toLowerCase();
  if (preset === "stadium") return "stadium";
  if (preset === "indoor_arena") return "indoor_arena";
  if (preset === "convention_hall") return "convention_hall";
  if (preset === "auditorium" || preset === "all_seated") return "auditorium";
  if (preset === "outdoor_festival" || preset === "festival_ground") {
    return "outdoor_festival";
  }
  if (preset === "standing_seated") return "indoor_arena";
  return "custom";
}

export function resolveStagePosition(layout?: SeatingLayout | null): StagePosition {
  const pos = layout?.stagePosition;
  if (pos === "top" || pos === "bottom" || pos === "left" || pos === "right") {
    return pos;
  }
  return "top";
}

function toCanonicalShape(
  shape: ZoneShape | undefined,
  fromPos: StagePosition
): ZoneShape | undefined {
  if (!shape) return shape;
  if (fromPos === "top") return shape;
  if (fromPos === "bottom") {
    if (shape === "curved_top") return "curved_bottom";
    if (shape === "curved_bottom") return "curved_top";
    return shape;
  }
  if (fromPos === "left") {
    if (shape === "curved_left") return "curved_top";
    if (shape === "curved_right") return "curved_bottom";
    if (shape === "curved_top") return "curved_left";
    if (shape === "curved_bottom") return "curved_right";
    return shape;
  }
  // fromPos === "right"
  if (shape === "curved_right") return "curved_top";
  if (shape === "curved_left") return "curved_bottom";
  if (shape === "curved_top") return "curved_left";
  if (shape === "curved_bottom") return "curved_right";
  return shape;
}

function fromCanonicalShape(
  shape: ZoneShape | undefined,
  toPos: StagePosition
): ZoneShape | undefined {
  if (!shape) return shape;
  if (toPos === "top") return shape;
  if (toPos === "bottom") {
    if (shape === "curved_top") return "curved_bottom";
    if (shape === "curved_bottom") return "curved_top";
    return shape;
  }
  if (toPos === "left") {
    if (shape === "curved_top") return "curved_left";
    if (shape === "curved_bottom") return "curved_right";
    if (shape === "curved_left") return "curved_top";
    if (shape === "curved_right") return "curved_bottom";
    return shape;
  }
  // toPos === "right"
  if (shape === "curved_top") return "curved_right";
  if (shape === "curved_bottom") return "curved_left";
  if (shape === "curved_left") return "curved_top";
  if (shape === "curved_right") return "curved_bottom";
  return shape;
}

/**
 * Membalik/memindah koordinat serta orientasi bentuk zona secara reversibel pada kanvas 800x500
 */
export function transformZonesForStageChange(
  zones: SeatingZone[],
  fromPos: StagePosition,
  toPos: StagePosition
): SeatingZone[] {
  if (fromPos === toPos) return zones;

  return zones.map((z) => {
    // 1. Konversi dari fromPos ke koordinat kanonik "top" [0..1]
    let u0 = z.x / 800;
    let u1 = (z.x + z.width) / 800;
    let v0 = z.y / 500;
    let v1 = (z.y + z.height) / 500;

    if (fromPos === "bottom") {
      v0 = 1 - (z.y + z.height) / 500;
      v1 = 1 - z.y / 500;
    } else if (fromPos === "left") {
      v0 = z.x / 800;
      v1 = (z.x + z.width) / 800;
      u0 = z.y / 500;
      u1 = (z.y + z.height) / 500;
    } else if (fromPos === "right") {
      v0 = 1 - (z.x + z.width) / 800;
      v1 = 1 - z.x / 800;
      u0 = z.y / 500;
      u1 = (z.y + z.height) / 500;
    }

    // 2. Konversi dari kanonik "top" ke koordinat piksel toPos
    let rawX = u0 * 800;
    let rawW = (u1 - u0) * 800;
    let rawY = v0 * 500;
    let rawH = (v1 - v0) * 500;

    if (toPos === "bottom") {
      rawY = (1 - v1) * 500;
    } else if (toPos === "left") {
      rawX = v0 * 800;
      rawW = (v1 - v0) * 800;
      rawY = u0 * 500;
      rawH = (u1 - u0) * 500;
    } else if (toPos === "right") {
      rawX = (1 - v1) * 800;
      rawW = (v1 - v0) * 800;
      rawY = u0 * 500;
      rawH = (u1 - u0) * 500;
    }

    const newW = Math.max(24, Math.min(780, Math.round(rawW)));
    const newH = Math.max(24, Math.min(480, Math.round(rawH)));
    const newX = Math.max(10, Math.min(790 - newW, Math.round(rawX)));
    const newY = Math.max(10, Math.min(490 - newH, Math.round(rawY)));

    const canonicalShape = toCanonicalShape(z.shape, fromPos);
    const nextShape = fromCanonicalShape(canonicalShape, toPos);

    return {
      ...z,
      x: newX,
      y: newY,
      width: newW,
      height: newH,
      shape: nextShape,
    };
  });
}

/**
 * Menghasilkan path SVG zona sesuai bentuk dan posisi panggung aktif.
 * Mengembalikan null untuk bentuk persegi/balkon datar agar memakai <rect>.
 */
export function getZonePath(
  z: Pick<SeatingZone, "x" | "y" | "width" | "height" | "shape">,
  stagePosition: StagePosition = "top"
): string | null {
  const { x, y, width: w, height: h, shape } = z;
  if (!shape || shape === "rect" || shape === "balcony") return null;

  if (shape === "fan_tier" || shape === "amphitheater_arc") {
    const isArc = shape === "amphitheater_arc";
    if (stagePosition === "bottom") {
      const inset = Math.min(isArc ? 34 : 28, w * (isArc ? 0.09 : 0.08));
      const curve = Math.min(isArc ? 32 : 20, h * (isArc ? 0.34 : 0.22));
      const innerFactor = isArc ? 0.85 : 0.55;
      const outerFactor = isArc ? 1.1 : 0.75;
      return `M ${x} ${y + curve} Q ${x + w / 2} ${y - curve * outerFactor} ${
        x + w
      } ${y + curve} L ${x + w - inset} ${y + h} Q ${x + w / 2} ${
        y + h - curve * innerFactor
      } ${x + inset} ${y + h} Z`;
    }
    if (stagePosition === "left") {
      const inset = Math.min(isArc ? 34 : 28, h * (isArc ? 0.09 : 0.08));
      const curve = Math.min(isArc ? 32 : 20, w * (isArc ? 0.34 : 0.22));
      const innerFactor = isArc ? 0.85 : 0.55;
      const outerFactor = isArc ? 1.1 : 0.75;
      return `M ${x} ${y + inset} L ${x + w - curve} ${y} Q ${
        x + w + curve * outerFactor
      } ${y + h / 2} ${x + w - curve} ${y + h} L ${x} ${y + h - inset} Q ${
        x + curve * innerFactor
      } ${y + h / 2} ${x} ${y + inset} Z`;
    }
    if (stagePosition === "right") {
      const inset = Math.min(isArc ? 34 : 28, h * (isArc ? 0.09 : 0.08));
      const curve = Math.min(isArc ? 32 : 20, w * (isArc ? 0.34 : 0.22));
      const innerFactor = isArc ? 0.85 : 0.55;
      const outerFactor = isArc ? 1.1 : 0.75;
      return `M ${x + curve} ${y} L ${x + w} ${y + inset} Q ${
        x + w - curve * innerFactor
      } ${y + h / 2} ${x + w} ${y + h - inset} L ${x + curve} ${y + h} Q ${
        x - curve * outerFactor
      } ${y + h / 2} ${x + curve} ${y} Z`;
    }
    // Default: top
    const inset = Math.min(isArc ? 34 : 28, w * (isArc ? 0.09 : 0.08));
    const curve = Math.min(isArc ? 32 : 20, h * (isArc ? 0.34 : 0.22));
    const innerFactor = isArc ? 0.85 : 0.55;
    const outerFactor = isArc ? 1.1 : 0.75;
    return `M ${x + inset} ${y} Q ${x + w / 2} ${y + curve * innerFactor} ${
      x + w - inset
    } ${y} L ${x + w} ${y + h - curve} Q ${x + w / 2} ${
      y + h + curve * outerFactor
    } ${x} ${y + h - curve} Z`;
  }

  if (shape === "curved_bottom") {
    const curve = Math.min(26, h * 0.28);
    return `M ${x} ${y} Q ${x + w / 2} ${y + curve * 0.6} ${x + w} ${y} L ${x + w} ${
      y + h - curve
    } Q ${x + w / 2} ${y + h + curve * 0.85} ${x} ${y + h - curve} Z`;
  }
  if (shape === "curved_top") {
    const curve = Math.min(26, h * 0.28);
    return `M ${x} ${y + curve} Q ${x + w / 2} ${y - curve * 0.85} ${
      x + w
    } ${y + curve} L ${x + w} ${y + h} Q ${x + w / 2} ${
      y + h - curve * 0.6
    } ${x} ${y + h} Z`;
  }
  if (shape === "curved_left") {
    const curve = Math.min(22, w * 0.22);
    return `M ${x + curve} ${y} L ${x + w} ${y} Q ${x + w - curve * 0.35} ${
      y + h / 2
    } ${x + w} ${y + h} L ${x + curve} ${y + h} Q ${x - curve * 0.75} ${
      y + h / 2
    } ${x + curve} ${y} Z`;
  }
  if (shape === "curved_right") {
    const curve = Math.min(22, w * 0.22);
    return `M ${x} ${y} L ${x + w - curve} ${y} Q ${x + w + curve * 0.75} ${
      y + h / 2
    } ${x + w - curve} ${y + h} L ${x} ${y + h} Q ${x + curve * 0.35} ${
      y + h / 2
    } ${x} ${y} Z`;
  }
  return null;
}

export function getBalconyInsetPath(
  z: Pick<SeatingZone, "x" | "y" | "width" | "height" | "shape">,
  stagePosition: StagePosition = "top"
): string | null {
  if (z.width < 24 || z.height < 24) return null;
  return getZonePath(
    {
      ...z,
      x: z.x + 4,
      y: z.y + 4,
      width: z.width - 8,
      height: z.height - 8,
    },
    stagePosition
  );
}

export function getArchitectureGroupTransform(
  stagePosition: StagePosition
): string | undefined {
  if (stagePosition === "bottom") return "matrix(1, 0, 0, -1, 0, 500)";
  if (stagePosition === "left") return "matrix(0, 0.625, 1.6, 0, 0, 0)";
  if (stagePosition === "right") return "matrix(0, 0.625, -1.6, 0, 800, 0)";
  return undefined;
}

export function mapArchitecturePoint(
  x: number,
  y: number,
  stagePosition: StagePosition
): { x: number; y: number } {
  if (stagePosition === "bottom") return { x, y: 500 - y };
  if (stagePosition === "left") return { x: 1.6 * y, y: 0.625 * x };
  if (stagePosition === "right") return { x: 800 - 1.6 * y, y: 0.625 * x };
  return { x, y };
}

export function getStageLayerCoords(stagePosition: StagePosition): {
  glowPath: string;
  catwalk: { x: number; y: number; width: number; height: number };
  stage: { x: number; y: number; width: number; height: number };
  text: { x: number; y: number; transform?: string; fontSize: number; letterSpacing: number };
} {
  if (stagePosition === "bottom") {
    return {
      glowPath: "M 220 434 L 265 375 L 535 375 L 580 434 Z",
      catwalk: { x: 380, y: 386, width: 40, height: 44 },
      stage: { x: 215, y: 428, width: 370, height: 46 },
      text: { x: 400, y: 456, fontSize: 13, letterSpacing: 2.5 },
    };
  }
  if (stagePosition === "left") {
    return {
      glowPath: "M 74 130 L 135 165 L 135 335 L 74 370 Z",
      catwalk: { x: 72, y: 230, width: 42, height: 40 },
      stage: { x: 22, y: 130, width: 52, height: 240 },
      text: { x: 48, y: 250, transform: "rotate(-90 48 250)", fontSize: 12, letterSpacing: 2 },
    };
  }
  if (stagePosition === "right") {
    return {
      glowPath: "M 726 130 L 665 165 L 665 335 L 726 370 Z",
      catwalk: { x: 686, y: 230, width: 42, height: 40 },
      stage: { x: 726, y: 130, width: 52, height: 240 },
      text: { x: 752, y: 250, transform: "rotate(90 752 250)", fontSize: 12, letterSpacing: 2 },
    };
  }
  return {
    glowPath: "M 215 26 L 265 104 L 535 104 L 585 26 Z",
    catwalk: { x: 380, y: 68, width: 40, height: 38 },
    stage: { x: 215, y: 24, width: 370, height: 46 },
    text: { x: 400, y: 52, fontSize: 13, letterSpacing: 2.5 },
  };
}

function escapeXml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildArchitectureSvgString(
  venueId: string | undefined,
  venueType: VenueType,
  stagePosition: StagePosition
): string {
  const archTransform = getArchitectureGroupTransform(stagePosition);
  const gAttr = archTransform ? ` transform="${archTransform}"` : "";

  const rotLabelAttr = (
    px: number,
    py: number,
    degTopBottom: number,
    degLeftRight: number
  ) => {
    const p = mapArchitecturePoint(px, py, stagePosition);
    const angle =
      stagePosition === "left" || stagePosition === "right"
        ? degLeftRight
        : degTopBottom;
    const rot = angle ? ` transform="rotate(${angle} ${p.x} ${p.y})"` : "";
    return { p, rot };
  };

  if (venueId === "dps-ardha-chandra") {
    return `<g opacity="0.92"${gAttr}>
      <path d="M 52 96 L 748 96 A 352 385 0 0 1 48 96 Z" fill="#0B1726" stroke="#F59E0B" stroke-opacity="0.45" stroke-width="2.5" vector-effect="non-scaling-stroke" />
      <path d="M 105 112 Q 400 325 695 112" fill="none" stroke="#334155" stroke-width="1.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" />
      <path d="M 62 185 Q 400 475 738 185" fill="none" stroke="#334155" stroke-width="1.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" />
      <line x1="330" y1="120" x2="220" y2="455" stroke="#475569" stroke-opacity="0.4" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      <line x1="470" y1="120" x2="580" y2="455" stroke="#475569" stroke-opacity="0.4" stroke-width="1.5" vector-effect="non-scaling-stroke" />
    </g>`;
  }

  if (venueId === "yog-gsp-ugm") {
    const barat = rotLabelAttr(64, 232, -90, 0);
    const timur = rotLabelAttr(736, 232, 90, 0);
    const selatan = rotLabelAttr(
      400,
      476,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return `<g opacity="0.92">
      <g${gAttr}>
        <rect x="50" y="16" width="700" height="468" rx="18" fill="#0F172A" stroke="#4338CA" stroke-opacity="0.55" stroke-width="2.5" vector-effect="non-scaling-stroke" />
        <rect x="232" y="110" width="336" height="232" rx="12" fill="#1E1B4B" fill-opacity="0.22" stroke="#6366F1" stroke-opacity="0.3" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      </g>
      <text x="${barat.p.x}" y="${barat.p.y}" font-family="sans-serif" font-size="8" font-weight="800" fill="#94A3B8" text-anchor="middle"${barat.rot}>TRIBUN BARAT</text>
      <text x="${timur.p.x}" y="${timur.p.y}" font-family="sans-serif" font-size="8" font-weight="800" fill="#94A3B8" text-anchor="middle"${timur.rot}>TRIBUN TIMUR</text>
      <text x="${selatan.p.x}" y="${selatan.p.y}" font-family="sans-serif" font-size="8" font-weight="800" fill="#94A3B8" text-anchor="middle"${selatan.rot}>TRIBUN SELATAN</text>
    </g>`;
  }

  if (venueId === "dpk-balairung-ui") {
    return `<g opacity="0.92"${gAttr}>
      <path d="M 55 28 L 745 28 L 745 245 Q 745 486 400 486 Q 55 486 55 245 Z" fill="#0B1324" stroke="#7C3AED" stroke-opacity="0.5" stroke-width="2.5" vector-effect="non-scaling-stroke" />
      <path d="M 80 120 L 80 245 Q 80 462 400 462 Q 720 462 720 245 L 720 120" fill="none" stroke="#334155" stroke-width="1.5" stroke-dasharray="7 5" vector-effect="non-scaling-stroke" />
    </g>`;
  }

  if (venueId === "jkt-balai-sarbini") {
    return `<g opacity="0.92"${gAttr}>
      <path d="M 145 20 L 655 20 L 746 476 Q 400 494 54 476 Z" fill="#0F172A" stroke="#EC4899" stroke-opacity="0.45" stroke-width="2.5" vector-effect="non-scaling-stroke" />
      <line x1="300" y1="96" x2="215" y2="472" stroke="#334155" stroke-opacity="0.5" stroke-width="1.2" vector-effect="non-scaling-stroke" />
      <line x1="500" y1="96" x2="585" y2="472" stroke="#334155" stroke-opacity="0.5" stroke-width="1.2" vector-effect="non-scaling-stroke" />
      <line x1="95" y1="305" x2="705" y2="305" stroke="#0D9488" stroke-opacity="0.55" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke" />
      <line x1="72" y1="396" x2="728" y2="396" stroke="#10B981" stroke-opacity="0.55" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke" />
    </g>`;
  }

  if (venueId === "bgr-lmac") {
    const spk1 = mapArchitecturePoint(47, 229, stagePosition);
    const spk2 = mapArchitecturePoint(753, 229, stagePosition);
    const foh = rotLabelAttr(
      400,
      337,
      0,
      stagePosition === "left" ? 90 : -90
    );
    const ent = rotLabelAttr(
      400,
      479,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return `<g opacity="0.92">
      <g${gAttr}>
        <rect x="26" y="14" width="748" height="472" rx="32" fill="#05231B" fill-opacity="0.38" stroke="#10B981" stroke-opacity="0.45" stroke-width="2.5" stroke-dasharray="10 6" vector-effect="non-scaling-stroke" />
        <path d="M 65 200 Q 400 250 735 200" fill="none" stroke="#10B981" stroke-opacity="0.25" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        <path d="M 45 340 Q 400 398 755 340" fill="none" stroke="#10B981" stroke-opacity="0.25" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        <rect x="36" y="218" width="22" height="22" rx="4" fill="#1E293B" stroke="#10B981" stroke-opacity="0.5" vector-effect="non-scaling-stroke" />
        <rect x="742" y="218" width="22" height="22" rx="4" fill="#1E293B" stroke="#10B981" stroke-opacity="0.5" vector-effect="non-scaling-stroke" />
        <rect x="358" y="330" width="84" height="14" rx="4" fill="#1E293B" stroke="#10B981" stroke-opacity="0.6" vector-effect="non-scaling-stroke" />
        <rect x="270" y="472" width="260" height="14" rx="4" fill="#0F172A" stroke="#EC4899" vector-effect="non-scaling-stroke" />
      </g>
      <text x="${spk1.x}" y="${spk1.y + 3}" font-family="sans-serif" font-size="6" font-weight="800" fill="#6EE7B7" text-anchor="middle">SPK</text>
      <text x="${spk2.x}" y="${spk2.y + 3}" font-family="sans-serif" font-size="6" font-weight="800" fill="#6EE7B7" text-anchor="middle">SPK</text>
      <text x="${foh.p.x}" y="${foh.p.y + 3}" font-family="sans-serif" font-size="7" font-weight="800" fill="#6EE7B7" text-anchor="middle"${foh.rot}>FOH TOWER</text>
      <text x="${ent.p.x}" y="${ent.p.y + 3}" font-family="sans-serif" font-size="7.5" font-weight="800" fill="#F472B6" text-anchor="middle"${ent.rot}>MAIN FESTIVAL ENTRANCE</text>
    </g>`;
  }

  if (venueType === "stadium") {
    return `<g opacity="0.85"${gAttr}>
      <ellipse cx="400" cy="255" rx="382" ry="236" fill="#0B1324" stroke="#334155" stroke-width="2.5" vector-effect="non-scaling-stroke" />
      <ellipse cx="400" cy="255" rx="362" ry="218" fill="none" stroke="#1E293B" stroke-width="1.5" stroke-dasharray="6 6" vector-effect="non-scaling-stroke" />
      <rect x="228" y="96" width="344" height="248" rx="48" fill="#064E3B" fill-opacity="0.16" stroke="#10B981" stroke-opacity="0.28" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      <circle cx="400" cy="220" r="34" fill="none" stroke="#10B981" stroke-opacity="0.16" stroke-width="1.2" vector-effect="non-scaling-stroke" />
    </g>`;
  }

  if (venueType === "indoor_arena") {
    const foh = rotLabelAttr(
      400,
      341,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return `<g opacity="0.9">
      <g${gAttr}>
        <rect x="30" y="16" width="740" height="468" rx="90" fill="#0B1120" stroke="#334155" stroke-width="2.5" vector-effect="non-scaling-stroke" />
        <rect x="65" y="42" width="670" height="418" rx="64" fill="none" stroke="#1E293B" stroke-width="1.5" stroke-dasharray="8 5" vector-effect="non-scaling-stroke" />
        <rect x="240" y="108" width="320" height="232" rx="20" fill="#1E1B4B" fill-opacity="0.2" stroke="#6366F1" stroke-opacity="0.25" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        <rect x="362" y="334" width="76" height="14" rx="4" fill="#1E293B" stroke="#475569" stroke-width="1" vector-effect="non-scaling-stroke" />
      </g>
      <text x="${foh.p.x}" y="${foh.p.y + 3}" font-family="sans-serif" font-size="7" font-weight="700" fill="#94A3B8" text-anchor="middle"${foh.rot}>FOH / SOUND</text>
    </g>`;
  }

  if (venueType === "convention_hall") {
    const gateA = rotLabelAttr(52, 250, -90, 0);
    const gateB = rotLabelAttr(748, 250, 90, 0);
    const foh = rotLabelAttr(
      400,
      475,
      0,
      stagePosition === "left" ? 90 : -90
    );
    const gridLines = [160, 280, 400, 520, 640]
      .map(
        (gx) =>
          `<line x1="${gx}" y1="24" x2="${gx}" y2="476" stroke="#1E293B" stroke-width="1" stroke-dasharray="4 6" vector-effect="non-scaling-stroke" />`
      )
      .join("");
    return `<g opacity="0.9">
      <g${gAttr}>
        <rect x="36" y="16" width="728" height="468" rx="14" fill="#0F172A" stroke="#334155" stroke-width="2.5" vector-effect="non-scaling-stroke" />
        ${gridLines}
        <rect x="36" y="210" width="8" height="80" rx="2" fill="#EC4899" fill-opacity="0.7" />
        <rect x="756" y="210" width="8" height="80" rx="2" fill="#EC4899" fill-opacity="0.7" />
        <rect x="355" y="468" width="90" height="14" rx="4" fill="#1E293B" stroke="#475569" vector-effect="non-scaling-stroke" />
      </g>
      <text x="${gateA.p.x}" y="${gateA.p.y}" font-family="sans-serif" font-size="7.5" font-weight="700" fill="#F472B6" text-anchor="middle"${gateA.rot}>GATE A</text>
      <text x="${gateB.p.x}" y="${gateB.p.y}" font-family="sans-serif" font-size="7.5" font-weight="700" fill="#F472B6" text-anchor="middle"${gateB.rot}>GATE B</text>
      <text x="${foh.p.x}" y="${foh.p.y + 3}" font-family="sans-serif" font-size="7" font-weight="700" fill="#94A3B8" text-anchor="middle"${foh.rot}>FOH / MIXER</text>
    </g>`;
  }

  if (venueType === "auditorium") {
    return `<g opacity="0.92"${gAttr}>
      <path d="M 110 20 L 690 20 L 745 470 Q 400 492 55 470 Z" fill="#0F172A" stroke="#4C1D95" stroke-opacity="0.65" stroke-width="2.5" vector-effect="non-scaling-stroke" />
      <line x1="88" y1="110" x2="72" y2="450" stroke="#312E81" stroke-width="2" stroke-dasharray="10 6" vector-effect="non-scaling-stroke" />
      <line x1="712" y1="110" x2="728" y2="450" stroke="#312E81" stroke-width="2" stroke-dasharray="10 6" vector-effect="non-scaling-stroke" />
      <path d="M 170 84 Q 400 108 630 84" fill="none" stroke="#EC4899" stroke-opacity="0.45" stroke-width="2" vector-effect="non-scaling-stroke" />
      <line x1="96" y1="354" x2="704" y2="354" stroke="#0D9488" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke" />
    </g>`;
  }

  if (venueType === "outdoor_festival") {
    const spk1 = mapArchitecturePoint(110, 215, stagePosition);
    const spk2 = mapArchitecturePoint(690, 215, stagePosition);
    const foh = rotLabelAttr(
      400,
      397,
      0,
      stagePosition === "left" ? 90 : -90
    );
    const ent = rotLabelAttr(
      400,
      479,
      0,
      stagePosition === "left" ? 90 : -90
    );
    return `<g opacity="0.9">
      <g${gAttr}>
        <rect x="36" y="16" width="728" height="468" rx="26" fill="#06281E" fill-opacity="0.32" stroke="#10B981" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="10 6" vector-effect="non-scaling-stroke" />
        <rect x="98" y="203" width="24" height="24" rx="4" fill="#1E293B" stroke="#10B981" stroke-opacity="0.5" vector-effect="non-scaling-stroke" />
        <rect x="678" y="203" width="24" height="24" rx="4" fill="#1E293B" stroke="#10B981" stroke-opacity="0.5" vector-effect="non-scaling-stroke" />
        <rect x="360" y="390" width="80" height="14" rx="4" fill="#1E293B" stroke="#10B981" stroke-opacity="0.5" vector-effect="non-scaling-stroke" />
        <rect x="290" y="472" width="220" height="14" rx="4" fill="#0F172A" stroke="#EC4899" vector-effect="non-scaling-stroke" />
      </g>
      <text x="${spk1.x}" y="${spk1.y + 3}" font-family="sans-serif" font-size="6.5" font-weight="800" fill="#6EE7B7" text-anchor="middle">SPK</text>
      <text x="${spk2.x}" y="${spk2.y + 3}" font-family="sans-serif" font-size="6.5" font-weight="800" fill="#6EE7B7" text-anchor="middle">SPK</text>
      <text x="${foh.p.x}" y="${foh.p.y + 3}" font-family="sans-serif" font-size="7" font-weight="800" fill="#6EE7B7" text-anchor="middle"${foh.rot}>FOH TOWER</text>
      <text x="${ent.p.x}" y="${ent.p.y + 3}" font-family="sans-serif" font-size="7.5" font-weight="800" fill="#F472B6" text-anchor="middle"${ent.rot}>PINTU MASUK FESTIVAL</text>
    </g>`;
  }

  return "";
}

function buildMiniSeatGridSvg(zone: SeatingZone, zoneColor: string): string {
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
  const safeColor = escapeXml(zoneColor);

  const rects: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rects.push(
        `<rect x="${(startX + c * cellW).toFixed(1)}" y="${(startY + r * cellH).toFixed(1)}" width="${seatW.toFixed(1)}" height="${seatH.toFixed(1)}" rx="1.5" fill="${safeColor}" fill-opacity="0.85" />`
      );
    }
  }
  return rects.join("");
}

/**
 * Menghasilkan SVG string statis untuk `seating_layout.svg_string` yang konsisten dengan `VenueMapCanvas`
 */
export function generateVenueSvgString(
  zones: SeatingZone[],
  options?: {
    venueId?: string;
    stagePosition?: StagePosition;
    stageLabel?: string;
    venueType?: VenueType;
    hasCatwalk?: boolean;
  }
): string {
  const stagePos = options?.stagePosition || "top";
  const stageLabel = escapeXml(options?.stageLabel || "PANGGUNG / STAGE");
  const venueType = options?.venueType || "custom";
  const stageCoords = getStageLayerCoords(stagePos);

  const architectureSvg = buildArchitectureSvgString(
    options?.venueId,
    venueType,
    stagePos
  );

  const catwalkSvg = options?.hasCatwalk
    ? `<rect x="${stageCoords.catwalk.x}" y="${stageCoords.catwalk.y}" width="${stageCoords.catwalk.width}" height="${stageCoords.catwalk.height}" rx="6" fill="#1E293B" stroke="#E91E8C" stroke-width="1.5" />`
    : "";

  const stageTextTransform = stageCoords.text.transform
    ? ` transform="${stageCoords.text.transform}"`
    : "";
  const stageSvg = `<g>
    <path d="${stageCoords.glowPath}" fill="url(#stageGlow)" opacity="0.5" />
    ${catwalkSvg}
    <rect x="${stageCoords.stage.x}" y="${stageCoords.stage.y}" width="${stageCoords.stage.width}" height="${stageCoords.stage.height}" rx="10" fill="#1E293B" stroke="#7C3AED" stroke-width="2.5" />
    <text x="${stageCoords.text.x}" y="${stageCoords.text.y}"${stageTextTransform} font-family="sans-serif" font-size="${stageCoords.text.fontSize}" font-weight="900" fill="#F8FAFC" text-anchor="middle" letter-spacing="${stageCoords.text.letterSpacing}">&#9733; ${stageLabel} &#9733;</text>
  </g>`;

  const zoneElements = zones
    .map((z) => {
      const zoneColor = z.color || "#7C3AED";
      const safeColor = escapeXml(zoneColor);
      const isSeated = z.type === "seated";
      const fillOpacity = isSeated ? "0.16" : "0.24";
      const dashAttr = !isSeated ? ' stroke-dasharray="6 3"' : "";
      const pathData = getZonePath(z, stagePos);
      const insetBalconyPath = z.isBalcony
        ? getBalconyInsetPath(z, stagePos)
        : null;

      let shapeSvg = "";
      if (pathData) {
        shapeSvg = `<path d="${pathData}" fill="${safeColor}" fill-opacity="${fillOpacity}" stroke="${safeColor}" stroke-width="2"${dashAttr} />`;
      } else {
        const rx = z.shape === "balcony" ? 16 : 10;
        const crowdOverlay = !isSeated
          ? `<rect x="${z.x + 2}" y="${z.y + 2}" width="${Math.max(0, z.width - 4)}" height="${Math.max(0, z.height - 4)}" rx="8" fill="url(#standingDots)" />`
          : "";
        shapeSvg = `<rect x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" rx="${rx}" ry="${rx}" fill="${safeColor}" fill-opacity="${fillOpacity}" stroke="${safeColor}" stroke-width="2"${dashAttr} />${crowdOverlay}`;
      }

      let balconySvg = "";
      if (z.isBalcony) {
        if (insetBalconyPath) {
          balconySvg = `<path d="${insetBalconyPath}" fill="none" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="4 4" />`;
        } else if (!pathData) {
          balconySvg = `<rect x="${z.x + 4}" y="${z.y + 4}" width="${Math.max(0, z.width - 8)}" height="${Math.max(0, z.height - 8)}" rx="12" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="4 4" />`;
        }
      }

      const seatGridSvg = isSeated ? buildMiniSeatGridSvg(z, zoneColor) : "";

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

      const standingPill =
        !isSeated && z.height >= 64
          ? `<rect x="${z.x + z.width / 2 - 32}" y="${subtitleY + 6}" width="64" height="14" rx="7" fill="#0F172A" fill-opacity="0.7" stroke="${safeColor}" stroke-width="1" /><text x="${z.x + z.width / 2}" y="${subtitleY + 15.5}" font-family="sans-serif" font-size="7.5" font-weight="800" fill="#E2E8F0" text-anchor="middle" letter-spacing="0.8">STANDING</text>`
          : "";

      return `
      <g id="${escapeXml(z.id)}">
        ${shapeSvg}
        ${balconySvg}
        ${seatGridSvg}
        <text x="${z.x + z.width / 2}" y="${titleY}" font-family="sans-serif" font-size="${z.width < 150 ? 10 : 12}" font-weight="800" fill="#F8FAFC" text-anchor="middle">${escapeXml(z.name)}</text>
        <text x="${z.x + z.width / 2}" y="${subtitleY}" font-family="sans-serif" font-size="${z.width < 150 ? 8.5 : 9.5}" font-weight="600" fill="#CBD5E1" text-anchor="middle">${escapeXml(subtitleText)}</text>
        ${standingPill}
      </g>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="100%" height="100%">
    <defs>
      <linearGradient id="stageGlow" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#7C3AED" stop-opacity="0.42" />
        <stop offset="100%" stop-color="#E91E8C" stop-opacity="0.0" />
      </linearGradient>
      <pattern id="standingDots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.1" fill="#FFFFFF" fill-opacity="0.16" />
        <circle cx="9" cy="9" r="1.1" fill="#FFFFFF" fill-opacity="0.12" />
      </pattern>
    </defs>
    <rect width="800" height="500" fill="#020617" rx="16" />
    ${architectureSvg}
    ${stageSvg}
    ${zoneElements}
  </svg>`;
}

export function getInteractiveZonesForLayout(
  seatingLayout?: SeatingLayout | null
): SeatingZone[] {
  if (
    !seatingLayout ||
    seatingLayout.image_url ||
    !Array.isArray(seatingLayout.zones) ||
    seatingLayout.zones.length === 0
  ) {
    return [];
  }
  return seatingLayout.zones;
}

export function doesZoneMatchTicketName(
  zone: Pick<SeatingZone, "name" | "ticketName">,
  ticketName?: string | null
): boolean {
  const target = String(ticketName || "").trim().toLowerCase();
  if (!target) return false;
  const zTicket = String(zone.ticketName || "").trim().toLowerCase();
  const zName = String(zone.name || "").trim().toLowerCase();
  return zTicket === target || (!zTicket && zName === target);
}

export function getNumberedZonesForTicket(
  seatingLayout: SeatingLayout | null | undefined,
  ticketName?: string | null
): SeatingZone[] {
  const zones = getInteractiveZonesForLayout(seatingLayout);
  return zones.filter(
    (z) =>
      doesZoneMatchTicketName(z, ticketName) &&
      z.type === "seated" &&
      z.isNumbered !== false
  );
}

const CHECKOUT_SEATS_PREFIX = "cuantix_checkout_seats";

function buildCheckoutSeatsKey(
  eventId: string | number,
  ticketId: string | number
): string {
  return `${CHECKOUT_SEATS_PREFIX}:${String(eventId)}:${String(ticketId)}`;
}

export function saveCheckoutSeats(
  eventId: string | number,
  ticketId: string | number,
  seats: SelectedSeatItem[]
): void {
  try {
    const key = buildCheckoutSeatsKey(eventId, ticketId);
    if (!seats || seats.length === 0) {
      sessionStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(key, JSON.stringify(seats));
  } catch {}
}

export function loadCheckoutSeats(
  eventId: string | number,
  ticketId: string | number
): SelectedSeatItem[] {
  try {
    const raw = sessionStorage.getItem(buildCheckoutSeatsKey(eventId, ticketId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SelectedSeatItem =>
        Boolean(item) &&
        typeof item.zoneId === "string" &&
        typeof item.section === "string" &&
        typeof item.seat === "string"
    );
  } catch {
    return [];
  }
}

export function clearCheckoutSeats(
  eventId: string | number,
  ticketId: string | number
): void {
  try {
    sessionStorage.removeItem(buildCheckoutSeatsKey(eventId, ticketId));
  } catch {}
}
