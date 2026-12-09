import { LucideIcon } from "lucide-react";
import type {
  SeatingZone,
  SeatingPreset,
  VenueType,
  StagePosition,
  VenueMeta,
  VenuePresetDefinition,
} from "@/types/seating";

export type {
  SeatingZone,
  SeatingPreset,
  VenueType,
  StagePosition,
  VenueMeta,
  VenuePresetDefinition,
};

export type TicketItem = {
  id?: number | string;
  name: string;
  price: number;
  quota: number;
  sold?: number;
  description: string;
  sale_start: string;
  sale_end: string;
  is_active: boolean;
  color: string;
  gate: string;
};

export type CategoryItem = {
  id: number;
  name: string;
  icon: LucideIcon;
  color: string;
  bg: string;
};

export type TicketPreset = {
  name: string;
  price: number;
  quota: number;
  color: string;
  description: string;
};

export type ZoneColor = {
  label: string;
  hex: string;
};

export type StepItem = {
  id: number;
  label: string;
  anchor: string;
};

export type DurationInfo = {
  text: string;
  durationText: string;
  isValid: boolean;
};
