import {
  SeatingLayout,
  SeatingZone,
  StagePosition,
  VenuePresetDefinition,
  VenueType,
} from "@/types/seating";

export type ZoneTemplateSpec = Omit<SeatingZone, "ticketName"> & {
  ticketKeywords: string[];
};

export const VENUE_TYPE_META: Record<
  VenueType,
  { label: string; badgeColor: string; description: string }
> = {
  stadium: {
    label: "Stadion",
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
    description:
      "Panggung di salah satu sisi lapangan, area festival berdiri di tengah lapangan, dan tribun duduk di sisi stadion.",
  },
  indoor_arena: {
    label: "Indoor Arena",
    badgeColor: "bg-purple-50 text-purple-700 border-purple-200",
    description:
      "Panggung di ujung arena dengan area lantai (standing/seated) di tengah dan tribun bertingkat mengelilingi arena.",
  },
  convention_hall: {
    label: "Convention Hall",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
    description:
      "Panggung di bagian depan aula datar dengan tata letak fleksibel untuk standing festival maupun barisan kursi.",
  },
  auditorium: {
    label: "Auditorium",
    badgeColor: "bg-pink-50 text-pink-700 border-pink-200",
    description:
      "Panggung pertunjukan di depan dengan barisan kursi bernomor menghadap panggung serta area balkon terpisah.",
  },
  outdoor_festival: {
    label: "Outdoor Festival",
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
    description:
      "Area terbuka dengan panggung utama, zona berdiri terbagi kategori, dan area viewing khusus di sisi festival.",
  },
  custom: {
    label: "Venue Custom",
    badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
    description:
      "Konfigurasi denah bebas yang disesuaikan sendiri oleh penyelenggara event.",
  },
};

/* ====================================================================
 * TEMPLATE ZONA STANDAR SESUAI KARAKTERISTIK JENIS VENUE
 * ==================================================================== */

export function createStadiumZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-fest-vip",
      name: "Festival VIP (Lapangan Depan)",
      ticketKeywords: ["vip", "platinum", "diamond"],
      capacity: 400,
      color: "#7C3AED",
      x: 245,
      y: 120,
      width: 310,
      height: 85,
      type: "standing",
      shape: "rect",
      sectionLabel: "Lapangan Depan Panggung",
    },
    {
      id: "zone-fest-reg",
      name: "Festival General (Lapangan)",
      ticketKeywords: ["festival", "regular", "reguler", "general"],
      capacity: 800,
      color: "#EC4899",
      x: 245,
      y: 220,
      width: 310,
      height: 110,
      type: "standing",
      shape: "rect",
      sectionLabel: "Lapangan Utama",
    },
    {
      id: "zone-trib-west",
      name: "Tribun Barat",
      ticketKeywords: ["tribun barat", "tribune barat", "cat 1", "tribune", "tribun"],
      capacity: 120,
      color: "#2563EB",
      x: 82,
      y: 120,
      width: 135,
      height: 220,
      type: "seated",
      shape: "curved_left",
      rows: 10,
      cols: 12,
      rowPrefix: "W",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Sisi Barat",
    },
    {
      id: "zone-trib-east",
      name: "Tribun Timur",
      ticketKeywords: ["tribun timur", "tribune timur", "cat 1", "tribune", "tribun"],
      capacity: 120,
      color: "#0D9488",
      x: 583,
      y: 120,
      width: 135,
      height: 220,
      type: "seated",
      shape: "curved_right",
      rows: 10,
      cols: 12,
      rowPrefix: "E",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Sisi Timur",
    },
    {
      id: "zone-trib-south",
      name: "Tribun Selatan",
      ticketKeywords: ["tribun selatan", "cat 2", "tribune", "tribun"],
      capacity: 120,
      color: "#059669",
      x: 215,
      y: 356,
      width: 370,
      height: 98,
      type: "seated",
      shape: "curved_bottom",
      rows: 6,
      cols: 20,
      rowPrefix: "S",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Sisi Selatan",
    },
  ];
}

export function createIndoorArenaZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-floor-vip",
      name: "Floor VIP / Pit",
      ticketKeywords: ["vip", "platinum", "diamond"],
      capacity: 300,
      color: "#7C3AED",
      x: 255,
      y: 122,
      width: 290,
      height: 90,
      type: "standing",
      shape: "rect",
      sectionLabel: "Arena Floor Depan",
    },
    {
      id: "zone-floor-fest",
      name: "Arena Floor Festival",
      ticketKeywords: ["festival", "regular", "reguler", "general"],
      capacity: 450,
      color: "#EC4899",
      x: 255,
      y: 224,
      width: 290,
      height: 105,
      type: "standing",
      shape: "rect",
      sectionLabel: "Arena Tengah",
    },
    {
      id: "zone-arena-left",
      name: "Tribun Kiri (CAT 1A)",
      ticketKeywords: ["cat 1", "cat-1", "tribune", "tribun"],
      capacity: 96,
      color: "#2563EB",
      x: 92,
      y: 122,
      width: 138,
      height: 207,
      type: "seated",
      shape: "curved_left",
      rows: 8,
      cols: 12,
      rowPrefix: "L",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Arena Kiri",
    },
    {
      id: "zone-arena-right",
      name: "Tribun Kanan (CAT 1B)",
      ticketKeywords: ["cat 1", "cat-1", "tribune", "tribun"],
      capacity: 96,
      color: "#0D9488",
      x: 570,
      y: 122,
      width: 138,
      height: 207,
      type: "seated",
      shape: "curved_right",
      rows: 8,
      cols: 12,
      rowPrefix: "R",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Arena Kanan",
    },
    {
      id: "zone-arena-center-back",
      name: "Tribun Belakang (CAT 2)",
      ticketKeywords: ["cat 2", "cat-2", "tribune", "tribun"],
      capacity: 112,
      color: "#059669",
      x: 215,
      y: 352,
      width: 370,
      height: 100,
      type: "seated",
      shape: "curved_bottom",
      rows: 7,
      cols: 16,
      rowPrefix: "C",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Belakang Tengah",
    },
  ];
}

export function createConventionHallZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-hall-vip",
      name: "VIP Seated (Baris Depan)",
      ticketKeywords: ["vip", "platinum"],
      capacity: 96,
      color: "#7C3AED",
      x: 185,
      y: 120,
      width: 430,
      height: 100,
      type: "seated",
      shape: "rect",
      rows: 6,
      cols: 16,
      rowPrefix: "V",
      isNumbered: true,
      sectionLabel: "Hall Depan",
    },
    {
      id: "zone-hall-fest-a",
      name: "General Standing A (Kiri)",
      ticketKeywords: ["festival", "regular", "reguler", "general"],
      capacity: 400,
      color: "#EC4899",
      x: 120,
      y: 238,
      width: 265,
      height: 135,
      type: "standing",
      shape: "rect",
      sectionLabel: "Main Hall Kiri",
    },
    {
      id: "zone-hall-fest-b",
      name: "General Standing B (Kanan)",
      ticketKeywords: ["festival", "regular", "reguler", "general"],
      capacity: 400,
      color: "#059669",
      x: 415,
      y: 238,
      width: 265,
      height: 135,
      type: "standing",
      shape: "rect",
      sectionLabel: "Main Hall Kanan",
    },
    {
      id: "zone-hall-rear",
      name: "Tiered Seated Belakang",
      ticketKeywords: ["cat 2", "tribune", "tribun", "seated"],
      capacity: 100,
      color: "#2563EB",
      x: 145,
      y: 392,
      width: 510,
      height: 75,
      type: "seated",
      shape: "rect",
      rows: 5,
      cols: 20,
      rowPrefix: "T",
      isNumbered: true,
      sectionLabel: "Hall Belakang",
    },
  ];
}

