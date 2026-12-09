export type VenueType =
  | "stadium"
  | "indoor_arena"
  | "convention_hall"
  | "auditorium"
  | "outdoor_festival"
  | "custom";

export type StagePosition = "top" | "bottom" | "left" | "right";

export type ZoneShape =
  | "rect"
  | "curved_top"
  | "curved_bottom"
  | "curved_left"
  | "curved_right"
  | "balcony"
  | "fan_tier"
  | "amphitheater_arc";

export type SeatingPreset =
  | "stadium"
  | "indoor_arena"
  | "convention_hall"
  | "auditorium"
  | "outdoor_festival"
  | "standing_seated"
  | "all_seated"
  | "festival_ground"
  | string;

export type SeatingZone = {
  id: string;
  name: string;
  ticketName: string;
  capacity: number;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: "standing" | "seated";
  shape?: ZoneShape;
  rows?: number;
  cols?: number;
  rowPrefix?: string;
  isNumbered?: boolean;
  isBalcony?: boolean;
  isTribune?: boolean;
  sectionLabel?: string;
  gate?: string;
};

export type VenueMeta = {
  city?: string;
  address?: string;
  characteristics?: string;
  tribuneInfo?: string | null;
  verifiedCapacity?: string | null;
};

export type SeatingLayout = {
  preset?: SeatingPreset;
  venueId?: string;
  venueName?: string;
  venueType?: VenueType;
  stagePosition?: StagePosition;
  stageLabel?: string;
  hasCatwalk?: boolean;
  total_capacity?: number;
  svg_string?: string;
  image_url?: string | null;
  zones?: SeatingZone[];
  venueMeta?: VenueMeta;
};

export type BookedSeatRecord = {
  section: string | null;
  seat: string;
  ticket_type_id?: number | string | null;
};

export type SelectedSeatItem = {
  zoneId: string;
  section: string;
  seat: string;
};

export type VenuePresetDefinition = {
  id: string;
  name: string;
  city: string;
  address: string;
  venueType: Exclude<VenueType, "custom">;
  characteristics: string;
  tribuneInfo: string | null;
  verifiedCapacity: string | null;
  defaultStagePosition: StagePosition;
  hasCatwalk?: boolean;
  defaultZones: Array<Omit<SeatingZone, "ticketName"> & { ticketKeywords: string[] }>;
};
