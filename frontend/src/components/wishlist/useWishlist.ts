
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

type WishlistItem = {
  id: number;
  event_id: number;
  created_at?: string;
};

type WishlistResponse = {
  message?: string;
  data?: WishlistItem[];
};

export function useWishlist(eventId: string) {
  const [wishlisted, setWishlisted] = useState(false);
  const [loading, setLoading] = useState(true);
  const updating = useRef(false);

  // Ambil status wishlist dari database
  useEffect(() => {
    let active = true;

    async function fetchWishlist() {
      setLoading(true);

      try {
        const response = await fetch(`${API_URL}/api/wishlists`, {
          method: "GET",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          throw new Error("Gagal mengambil data wishlist.");
        }

        const result: WishlistResponse = await response.json();

        const isWishlisted = (result.data ?? []).some(
          (item) => String(item.event_id) === String(eventId)
        );

        if (active) {
          setWishlisted(isWishlisted);
        }
      } catch (error) {
        console.error("Fetch wishlist error:", error);

        if (active) {
          setWishlisted(false);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (eventId) {
      fetchWishlist();
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [eventId]);

  /**
   * Toggle wishlist.
   * Mengembalikan status baru secara langsung agar tetap kompatibel
   * dengan WishlistButton.tsx yang sudah ada.
   */
  const toggle = useCallback((): boolean => {
    if (!eventId || loading || updating.current) {
      return wishlisted;
    }

    const previousStatus = wishlisted;
    const nextStatus = !previousStatus;
    const numericEventId = Number(eventId);

    if (!Number.isInteger(numericEventId) || numericEventId <= 0) {
      console.error("Event ID tidak valid:", eventId);
      return previousStatus;
    }

    // Update UI terlebih dahulu
    setWishlisted(nextStatus);
    updating.current = true;

    async function updateWishlist() {
      try {
        const response = await fetch(
          nextStatus
            ? `${API_URL}/api/wishlists`
            : `${API_URL}/api/wishlists/${numericEventId}`,
          {
            method: nextStatus ? "POST" : "DELETE",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            ...(nextStatus
              ? {
                  body: JSON.stringify({
                    event_id: numericEventId,
                  }),
                }
              : {}),
          }
        );

        if (!response.ok) {
          const result = await response.json().catch(() => null);

          throw new Error(
            result?.message || "Gagal memperbarui wishlist."
          );
        }
      } catch (error) {
        console.error("Update wishlist error:", error);

        // Kembalikan status jika API gagal
        setWishlisted(previousStatus);
      } finally {
        updating.current = false;
      }
    }

    updateWishlist();

    return nextStatus;
  }, [eventId, loading, wishlisted]);

  return {
    wishlisted,
    toggle,
    loading,
  };
}