export function createAuditoriumZones(withBalcony = true): ZoneTemplateSpec[] {
  const zones: ZoneTemplateSpec[] = [
    {
      id: "zone-aud-vip",
      name: "VIP Orchestra (Depan)",
      ticketKeywords: ["vip", "platinum", "diamond"],
      capacity: 90,
      color: "#7C3AED",
      x: 185,
      y: 118,
      width: 430,
      height: 95,
      type: "seated",
      shape: "rect",
      rows: 5,
      cols: 18,
      rowPrefix: "A",
      isNumbered: true,
      sectionLabel: "Orchestra Depan",
    },
    {
      id: "zone-aud-cat1",
      name: "Reguler Hall (Tengah)",
      ticketKeywords: ["cat 1", "regular", "reguler", "seated"],
      capacity: 140,
      color: "#2563EB",
      x: 145,
      y: 228,
      width: 510,
      height: 115,
      type: "seated",
      shape: "rect",
      rows: 7,
      cols: 20,
      rowPrefix: "H",
      isNumbered: true,
      sectionLabel: "Hall Utama",
    },
  ];

  if (withBalcony) {
    zones.push({
      id: "zone-aud-balcony",
      name: "Balkon (Lantai Atas)",
      ticketKeywords: ["balkon", "balcony", "cat 2", "tribun"],
      capacity: 96,
      color: "#0D9488",
      x: 120,
      y: 368,
      width: 560,
      height: 92,
      type: "seated",
      shape: "balcony",
      rows: 4,
      cols: 24,
      rowPrefix: "B",
      isNumbered: true,
      isBalcony: true,
      sectionLabel: "Area Balkon Atas",
    });
  } else {
    zones.push({
      id: "zone-aud-rear",
      name: "Hall Belakang (CAT 2)",
      ticketKeywords: ["cat 2", "regular", "reguler"],
      capacity: 110,
      color: "#059669",
      x: 130,
      y: 358,
      width: 540,
      height: 98,
      type: "seated",
      shape: "rect",
      rows: 5,
      cols: 22,
      rowPrefix: "R",
      isNumbered: true,
      sectionLabel: "Hall Belakang",
    });
  }

  return zones;
}

export function createOutdoorFestivalZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-out-vip",
      name: "VIP Front Stage",
      ticketKeywords: ["vip", "platinum"],
      capacity: 350,
      color: "#7C3AED",
      x: 200,
      y: 120,
      width: 400,
      height: 100,
      type: "standing",
      shape: "rect",
      sectionLabel: "Area Depan Panggung",
    },
    {
      id: "zone-out-fest",
      name: "Festival Ground (Umum)",
      ticketKeywords: ["festival", "regular", "reguler", "general", "early bird"],
      capacity: 1200,
      color: "#EC4899",
      x: 130,
      y: 236,
      width: 540,
      height: 155,
      type: "standing",
      shape: "rect",
      sectionLabel: "Area Festival Terbuka",
    },
    {
      id: "zone-out-lounge",
      name: "VIP Viewing Deck (Samping)",
      ticketKeywords: ["vip", "deck", "lounge", "cat 2"],
      capacity: 150,
      color: "#F59E0B",
      x: 130,
      y: 406,
      width: 540,
      height: 60,
      type: "standing",
      shape: "rect",
      sectionLabel: "Area Viewing Khusus",
    },
  ];
}

/* ====================================================================
 * TEMPLATE ZONA KHUSUS BERDASARKAN VENUE ID
 * ==================================================================== */

export function createArdhaChandraZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-ardha-front",
      name: "VIP Amfiteater (Depan)",
      ticketKeywords: ["vip", "platinum", "diamond"],
      capacity: 64,
      color: "#7C3AED",
      x: 205,
      y: 118,
      width: 390,
      height: 82,
      type: "seated",
      shape: "amphitheater_arc",
      rows: 4,
      cols: 16,
      rowPrefix: "A",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Amfiteater Bawah",
    },
    {
      id: "zone-ardha-mid",
      name: "Tribun Tengah (Setengah Lingkaran)",
      ticketKeywords: ["cat 1", "regular", "reguler", "tribun"],
      capacity: 132,
      color: "#EC4899",
      x: 130,
      y: 214,
      width: 540,
      height: 112,
      type: "seated",
      shape: "amphitheater_arc",
      rows: 6,
      cols: 22,
      rowPrefix: "M",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Amfiteater Tengah",
    },
    {
      id: "zone-ardha-upper",
      name: "Tribun Atas (Lingkar Luar)",
      ticketKeywords: ["cat 2", "festival", "regular", "reguler"],
      capacity: 130,
      color: "#0D9488",
      x: 75,
      y: 342,
      width: 650,
      height: 116,
      type: "seated",
      shape: "amphitheater_arc",
      rows: 5,
      cols: 26,
      rowPrefix: "U",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Amfiteater Atas",
    },
  ];
}

export function createGspUgmZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-gsp-center",
      name: "Area Tengah (Lantai Utama)",
      ticketKeywords: ["vip", "festival", "regular", "reguler"],
      capacity: 400,
      color: "#7C3AED",
      x: 245,
      y: 120,
      width: 310,
      height: 215,
      type: "standing",
      shape: "rect",
      sectionLabel: "Lantai Utama Tengah",
    },
    {
      id: "zone-gsp-west",
      name: "Tribun Barat (Sisi Kiri)",
      ticketKeywords: ["tribun barat", "cat 1", "tribun", "tribune"],
      capacity: 120,
      color: "#2563EB",
      x: 82,
      y: 118,
      width: 138,
      height: 222,
      type: "seated",
      shape: "rect",
      rows: 10,
      cols: 12,
      rowPrefix: "B",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Permanen Barat",
    },
    {
      id: "zone-gsp-east",
      name: "Tribun Timur (Sisi Kanan)",
      ticketKeywords: ["tribun timur", "cat 1", "tribun", "tribune"],
      capacity: 120,
      color: "#0D9488",
      x: 580,
      y: 118,
      width: 138,
      height: 222,
      type: "seated",
      shape: "rect",
      rows: 10,
      cols: 12,
      rowPrefix: "T",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Permanen Timur",
    },
    {
      id: "zone-gsp-south",
      name: "Tribun Selatan (Belakang)",
      ticketKeywords: ["tribun selatan", "cat 2", "tribun", "tribune"],
      capacity: 132,
      color: "#059669",
      x: 175,
      y: 356,
      width: 450,
      height: 104,
      type: "seated",
      shape: "rect",
      rows: 6,
      cols: 22,
      rowPrefix: "S",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Permanen Selatan",
    },
  ];
}

