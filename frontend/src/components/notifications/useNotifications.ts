
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { NotificationType, NotificationView } from "./data";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const CHANGE_EVENT = "cuantix:notifications-change";

type ApiNotification = {
  id: number | string;
  type: NotificationType;
  title: string;
  message: string;
  href?: string | null;
  is_read: boolean;
  created_at: string;
};

type ApiResponse = {
  message?: string;
  data?: ApiNotification[];
};

function formatTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "";

  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  if (hours < 24) return `${hours} jam lalu`;
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function mapNotification(item: ApiNotification): NotificationView {
  return {
    id: String(item.id),
    type: item.type,
    title: item.title,
    message: item.message,
    href: item.href || undefined,
    time: formatTime(item.created_at),
    read: item.is_read,
  };
}

export function useNotifications() {
  const [items, setItems] = useState<NotificationView[]>([]);
  const [ready, setReady] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/notifications`, {
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Gagal mengambil notifikasi.");
      }

      const result: ApiResponse = await response.json();
      setItems((result.data ?? []).map(mapNotification));
    } catch (error) {
      console.error("Fetch notifications error:", error);
      setItems([]);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    function sync() {
      fetchNotifications();
    }

    window.addEventListener(CHANGE_EVENT, sync);

    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
    };
  }, [fetchNotifications]);

  const unreadCount = useMemo(
    () => (ready ? items.filter((item) => !item.read).length : 0),
    [items, ready]
  );

  const markRead = useCallback(async (id: string) => {
    const previousItems = items;

    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, read: true } : item
      )
    );

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/${id}/read`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) throw new Error("Gagal menandai notifikasi.");
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch (error) {
      console.error("Mark notification read error:", error);
      setItems(previousItems);
    }
  }, [items]);

  const markAllRead = useCallback(async () => {
    const previousItems = items;

    setItems((current) =>
      current.map((item) => ({ ...item, read: true }))
    );

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/read-all`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) throw new Error("Gagal menandai semua notifikasi.");

      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch (error) {
      console.error("Mark all notifications read error:", error);
      setItems(previousItems);
    }
  }, [items]);

  const remove = useCallback(async (id: string) => {
    const previousItems = items;

    setItems((current) => current.filter((item) => item.id !== id));

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/${id}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) throw new Error("Gagal menghapus notifikasi.");

      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch (error) {
      console.error("Delete notification error:", error);
      setItems(previousItems);
    }
  }, [items]);

  return {
    items,
    unreadCount,
    ready,
    markRead,
    markAllRead,
    remove,
  };
}
