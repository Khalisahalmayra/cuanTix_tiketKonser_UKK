
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import AccountSidebar, { type AccountUser } from "@/components/account/AccountSidebar";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const TITLE_GRADIENT = "linear-gradient(90deg,#E91E8C 0%,#5B1AA8 100%)";
const BUTTON_PINK = "#EC407A";

type WishlistEvent = {
  id: number;
  title?: string;
  name?: string;
  slug?: string;
  banner_url?: string | null;
  poster_url?: string | null;
  city?: string | null;
  venue?: string | null;
  start_at?: string | null;
  status?: string | null;
};

type WishlistItem = {
  id: number;
  event_id: number;
  created_at?: string;
  event: WishlistEvent | null;
};

export default function WishlistPage() {
  const router = useRouter();

  const [user, setUser] = useState<AccountUser>({
    nama: "Pengguna",
    tipe: "Personal",
    foto: "",
  });

  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Ambil data pengguna
  useEffect(() => {
    let active = true;

    async function fetchUser() {
      try {
        const res = await fetch(`${API_URL}/api/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!res.ok) return;

        const data = await res.json();

        if (active && data.user) {
          setUser({
            nama: data.user.name || "Pengguna",
            tipe: data.user.role === "admin" ? "Admin" : "Personal",
            foto: "",
          });
        }
      } catch (error) {
        console.error("Gagal mengambil data pengguna:", error);
      }
    }

    fetchUser();

    return () => {
      active = false;
    };
  }, []);

  // Ambil wishlist dari backend
  const fetchWishlist = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const res = await fetch(`${API_URL}/api/wishlists`, {
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(
          result.message || "Gagal mengambil wishlist."
        );
      }

      setWishlist(result.data || []);
    } catch (error) {
      console.error("Gagal mengambil wishlist:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengambil wishlist."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  // Hapus event dari wishlist
  async function handleDelete(eventId: number) {
    if (deletingId !== null) return;

    try {
      setDeletingId(eventId);

      const res = await fetch(
        `${API_URL}/api/wishlists/${eventId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const result = await res.json();

      if (!res.ok) {
        throw new Error(
          result.message || "Gagal menghapus wishlist."
        );
      }

      setWishlist((current) =>
        current.filter((item) => item.event_id !== eventId)
      );
    } catch (error) {
      console.error("Gagal menghapus wishlist:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Gagal menghapus wishlist."
      );
    } finally {
      setDeletingId(null);
    }
  }

  // Format tanggal event
  function formatDate(date?: string | null) {
    if (!date) return "Tanggal belum tersedia";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Tanggal belum tersedia";
    }

    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsedDate);
  }

  return (
    <div
      className="min-h-screen bg-[#F2F2F2]"
      style={{ fontFamily: "'Poppins', 'Inter', sans-serif" }}
    >
      <HomeNavbar />

      <main className="flex flex-col gap-8 px-5 py-8 sm:px-8 lg:flex-row lg:px-16">
        {/* SIDEBAR */}
        <AccountSidebar user={user} active="wishlist" />

        {/* KONTEN */}
        <div className="min-w-0 flex-1">
          <h1
            className="inline-block text-[22px] font-bold"
            style={{
              backgroundImage: TITLE_GRADIENT,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Wishlist Kamu
          </h1>

          <p className="mt-1 text-[13px] text-gray-700">
            Simpan event favoritmu di sini
          </p>

          {/* LOADING */}
          {loading && (
            <section className="mt-6 rounded-[10px] bg-white px-6 py-16 text-center shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
              <p className="text-sm text-gray-500">
                Memuat wishlist...
              </p>
            </section>
          )}

          {/* ERROR */}
          {!loading && error && (
            <section className="mt-6 rounded-[10px] bg-white px-6 py-12 text-center shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
              <p className="text-sm text-red-500">{error}</p>

              <button
                onClick={fetchWishlist}
                className="mt-4 rounded-full px-6 py-2 text-sm font-semibold text-white"
                style={{ background: BUTTON_PINK }}
              >
                Coba Lagi
              </button>
            </section>
          )}

          {/* EMPTY STATE */}
          {!loading && !error && wishlist.length === 0 && (
            <section className="mt-6 flex flex-col items-center gap-3 rounded-[10px] bg-white px-6 py-16 text-center shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
              <GradientIcon type="heart" size={48} />

              <p className="text-[15px] font-bold text-gray-900">
                Wishlist kamu masih kosong
              </p>

              <p className="max-w-sm text-[12px] text-gray-600">
                Tekan ikon hati pada event yang kamu suka, supaya
                mudah ditemukan lagi nanti.
              </p>

              <button
                onClick={() => router.push("/home")}
                className="mt-2 h-[36px] rounded-full px-8 text-[13px] font-semibold text-white shadow-md transition-opacity hover:opacity-90"
                style={{ background: BUTTON_PINK }}
              >
                Cari Event
              </button>
            </section>
          )}

          {/* DAFTAR WISHLIST */}
          {!loading && !error && wishlist.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {wishlist.map((item) => {
                const event = item.event;

                if (!event) return null;

                const image =
                  event.poster_url || event.banner_url;

                return (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-xl bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]"
                  >
                    {/* POSTER */}
                    <div className="relative h-[190px] overflow-hidden bg-gray-100">
                      {image ? (
                        <img
                          src={image}
                          alt={event.title || event.name || "Poster event"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <GradientIcon type="ticket" size={42} />
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(item.event_id)}
                        disabled={deletingId === item.event_id}
                        aria-label="Hapus dari wishlist"
                        title="Hapus dari wishlist"
                        className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md transition-transform hover:scale-110 disabled:opacity-50"
                      >
                        <GradientIcon
                          type="heart"
                          size={21}
                          filled
                        />
                      </button>
                    </div>

                    {/* DETAIL EVENT */}
                    <div className="p-4">
                      <h2 className="line-clamp-2 text-[15px] font-bold text-gray-900">
                        {event.title || event.name || "Event tanpa nama"}
                      </h2>

                      <div className="mt-3 space-y-2 text-[12px] text-gray-600">
                        <div className="flex items-center gap-2">
                          <span>📅</span>
                          <span>{formatDate(event.start_at)}</span>
                        </div>

                        {(event.venue || event.city) && (
                          <div className="flex items-center gap-2">
                            <span>📍</span>
                            <span>
                              {[event.venue, event.city]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (event.slug) {
                              router.push(`/detail-tiket/${event.slug}`);
                            } else {
                              alert("Slug event tidak tersedia.");
                            }
                          }}
                          className="h-9 flex-1 rounded-full text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
                          style={{ background: BUTTON_PINK }}
                        >
                          Lihat Event
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(item.event_id)}
                          disabled={deletingId === item.event_id}
                          className="h-9 rounded-full border border-gray-200 px-4 text-[12px] font-semibold text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-50"
                        >
                          {deletingId === item.event_id
                            ? "Menghapus..."
                            : "Hapus"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