export function createBalairungUiZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-ui-center",
      name: "Lantai Utama (Depan Panggung)",
      ticketKeywords: ["vip", "platinum"],
      capacity: 96,
      color: "#7C3AED",
      x: 265,
      y: 122,
      width: 270,
      height: 120,
      type: "seated",
      shape: "curved_bottom",
      rows: 6,
      cols: 16,
      rowPrefix: "U",
      isNumbered: true,
      sectionLabel: "Area Tengah Depan",
    },
    {
      id: "zone-ui-left",
      name: "Tribun Melengkung Kiri",
      ticketKeywords: ["cat 1", "tribun", "tribune", "regular"],
      capacity: 96,
      color: "#2563EB",
      x: 88,
      y: 128,
      width: 145,
      height: 215,
      type: "seated",
      shape: "curved_left",
      rows: 8,
      cols: 12,
      rowPrefix: "L",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Sayap Kiri",
    },
    {
      id: "zone-ui-right",
      name: "Tribun Melengkung Kanan",
      ticketKeywords: ["cat 1", "tribun", "tribune", "regular"],
      capacity: 96,
      color: "#0D9488",
      x: 567,
      y: 128,
      width: 145,
      height: 215,
      type: "seated",
      shape: "curved_right",
      rows: 8,
      cols: 12,
      rowPrefix: "R",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Sayap Kanan",
    },
    {
      id: "zone-ui-arc-back",
      name: "Tribun Tapal Kuda (Tengah)",
      ticketKeywords: ["cat 2", "regular", "reguler", "tribun"],
      capacity: 120,
      color: "#059669",
      x: 165,
      y: 355,
      width: 470,
      height: 108,
      type: "seated",
      shape: "amphitheater_arc",
      rows: 6,
      cols: 20,
      rowPrefix: "T",
      isNumbered: true,
      isTribune: true,
      sectionLabel: "Tribun Melengkung Belakang",
    },
  ];
}

export function createBalaiSarbiniZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-sarbini-vip",
      name: "VIP Stalls (Kipas Depan)",
      ticketKeywords: ["vip", "platinum", "diamond"],
      capacity: 80,
      color: "#7C3AED",
      x: 225,
      y: 110,
      width: 350,
      height: 82,
      type: "seated",
      shape: "fan_tier",
      rows: 5,
      cols: 16,
      rowPrefix: "V",
      isNumbered: true,
      sectionLabel: "Main Hall Stalls Depan",
    },
    {
      id: "zone-sarbini-stalls",
      name: "Reguler Stalls (Kipas Tengah)",
      ticketKeywords: ["cat 1", "regular", "reguler", "stalls"],
      capacity: 120,
      color: "#2563EB",
      x: 165,
      y: 204,
      width: 470,
      height: 94,
      type: "seated",
      shape: "fan_tier",
      rows: 6,
      cols: 20,
      rowPrefix: "S",
      isNumbered: true,
      sectionLabel: "Main Hall Stalls Tengah",
    },
    {
      id: "zone-sarbini-balcony-1",
      name: "Balkon Tingkat 1 (Dress Circle)",
      ticketKeywords: ["balkon 1", "balkon", "balcony", "cat 2"],
      capacity: 96,
      color: "#0D9488",
      x: 120,
      y: 312,
      width: 560,
      height: 78,
      type: "seated",
      shape: "balcony",
      rows: 4,
      cols: 24,
      rowPrefix: "B1",
      isNumbered: true,
      isBalcony: true,
      sectionLabel: "Balkon Lantai 1",
    },
    {
      id: "zone-sarbini-balcony-2",
      name: "Balkon Tingkat 2 (Upper Balcony)",
      ticketKeywords: ["balkon 2", "balkon", "balcony", "cat 3"],
      capacity: 78,
      color: "#059669",
      x: 90,
      y: 402,
      width: 620,
      height: 74,
      type: "seated",
      shape: "balcony",
      rows: 3,
      cols: 26,
      rowPrefix: "B2",
      isNumbered: true,
      isBalcony: true,
      sectionLabel: "Balkon Lantai 2",
    },
  ];
}

export function createLmacZones(): ZoneTemplateSpec[] {
  return [
    {
      id: "zone-lmac-vip-pit",
      name: "VIP Pit (Depan Panggung)",
      ticketKeywords: ["vip", "platinum"],
      capacity: 400,
      color: "#7C3AED",
      x: 215,
      y: 112,
      width: 370,
      height: 80,
      type: "standing",
      shape: "rect",
      sectionLabel: "Pit Depan Panggung",
    },
    {
      id: "zone-lmac-deck-l",
      name: "Viewing Deck Kiri",
      ticketKeywords: ["deck", "lounge", "vip"],
      capacity: 150,
      color: "#F59E0B",
      x: 68,
      y: 116,
      width: 124,
      height: 76,
      type: "standing",
      shape: "rect",
      sectionLabel: "Area Viewing Kiri",
    },
    {
      id: "zone-lmac-deck-r",
      name: "Viewing Deck Kanan",
      ticketKeywords: ["deck", "lounge", "vip"],
      capacity: 150,
      color: "#F59E0B",
      x: 608,
      y: 116,
      width: 124,
      height: 76,
      type: "standing",
      shape: "rect",
      sectionLabel: "Area Viewing Kanan",
    },
    {
      id: "zone-lmac-main-field",
      name: "Festival Main Field",
      ticketKeywords: ["festival", "regular", "reguler", "general"],
      capacity: 1000,
      color: "#EC4899",
      x: 110,
      y: 206,
      width: 580,
      height: 128,
      type: "standing",
      shape: "fan_tier",
      sectionLabel: "Lapangan Utama Terbuka",
    },
    {
      id: "zone-lmac-open-lawn",
      name: "Open Lawn / Bukit Amfiteater",
      ticketKeywords: ["early bird", "general", "festival", "lawn"],
      capacity: 1500,
      color: "#059669",
      x: 68,
      y: 348,
      width: 664,
      height: 112,
      type: "standing",
      shape: "amphitheater_arc",
      sectionLabel: "Area Terbuka Luas Belakang",
    },
  ];
}

/* ====================================================================
 * DATABASE VENUE KONSER TERVERIFIKASI PER KOTA (24 KOTA CUANTIX)
 * Kapasitas & info tribun hanya diisi jika terverifikasi dari sumber tepercaya.
 * ==================================================================== */

