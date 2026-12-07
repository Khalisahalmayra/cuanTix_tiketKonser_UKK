
import type { GradientIconType } from "@/components/icon/GradientIcon";

export type NotificationType =
  | "pembayaran"
  | "tiket"
  | "event"
  | "promo"
  | "sistem";

export type NotificationData = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  time: string;
  href?: string;
};

export type NotificationView = NotificationData & {
  read: boolean;
};

export const TYPE_META: Record<
  NotificationType,
  { label: string; icon: GradientIconType }
> = {
  pembayaran: { label: "Pembayaran", icon: "creditCard" },
  tiket: { label: "Tiket", icon: "ticket" },
  event: { label: "Event", icon: "calendar" },
  promo: { label: "Promo", icon: "megaphone" },
  sistem: { label: "Info", icon: "info" },
};