export const VERIFIED_VENUES: VenuePresetDefinition[] = [
  // 1. JAKARTA
  {
    id: "jkt-sugbk",
    name: "Stadion Utama Gelora Bung Karno (SUGBK)",
    city: "Jakarta",
    address: "Jl. Pintu Satu Senayan, Gelora, Kec. Tanah Abang, Jakarta Pusat",
    venueType: "stadium",
    characteristics:
      "Stadion terbuka skala masif. Konser besar menempatkan panggung di salah satu ujung lapangan, area festival di tengah lapangan, dan tribun melingkar.",
    tribuneInfo: "Tribun melingkar penuh multi-tier (Lower & Upper Bowl).",
    verifiedCapacity: "± 77.000+ penonton (total kapasitas stadion)",
    defaultStagePosition: "top",
    hasCatwalk: true,
    defaultZones: createStadiumZones(),
  },
  {
    id: "jkt-indonesia-arena",
    name: "Indonesia Arena (GBK)",
    city: "Jakarta",
    address: "Komplek Gelora Bung Karno, Senayan, Tanah Abang, Jakarta Pusat 10270",
    venueType: "indoor_arena",
    characteristics:
      "Arena indoor modern berstandar internasional dengan kombinasi lantai arena dan tribun bertingkat mengelilingi lapangan.",
    tribuneInfo: "Tribun bertingkat permanen mengelilingi lantai arena utama.",
    verifiedCapacity: "± 16.000 – 16.500 penonton",
    defaultStagePosition: "top",
    hasCatwalk: true,
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "jkt-istora-senayan",
    name: "Istora Senayan (GBK)",
    city: "Jakarta",
    address: "Komplek GBK, Jl. Pintu Satu Senayan, Gelora, Tanah Abang, Jakarta Pusat 10270",
    venueType: "indoor_arena",
    characteristics:
      "Arena indoor legendaris untuk konser musik & festival dengan lantai tengah (standing/seated) dan tribun di sekelilingnya.",
    tribuneInfo: "Memiliki tribun penonton bertingkat di sisi kiri, kanan, dan belakang.",
    verifiedCapacity: "± 7.000 – 7.166 kursi tribun",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "jkt-tennis-indoor",
    name: "Tennis Indoor Senayan",
    city: "Jakarta",
    address: "Komplek GBK, Jl. Pintu Satu Senayan, Gelora, Tanah Abang, Jakarta Pusat 10270",
    venueType: "indoor_arena",
    characteristics:
      "Venue indoor intim hingga menengah dengan area floor depan panggung dan tribun kursi permanen.",
    tribuneInfo: "Tribun kursi permanen mengelilingi area lapangan tengah.",
    verifiedCapacity: "± 3.300 – 3.750 kursi tribun (belum termasuk floor)",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "jkt-bcis",
    name: "Beach City International Stadium (BCIS)",
    city: "Jakarta",
    address: "Kawasan Taman Impian Jaya Ancol, Jl. Pantai Karnaval Ancol, Jakarta Utara 14430",
    venueType: "indoor_arena",
    characteristics:
      "Stadion/arena indoor konser di tepi pantai Ancol dengan area lantai luas dan tribun penonton.",
    tribuneInfo: "Memiliki area tribun bertingkat menghadap panggung arena.",
    verifiedCapacity: "± 15.000 penonton (arena utama)",
    defaultStagePosition: "top",
    hasCatwalk: true,
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "jkt-jiexpo",
    name: "Jakarta International Expo (JIEXPO) Kemayoran",
    city: "Jakarta",
    address: "Jl. Benyamin Sueb, Pademangan Timur, Kec. Pademangan, Jakarta Utara",
    venueType: "convention_hall",
    characteristics:
      "Kompleks hall pameran & konser datar berskala besar (Hall D, B3/C3, serta area festival outdoor).",
    tribuneInfo: "Area hall datar fleksibel; tribun sementara opsional tergantung acara.",
    verifiedCapacity: "± 5.000 – 12.000 penonton (tergantung hall)",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "jkt-jcc",
    name: "Jakarta Convention Center (JCC / Balai Sidang)",
    city: "Jakarta",
    address: "Komplek GBK, Jl. Jend. Gatot Subroto, Tanah Abang, Jakarta Pusat",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi dan konser indoor dengan Plenary Hall & Exhibition Hall yang mendukung setup teater maupun berdiri.",
    tribuneInfo: "Plenary Hall memiliki area duduk bertingkat & balkon sesuai konfigurasi.",
    verifiedCapacity: "Hingga 15.000 penonton (keseluruhan hall)",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "jkt-balai-sarbini",
    name: "Balai Sarbini",
    city: "Jakarta",
    address: "Jl. Jenderal Sudirman Kav. 52 (Kompleks Plaza Semanggi), Setiabudi, Jakarta Selatan 12930",
    venueType: "auditorium",
    characteristics:
      "Gedung pertunjukan berbentuk kubah dengan susunan kursi kipas bertingkat menghadap panggung utama dan beberapa tingkat balkon.",
    tribuneInfo: "Tersedia area stalls berbentuk kipas serta Balkon Tingkat 1 dan Tingkat 2.",
    verifiedCapacity: "± 1.300 – 1.346 kursi",
    defaultStagePosition: "top",
    defaultZones: createBalaiSarbiniZones(),
  },

  // 2. YOGYAKARTA
  {
    id: "yog-kridosono",
    name: "Stadion Kridosono",
    city: "Yogyakarta",
    address: "Jl. Yos Sudarso No.9, Kotabaru, Kec. Gondokusuman, Kota Yogyakarta 55224",
    venueType: "stadium",
    characteristics:
      "Stadion terbuka ikonik di pusat kota Yogyakarta yang rutin menjadi lokasi festival musik dan konser skala besar.",
    tribuneInfo: "Memiliki area lapangan terbuka luas dan sisi tribun penonton.",
    verifiedCapacity: "± 10.000 – 15.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "yog-jec",
    name: "Jogja Expo Center (JEC)",
    city: "Yogyakarta",
    address: "Jl. Raya Janti, Wonocatur, Banguntapan, Bantul, DI Yogyakarta",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi & konser indoor terbesar di DIY dengan hall datar luas (Grand Bima Hall) yang fleksibel.",
    tribuneInfo: "Lantai hall datar tanpa tribun permanen; zona disesuaikan promotor.",
    verifiedCapacity: "± 5.000 – 9.000+ penonton (Grand Bima Hall)",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "yog-sportorium-umy",
    name: "Sportorium UMY",
    city: "Yogyakarta",
    address: "Kompleks Kampus Terpadu UMY, Jl. Brawijaya, Tamantirto, Kasihan, Bantul, DIY 55183",
    venueType: "indoor_arena",
    characteristics:
      "Gedung arena indoor berkapasitas besar di Yogyakarta yang sering digunakan untuk konser musik dan acara akbar.",
    tribuneInfo: "Memiliki lantai arena tengah dan area tribun indoor.",
    verifiedCapacity: "± 5.000 orang (hingga 10.000 untuk konfigurasi akbar)",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "yog-tby",
    name: "Taman Budaya Yogyakarta (Concert Hall TBY)",
    city: "Yogyakarta",
    address: "Jl. Sriwedani No.1, Ngupasan, Kec. Gondomanan, Kota Yogyakarta 55122",
    venueType: "auditorium",
    characteristics:
      "Gedung pertunjukan seni dan konser akustik/orkestra dengan tata akustik auditorium dan kursi bertingkat.",
    tribuneInfo: "Concert Hall dilengkapi susunan kursi auditorium menghadap panggung.",
    verifiedCapacity: "± 800 kursi (Concert Hall)",
    defaultStagePosition: "top",
    defaultZones: createAuditoriumZones(false),
  },
  {
    id: "yog-gsp-ugm",
    name: "Grha Sabha Pramana (GSP) UGM",
    city: "Yogyakarta",
    address: "Jl. Bhinneka Tunggal Ika No.1, Bulaksumur, Depok, Sleman, DIY 55281",
    venueType: "auditorium",
    characteristics:
      "Gedung auditorium dan aula utama di UGM dengan area tengah datar serta tribun permanen di tiga sisi (bentuk U).",
    tribuneInfo: "Dilengkapi tribun permanen di sisi timur, barat, dan selatan mengelilingi area tengah.",
    verifiedCapacity: "± 5.000 orang (ruang utama lantai 2)",
    defaultStagePosition: "top",
    defaultZones: createGspUgmZones(),
  },

  // 3. BANDUNG
  {
    id: "bdg-eldorado",
    name: "Eldorado Dome",
    city: "Bandung",
    address: "Jl. Dr. Setiabudhi No.438, Ledeng, Kec. Cidadap, Kota Bandung",
    venueType: "convention_hall",
    characteristics:
      "Convention hall indoor berkapasitas besar (70 x 39 m) yang sering menjadi pilihan konser musik nasional di Bandung.",
    tribuneInfo: "Area hall datar luas, sangat fleksibel untuk standing festival atau seated.",
    verifiedCapacity: "± 5.000 – 8.000 penonton (standing)",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "bdg-sabuga",
    name: "Sabuga ITB (Sasana Budaya Ganesha)",
    city: "Bandung",
    address: "Jl. Tamansari No.73, Lb. Siliwangi, Kec. Coblong, Kota Bandung",
    venueType: "auditorium",
    characteristics:
      "Auditorium dan pusat pertunjukan ternama di Bandung untuk konser musik, pertunjukan seni, dan konvensi.",
    tribuneInfo: "Auditorium utama dengan susunan kursi bertingkat menghadap panggung.",
    verifiedCapacity: "± 2.500 – 3.500 orang (Auditorium Utama)",
    defaultStagePosition: "top",
    defaultZones: createAuditoriumZones(true),
  },
  {
    id: "bdg-siliwangi",
    name: "Stadion Siliwangi",
    city: "Bandung",
    address: "Jl. Lombok No.10, Merdeka, Kec. Sumur Bandung, Kota Bandung",
    venueType: "stadium",
    characteristics:
      "Stadion legendaris di pusat Kota Bandung yang kerap digunakan untuk konser musik dan festival outdoor.",
    tribuneInfo: "Area lapangan terbuka dengan tribun penonton di sisi stadion.",
    verifiedCapacity: "± 25.000 – 28.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "bdg-cornerstone",
    name: "Cornerstone Auditorium",
    city: "Bandung",
    address: "Paskal Hypersquare, Jl. Pasir Kaliki No.25-27, Andir, Kota Bandung",
    venueType: "auditorium",
    characteristics:
      "Auditorium modern di dalam kompleks Paskal Hypersquare dengan layout teater maupun berdiri skala menengah.",
    tribuneInfo: null,
    verifiedCapacity: "± 1.000 – 1.500 penonton",
    defaultStagePosition: "top",
    defaultZones: createAuditoriumZones(false),
  },

  // 4. SURABAYA
  {
    id: "sby-grand-city",
    name: "Grand City Convex Surabaya",
    city: "Surabaya",
    address: "Jl. Gubeng Pojok No.1 (Jl. Walikota Mustajab No.1), Genteng, Kota Surabaya",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi dan konser indoor modern di jantung Kota Surabaya.",
    tribuneInfo: "Hall datar fleksibel untuk standing concert maupun seated arrangement.",
    verifiedCapacity: "± 3.000 – 5.000+ penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "sby-jx",
    name: "Jatim International Expo (JX International)",
    city: "Surabaya",
    address: "Jl. Ahmad Yani No.99, Margorejo, Kec. Wonocolo, Kota Surabaya",
    venueType: "convention_hall",
    characteristics:
      "Exhibition & convention hall besar untuk konser musik dan pameran di Surabaya Selatan.",
    tribuneInfo: "Lantai hall datar tanpa tribun permanen.",
    verifiedCapacity: "± 3.000 – 5.000+ penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "sby-dbl",
    name: "DBL Arena Surabaya",
    city: "Surabaya",
    address: "Jl. Ahmad Yani No.88, Ketintang, Kec. Gayungan, Kota Surabaya",
    venueType: "indoor_arena",
    characteristics:
      "Arena indoor populer dengan lantai tengah dan tribun penonton bertingkat.",
    tribuneInfo: "Tribun bertingkat mengelilingi lapangan tengah arena.",
    verifiedCapacity: "± 3.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "sby-g10n",
    name: "Stadion Gelora 10 November (Tambaksari)",
    city: "Surabaya",
    address: "Jl. Tambaksari No.17, Kec. Tambaksari, Kota Surabaya",
    venueType: "stadium",
    characteristics:
      "Stadion terbuka bersejarah di Surabaya yang digunakan untuk event dan konser skala besar.",
    tribuneInfo: "Lapangan utama dan tribun stadion.",
    verifiedCapacity: "± 20.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 5. MEDAN
  {
    id: "mdn-pemprovsu",
    name: "Gedung Serbaguna Pemprovsu",
    city: "Medan",
    address: "Jl. Williem Iskandar / Pancing, Kenangan Baru, Deli Serdang (Greater Medan)",
    venueType: "indoor_arena",
    characteristics:
      "Arena serbaguna indoor berkapasitas besar di kawasan Medan untuk konser musik skala besar.",
    tribuneInfo: "Memiliki area lantai tengah dan tribun indoor.",
    verifiedCapacity: "± 3.000 – 5.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "mdn-regale",
    name: "Regale International Convention Centre",
    city: "Medan",
    address: "Jl. H. Adam Malik No.66-68, Silalas, Kec. Medan Barat, Kota Medan",
    venueType: "convention_hall",
    characteristics:
      "Convention centre indoor modern di pusat Kota Medan untuk konser dan pertunjukan.",
    tribuneInfo: null,
    verifiedCapacity: "± 1.500 – 3.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "mdn-micc",
    name: "Medan International Convention Center (MICC)",
    city: "Medan",
    address: "Jl. Gagak Hitam No.1, Sei Sikambing B, Kec. Medan Sunggal, Kota Medan 20122",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi dan konser indoor utama di kawasan Ring Road Medan (terintegrasi dengan Santika Premiere Dyandra) dengan 2 convention hall dan 2 ballroom.",
    tribuneInfo: null,
    verifiedCapacity: "± 4.000 – 7.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "mdn-ronatama",
    name: "Graha Ronatama Convention Hall",
    city: "Medan",
    address: "Jl. Sisingamangaraja No.36, Timbang Deli, Kec. Medan Amplas, Kota Medan",
    venueType: "convention_hall",
    characteristics:
      "Convention hall indoor untuk konser dan acara skala menengah-besar di Medan.",
    tribuneInfo: null,
    verifiedCapacity: "± 1.700 – 2.500 penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },

  // 6. SEMARANG
  {
    id: "smg-jatidiri",
    name: "Stadion Jatidiri Semarang",
    city: "Semarang",
    address: "Jl. Karangrejo, Kec. Gajahmungkur, Kota Semarang",
    venueType: "stadium",
    characteristics:
      "Stadion modern utama Kota Semarang dengan lapangan luas dan tribun single seat.",
    tribuneInfo: "Tribun modern single seat mengelilingi lapangan.",
    verifiedCapacity: "± 18.000 – 25.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "smg-marina",
    name: "Marina Convention Center",
    city: "Semarang",
    address: "Jl. Marina Raya, Tawangsari, Kec. Semarang Barat, Kota Semarang",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi dan konser indoor populer di Semarang dengan layout hall datar fleksibel.",
    tribuneInfo: null,
    verifiedCapacity: "± 2.500 – 5.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "smg-utc",
    name: "UTC Convention Hall Semarang",
    city: "Semarang",
    address: "Jl. Kelud Raya No.2, Petompon, Kec. Gajahmungkur, Kota Semarang",
    venueType: "convention_hall",
    characteristics:
      "Convention hall indoor untuk konser skala menengah dan acara musik kampus/komunitas.",
    tribuneInfo: null,
    verifiedCapacity: "± 1.000 – 2.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },

  // 7. MAKASSAR
  {
    id: "mks-ccc",
    name: "Celebes Convention Center (CCC)",
    city: "Makassar",
    address: "Jl. Metro Tanjung Bunga, Kel. Panambungan, Kec. Mariso, Kota Makassar",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi dan venue konser indoor utama di Makassar dengan Main Hall luas.",
    tribuneInfo: null,
    verifiedCapacity: "± 5.000 – 10.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "mks-fourpoints",
    name: "Grand Ballroom Four Points by Sheraton Makassar",
    city: "Makassar",
    address: "Jl. Andi Djemma No.130, Banta-Bantaeng, Kec. Rappocini, Kota Makassar",
    venueType: "convention_hall",
    characteristics:
      "Ballroom & convention hall indoor berkapasitas besar yang kerap dipakai untuk konser indoor di Makassar.",
    tribuneInfo: null,
    verifiedCapacity: "± 2.000 – 3.000 orang",
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },

  // 8. DENPASAR
  {
    id: "dps-ardha-chandra",
    name: "Taman Budaya Bali (Panggung Terbuka Ardha Chandra)",
    city: "Denpasar",
    address: "Jl. Nusa Indah No.1, Kel. Panjer / Sumerta, Kec. Denpasar Timur, Kota Denpasar, Bali",
    venueType: "outdoor_festival",
    characteristics:
      "Panggung terbuka berbentuk amfiteater setengah lingkaran ikonik di Denpasar (juga tersedia Gedung Ksirarnawa untuk pertunjukan indoor).",
    tribuneInfo: "Memiliki area duduk amfiteater terbuka berbentuk setengah lingkaran menghadap panggung utama.",
    verifiedCapacity: "± 6.000 penonton (Ardha Chandra)",
    defaultStagePosition: "top",
    defaultZones: createArdhaChandraZones(),
  },
  {
    id: "dps-renon",
    name: "Lapangan Niti Mandala Renon",
    city: "Denpasar",
    address: "Panjer / Renon, Kec. Denpasar Selatan, Kota Denpasar, Bali",
    venueType: "outdoor_festival",
    characteristics:
      "Kawasan lapangan terbuka luas di pusat Denpasar yang menjadi lokasi festival musik & konser outdoor akbar.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createOutdoorFestivalZones(),
  },

  // 9. PALEMBANG
  {
    id: "plm-jakabaring",
    name: "Stadion Gelora Sriwijaya (Jakabaring)",
    city: "Palembang",
    address: "Kompleks Jakabaring Sport City, Jl. Gubernur H.A. Bastari, 15 Ulu, Kota Palembang",
    venueType: "stadium",
    characteristics:
      "Stadion berstandar internasional di Jakabaring untuk konser musik akbar dan festival skala nasional.",
    tribuneInfo: "Tribun full single seat mengelilingi lapangan stadion.",
    verifiedCapacity: "± 23.000 penonton (tribun single seat)",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "plm-bkb",
    name: "Plaza Benteng Kuto Besak (BKB)",
    city: "Palembang",
    address: "Jl. Sultan Mahmud Badaruddin II / Talang Semut, Bukit Kecil, Kota Palembang",
    venueType: "outdoor_festival",
    characteristics:
      "Area plaza terbuka ikonik di tepi Sungai Musi yang sering dipakai untuk konser musik publik dan festival.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createOutdoorFestivalZones(),
  },

  // 10. TANGERANG
  {
    id: "tng-ice-bsd",
    name: "Indonesia Convention Exhibition (ICE BSD)",
    city: "Tangerang",
    address: "Jl. BSD Grand Boulevard Raya No.1, Pagedangan, Kab. Tangerang, Banten 15339",
    venueType: "convention_hall",
    characteristics:
      "Pusat konvensi & konser terbesar di Indonesia dengan beberapa hall indoor raksasa dan area festival outdoor.",
    tribuneInfo: "Hall datar fleksibel; sering menggunakan stage besar, catwalk, dan standing/tiered seating.",
    verifiedCapacity: "± 5.000 – 15.000+ penonton (tergantung hall)",
    defaultStagePosition: "top",
    hasCatwalk: true,
    defaultZones: createConventionHallZones(),
  },
  {
    id: "tng-titan",
    name: "Titan Center Bintaro",
    city: "Tangerang",
    address: "Jl. Boulevard Bintaro Jaya Blok B7/B1 No.5, Sektor 7, Pondok Aren, Tangerang Selatan 15220",
    venueType: "auditorium",
    characteristics:
      "Auditorium eksklusif untuk pertunjukan teater, konser intim, dan showcase musik dengan kursi bernomor.",
    tribuneInfo: "Auditorium duduk menghadap panggung.",
    verifiedCapacity: "± 414 kursi (Auditorium Utama)",
    defaultStagePosition: "top",
    defaultZones: createAuditoriumZones(false),
  },

  // 11. BOGOR
  {
    id: "bgr-sicc",
    name: "Sentul International Convention Center (SICC)",
    city: "Bogor",
    address: "Jl. Jend. Sudirman No.1, Sentul City, Babakan Madang, Kab. Bogor 16810",
    venueType: "indoor_arena",
    characteristics:
      "Convention center & arena konser indoor berskala besar yang menjadi favorit konser artis nasional & mancanegara.",
    tribuneInfo: "Memiliki Main Hall dengan lantai datar serta tribun bertingkat mengelilingi aula.",
    verifiedCapacity: "± 10.000 – 12.000 penonton (Main Hall)",
    defaultStagePosition: "top",
    hasCatwalk: true,
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "bgr-lmac",
    name: "Lido Music & Arts Center (LMAC)",
    city: "Bogor",
    address: "Kawasan Ekonomi Khusus MNC Lido City, Cigombong, Kab. Bogor",
    venueType: "outdoor_festival",
    characteristics:
      "Amphitheater musik dan area festival outdoor yang sangat luas dan terbuka dengan kontur area penonton melebar.",
    tribuneInfo: null,
    verifiedCapacity: "± 50.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createLmacZones(),
  },

  // 12. BEKASI
  {
    id: "bks-patriot",
    name: "Stadion Patriot Candrabhaga",
    city: "Bekasi",
    address: "Jl. Ahmad Yani No.1, Marga Jaya, Kec. Bekasi Selatan, Kota Bekasi 17141",
    venueType: "stadium",
    characteristics:
      "Stadion utama dan kawasan plaza di Kota Bekasi yang rutin menjadi venue festival musik dan konser besar.",
    tribuneInfo: "Stadion terbuka dengan tribun di sisi-sisi lapangan.",
    verifiedCapacity: "± 30.000+ penonton",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 13. DEPOK
  {
    id: "dpk-balairung-ui",
    name: "Balairung Universitas Indonesia (UI)",
    city: "Depok",
    address: "Kompleks Kampus UI Depok, Pondok Cina, Kec. Beji, Kota Depok 16424",
    venueType: "auditorium",
    characteristics:
      "Aula besar berbentuk tapal kuda milik Universitas Indonesia dengan tribun melingkar/setengah lingkaran menghadap panggung.",
    tribuneInfo: "Dilengkapi area tribun melengkung permanen mengelilingi lantai utama.",
    verifiedCapacity: "± 2.500 kursi tribun",
    defaultStagePosition: "top",
    defaultZones: createBalairungUiZones(),
  },
  {
    id: "dpk-makara-ui",
    name: "Makara Art Center Universitas Indonesia",
    city: "Depok",
    address: "Kompleks Kampus UI Depok, Pondok Cina, Kec. Beji, Kota Depok 16424",
    venueType: "auditorium",
    characteristics:
      "Gedung pertunjukan seni, teater, dan konser musik indoor di Kampus UI Depok.",
    tribuneInfo: null,
    verifiedCapacity: "± 500 – 1.000 orang",
    defaultStagePosition: "top",
    defaultZones: createAuditoriumZones(false),
  },

  // 14. MALANG
  {
    id: "mlg-umm-dome",
    name: "UMM Dome (Universitas Muhammadiyah Malang)",
    city: "Malang",
    address: "Jl. Raya Tlogomas No.246, Tlogomas, Kec. Lowokwaru, Kota Malang",
    venueType: "indoor_arena",
    characteristics:
      "Gedung arena kubah ikonik di Malang yang sering menjadi pusat konser indoor besar.",
    tribuneInfo: "Memiliki area arena tengah dan tribun melingkar di bagian atas.",
    verifiedCapacity: "± 5.000 – 6.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "mlg-gajayana",
    name: "Stadion Gajayana Malang",
    city: "Malang",
    address: "Jl. Tenis No.4, Kauman, Kec. Klojen, Kota Malang",
    venueType: "stadium",
    characteristics:
      "Stadion terbuka di tengah Kota Malang yang sering digunakan untuk festival musik dan konser akbar.",
    tribuneInfo: "Area lapangan terbuka dan tribun stadion.",
    verifiedCapacity: "± 25.000 – 35.000 penonton",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "mlg-rampal",
    name: "Lapangan Rampal Malang",
    city: "Malang",
    address: "Jl. Panglima Sudirman No.64, Kesatrian, Kec. Blimbing, Kota Malang 65111",
    venueType: "outdoor_festival",
    characteristics:
      "Lapangan terbuka luas di Kota Malang yang populer untuk konser musik massal dan festival outdoor.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createOutdoorFestivalZones(),
  },

  // 15. BATAM
  {
    id: "btm-temenggung",
    name: "Sport Hall Temenggung Abdul Jamal",
    city: "Batam",
    address: "Muka Kuning, Kec. Sei Beduk, Kota Batam, Kepulauan Riau",
    venueType: "indoor_arena",
    characteristics:
      "Gedung arena indoor utama di Batam yang rutin dipakai untuk konser musik indoor dan event besar.",
    tribuneInfo: "Arena indoor dengan area floor dan tribun penonton.",
    verifiedCapacity: "± 3.000 – 5.000 orang",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },

  // 16. PEKANBARU
  {
    id: "pku-gelanggang-remaja",
    name: "Gelanggang Remaja Pekanbaru",
    city: "Pekanbaru",
    address: "Jl. Jenderal Sudirman, Simpang Tiga, Kec. Bukit Raya, Kota Pekanbaru, Riau",
    venueType: "indoor_arena",
    characteristics:
      "Gedung serbaguna arena indoor di Pekanbaru yang sering dipakai untuk konser musik dan event hiburan.",
    tribuneInfo: "Dilengkapi arena tengah dan tribun sisi dalam gedung.",
    verifiedCapacity: "± 3.000 – 4.000 orang",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "pku-purna-mtq",
    name: "Bandar Seni Raja Ali Haji (Purna MTQ)",
    city: "Pekanbaru",
    address: "Jl. Jenderal Sudirman, Tangkerang Selatan, Kec. Bukit Raya, Kota Pekanbaru, Riau",
    venueType: "outdoor_festival",
    characteristics:
      "Kompleks seni dan ruang terbuka di Pekanbaru dengan panggung outdoor untuk festival dan konser besar.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createOutdoorFestivalZones(),
  },

  // 17. BANDAR LAMPUNG
  {
    id: "bdl-pkor",
    name: "PKOR Way Halim (Kompleks Sumpah Pemuda)",
    city: "Bandar Lampung",
    address: "Way Halim Permai, Kec. Way Halim, Kota Bandar Lampung, Lampung",
    venueType: "outdoor_festival",
    characteristics:
      "Kawasan terbuka utama di Bandar Lampung yang menjadi pusat festival musik dan konser skala besar.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createOutdoorFestivalZones(),
  },
  {
    id: "bdl-pahoman",
    name: "Stadion Pahoman Bandar Lampung",
    city: "Bandar Lampung",
    address: "Jl. Ir. H. Juanda, Kel. Pahoman, Kec. Teluk Betung Utara, Kota Bandar Lampung, Lampung",
    venueType: "stadium",
    characteristics:
      "Stadion di pusat kota Bandar Lampung yang kerap dipakai untuk acara luar ruang.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 18. PADANG
  {
    id: "pdg-agus-salim",
    name: "Stadion GOR Haji Agus Salim",
    city: "Padang",
    address: "Jl. Rasuna Said, Rimbo Kaluang, Kec. Padang Barat, Kota Padang, Sumatera Barat",
    venueType: "stadium",
    characteristics:
      "Kompleks stadion utama di Padang yang area halaman dan lapangannya sering digunakan untuk konser musik nasional.",
    tribuneInfo: "Tersedia area lapangan dan tribun stadion.",
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 19. BANJARMASIN
  {
    id: "bdj-17-mei",
    name: "Stadion 17 Mei Banjarmasin",
    city: "Banjarmasin",
    address: "Jl. Zafri Zamzam, Kota Banjarmasin, Kalimantan Selatan",
    venueType: "stadium",
    characteristics:
      "Stadion utama di Banjarmasin untuk kegiatan olahraga dan event luar ruang skala besar.",
    tribuneInfo: "Area lapangan dengan tribun penonton stadion.",
    verifiedCapacity: "± 12.000 – 30.000 penonton (tergantung konfigurasi tribun)",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "bdj-sultan-suriansyah",
    name: "Gedung Sultan Suriansyah",
    city: "Banjarmasin",
    address: "Jl. Brigjen H. Hasan Basri (Kayu Tangi), Kel. Pangeran, Kec. Banjarmasin Utara, Kota Banjarmasin",
    venueType: "auditorium",
    characteristics:
      "Gedung pertunjukan seni dan acara indoor di Banjarmasin untuk konser indoor skala menengah.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createAuditoriumZones(false),
  },

  // 20. SAMARINDA
  {
    id: "smd-kadri-oening",
    name: "Stadion Gelora Kadri Oening (Sempaja)",
    city: "Samarinda",
    address: "Jl. K.H. Wahid Hasyim 1, Sempaja Selatan, Samarinda Utara, Kota Samarinda",
    venueType: "stadium",
    characteristics:
      "Kompleks olahraga & stadion di Samarinda yang menjadi pusat konser musik outdoor skala nasional dan festival.",
    tribuneInfo: "Memiliki area lapangan dan tribun stadion serta GOR indoor di kompleks yang sama.",
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "smd-palaran",
    name: "Stadion Utama Kaltim (Palaran)",
    city: "Samarinda",
    address: "Jl. Stadion Utama Kaltim, Kel. Simpang Pasir, Kec. Palaran, Kota Samarinda",
    venueType: "stadium",
    characteristics:
      "Stadion berskala masif di Samarinda untuk acara publik dan konser akbar.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 21. BALIKPAPAN
  {
    id: "bpn-dome",
    name: "BSCC Dome Balikpapan",
    city: "Balikpapan",
    address: "Jl. Pangreh Praja I No.43 / Ruhui Rahayu, Sepinggan, Balikpapan Selatan, Kota Balikpapan",
    venueType: "indoor_arena",
    characteristics:
      "Gedung arena indoor dan konvensi terbesar di Balikpapan yang menjadi rujukan utama konser musik indoor.",
    tribuneInfo: "Memiliki lantai aula utama serta kursi tribun permanen di sisi arena.",
    verifiedCapacity: "± 2.500 kursi tribun (hingga 5.000 orang total gedung)",
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "bpn-batakan",
    name: "Stadion Batakan Balikpapan",
    city: "Balikpapan",
    address: "Jl. Mulawarman, Kel. Manggar, Kec. Balikpapan Timur, Kota Balikpapan",
    venueType: "stadium",
    characteristics:
      "Stadion modern berstandar internasional di Balikpapan untuk konser atau festival skala besar.",
    tribuneInfo: "Tribun full single seat bertingkat mengelilingi lapangan.",
    verifiedCapacity: "± 40.000 – 42.000 penonton (single seat)",
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 22. PONTIANAK
  {
    id: "ptk-pcc",
    name: "Pontianak Convention Center (PCC)",
    city: "Pontianak",
    address: "Jl. Sultan Syarif Abdurrahman No.7-9, Darat Sekip / Darus Salam, Kec. Pontianak Kota, Kota Pontianak",
    venueType: "convention_hall",
    characteristics:
      "Gedung konvensi indoor utama di Pontianak untuk konser musik, pameran, dan acara besar.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "ptk-pangsuma",
    name: "GOR Pangsuma Pontianak",
    city: "Pontianak",
    address: "Jl. Jenderal Ahmad Yani, Kel. Akcaya, Kec. Pontianak Selatan, Kota Pontianak",
    venueType: "indoor_arena",
    characteristics:
      "Gelanggang olahraga indoor yang sering difungsikan sebagai venue konser musik berkapasitas ribuan penonton.",
    tribuneInfo: "Memiliki arena tengah dan tribun penonton.",
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
  {
    id: "ptk-ssa",
    name: "Stadion Sultan Syarif Abdurrahman (SSA)",
    city: "Pontianak",
    address: "Jl. Jenderal Ahmad Yani, Kel. Akcaya, Kec. Pontianak Selatan, Kota Pontianak",
    venueType: "stadium",
    characteristics:
      "Kompleks stadion utama di tengah Kota Pontianak untuk konser musik outdoor dan festival besar.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 23. MANADO
  {
    id: "mdc-gkic",
    name: "Grand Kawanua International City (GKIC) Convention Hall",
    city: "Manado",
    address: "Jl. A.A. Maramis, Kel. Paniki Bawah / Kairagi Dua, Kec. Mapanget, Kota Manado",
    venueType: "convention_hall",
    characteristics:
      "Convention hall representatif di Manado untuk penyelenggaraan konser indoor dan MICE.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createConventionHallZones(),
  },
  {
    id: "mdc-klabat",
    name: "Stadion Klabat Manado",
    city: "Manado",
    address: "Jl. Stadion Selatan No.9, Kel. Ranotana, Kec. Sario, Kota Manado",
    venueType: "stadium",
    characteristics:
      "Stadion di pusat Kota Manado yang digunakan untuk konser luar ruang dan event massal.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },

  // 24. JAYAPURA
  {
    id: "djj-mandala",
    name: "Stadion Mandala Jayapura",
    city: "Jayapura",
    address: "Jl. Samudra, Kel. Mandala, Kec. Jayapura Utara, Kota Jayapura, Papua",
    venueType: "stadium",
    characteristics:
      "Stadion utama di Kota Jayapura untuk event besar luar ruangan.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createStadiumZones(),
  },
  {
    id: "djj-cenderawasih",
    name: "GOR Cenderawasih Jayapura",
    city: "Jayapura",
    address: "Jl. Dr. Sam Ratulangi (Kawasan Dok II), Kel. Bayangkara, Kec. Jayapura Utara, Kota Jayapura, Papua",
    venueType: "indoor_arena",
    characteristics:
      "Gelanggang olahraga indoor di Kota Jayapura untuk event dan konser skala menengah.",
    tribuneInfo: null,
    verifiedCapacity: null,
    defaultStagePosition: "top",
    defaultZones: createIndoorArenaZones(),
  },
];

export function getVenuesByCity(city: string): VenuePresetDefinition[] {
  const normalized = city.trim().toLowerCase();
  if (!normalized) return [];
  return VERIFIED_VENUES.filter(
    (v) => v.city.trim().toLowerCase() === normalized
  );
}

export function getVenueById(venueId?: string | null): VenuePresetDefinition | undefined {
  if (!venueId) return undefined;
  return VERIFIED_VENUES.find((v) => v.id === venueId);
}

export function matchTicketNameByKeywords(
  availableTickets: Array<{ name: string }>,
  keywords: string[]
): string {
  for (const kw of keywords) {
    const target = kw.toLowerCase();
    const found = availableTickets.find((t) =>
      t.name.trim().toLowerCase().includes(target)
    );
    if (found && found.name.trim()) {
      return found.name.trim();
    }
  }
  return "";
}

export function getTemplateZonesForVenueType(
  venueType: VenueType
): ZoneTemplateSpec[] {
  switch (venueType) {
    case "stadium":
      return createStadiumZones();
    case "indoor_arena":
      return createIndoorArenaZones();
    case "convention_hall":
      return createConventionHallZones();
    case "auditorium":
      return createAuditoriumZones(true);
    case "outdoor_festival":
      return createOutdoorFestivalZones();
    default:
      return createConventionHallZones();
  }
}

export function getVenueSpecificZones(
  venueId?: string | null,
  venueType: VenueType = "convention_hall"
): ZoneTemplateSpec[] {
  if (venueId) {
    const matched = getVenueById(venueId);
    if (matched) return matched.defaultZones;
  }
  return getTemplateZonesForVenueType(venueType);
}

export function buildZonesFromSpecs(
  specs: ZoneTemplateSpec[],
  availableTickets: Array<{ name: string }>
): SeatingZone[] {
  return specs.map(({ ticketKeywords, ...zone }) => ({
    ...zone,
    ticketName: matchTicketNameByKeywords(availableTickets, ticketKeywords),
  }));
}

export function buildVenueSeatingLayout(
  venue: VenuePresetDefinition,
  availableTickets: Array<{ name: string }>
): SeatingLayout {
  const zones = buildZonesFromSpecs(venue.defaultZones, availableTickets);
  const totalCapacity = zones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0);

  return {
    preset: venue.venueType,
    venueId: venue.id,
    venueName: venue.name,
    venueType: venue.venueType,
    stagePosition: venue.defaultStagePosition,
    stageLabel: "PANGGUNG UTAMA / MAIN STAGE",
    hasCatwalk: Boolean(venue.hasCatwalk),
    total_capacity: totalCapacity,
    zones,
    venueMeta: {
      city: venue.city,
      address: venue.address,
      characteristics: venue.characteristics,
      tribuneInfo: venue.tribuneInfo,
      verifiedCapacity: venue.verifiedCapacity,
    },
  };
}

export function getDefaultStagePositionForType(venueType: VenueType): StagePosition {
  switch (venueType) {
    case "stadium":
    case "indoor_arena":
    case "convention_hall":
    case "auditorium":
    case "outdoor_festival":
    default:
      return "top";
  }
}
