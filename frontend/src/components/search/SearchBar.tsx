"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Search, X } from "lucide-react";

import GradientIcon from "@/components/icon/GradientIcon";
import { fetchEvents, type Event } from "@/data/events";

type SearchBarProps = {
  placeholder?: string;
  onOpenChange?: (open: boolean) => void;
};

function useOutsideClose(
  ref: React.RefObject<HTMLDivElement | null>,
  onClose: () => void
) {
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }

    document.addEventListener("mousedown", handle);

    return () => {
      document.removeEventListener("mousedown", handle);
    };
  }, [ref, onClose]);
}

export default function SearchBar({
  placeholder = "Cari konser, artis, atau kota favoritmu...",
  onOpenChange,
}: SearchBarProps) {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const wrapperRef = useRef<HTMLDivElement>(null);

  function setOpenState(value: boolean) {
    setOpen(value);
    onOpenChange?.(value);
  }

  useOutsideClose(wrapperRef, () => setOpenState(false));

  // Ambil event dari backend
  useEffect(() => {
    let active = true;

    fetchEvents()
      .then((data) => {
        if (active) {
          setEvents(data);
          setError("");
        }
      })
      .catch(() => {
        if (active) {
          setError("Gagal memuat event. Pastikan backend berjalan.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const keyword = query.trim().toLowerCase();

  // Event yang cocok dengan pencarian
  const filteredEvents = events.filter((event) => {
    const searchableText = [
      event.title,
      event.organizer,
      event.location,
      event.venue,
      event.category,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(keyword);
  });

  // Event populer berdasarkan jumlah tiket terjual
  const popularEvents = [...events]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 5);

  // Event konser terlaris
  const bestSellingEvents = [...events]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 5);

  function submitSearch(value: string) {
    const searchKeyword = value.trim();

    if (!searchKeyword) return;

    setOpenState(false);

    router.push(`/search?q=${encodeURIComponent(searchKeyword)}`);
  }

  function goToEvent(event: Event) {
    setOpenState(false);

    router.push(`/detail-tiket/${event.slug}`);
  }

  function formatOrganizer(organizer: string) {
    return organizer || "Penyelenggara event";
  }

  function renderEventItem(event: Event, index: number) {
    return (
      <button
        key={event.id}
        type="button"
        onClick={() => goToEvent(event)}
        className="group flex w-full items-center gap-3 rounded-xl border border-gray-100 p-2 text-left transition-all hover:border-purple-200 hover:bg-purple-50/40"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-xs font-bold text-[#7C3AED]">
          {index + 1}
        </span>

        <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100">
          {event.image ? (
            <Image
              src={event.image}
              alt={event.title}
              fill
              sizes="64px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-[9px] text-gray-400">
              No Image
            </div>
          )}
        </div>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-gray-900 transition-colors group-hover:text-[#7C3AED]">
            {event.title}
          </span>

          <span className="block truncate text-[11px] text-gray-500">
            {formatOrganizer(event.organizer)} · {event.location}
          </span>
        </span>
      </button>
    );
  }

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* INPUT SEARCH */}
      <div
        className={`flex h-[48px] items-center gap-3 rounded-full border px-4 text-sm transition-all duration-200 sm:h-[50px] ${
          open
            ? "border-[#7C3AED] bg-white shadow-sm ring-2 ring-[#7C3AED]/15"
            : "border-gray-200/90 bg-gray-50/80 hover:border-gray-300 hover:bg-white"
        }`}
      >
        <Search className="h-4 w-4 shrink-0 text-[#7C3AED]" />

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpenState(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submitSearch(query);
            if (e.key === "Escape") setOpenState(false);
          }}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-xs text-gray-800 outline-none placeholder:text-gray-400 sm:text-sm"
        />

        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="cursor-pointer p-0.5 text-gray-400 hover:text-gray-600"
            aria-label="Hapus kata kunci"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* PANEL POPUP */}
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2.5 w-full min-w-[300px] rounded-2xl border border-gray-100 bg-white p-4 shadow-xl sm:min-w-[380px] sm:p-5 md:min-w-[440px]">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Pencarian Konser
            </span>

            <button
              type="button"
              onClick={() => setOpenState(false)}
              aria-label="Tutup"
              className="cursor-pointer rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <p className="py-5 text-center text-xs text-gray-400">
              Memuat event...
            </p>
          ) : error ? (
            <p className="py-5 text-center text-xs text-red-500">{error}</p>
          ) : (
            <>
              {/* EVENT POPULER */}
              {!keyword && popularEvents.length > 0 && (
                <div className="mb-4 mt-3.5">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-gray-800">
                    <GradientIcon type="trending" size={16} />
                    <span>Event Populer</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {popularEvents.map((event) => (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() => submitSearch(event.title)}
                        className="cursor-pointer rounded-full border border-purple-100 bg-purple-50/60 px-3 py-1 text-xs font-medium text-[#6D28D9] transition-all hover:border-purple-300 hover:bg-purple-100/70"
                      >
                        {event.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* EVENT TERLARIS / HASIL PENCARIAN */}
              <div className="mt-4 border-t border-gray-100 pt-3">
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-gray-800">
                  <GradientIcon type="trending" size={16} />
                  <span>
                    {keyword ? "Hasil Pencarian" : "Event Konser Terlaris"}
                  </span>
                </div>

                {keyword ? (
                  filteredEvents.length === 0 ? (
                    <p className="py-3 text-xs text-gray-400">
                      Event tidak ditemukan.
                    </p>
                  ) : (
                    <div className="flex max-h-[260px] flex-col gap-2 overflow-y-auto pr-1">
                      {filteredEvents
                        .slice(0, 8)
                        .map((event, index) => renderEventItem(event, index))}
                    </div>
                  )
                ) : bestSellingEvents.length === 0 ? (
                  <p className="py-3 text-xs text-gray-400">
                    Belum ada event tersedia.
                  </p>
                ) : (
                  <div className="flex max-h-[260px] flex-col gap-2 overflow-y-auto pr-1">
                    {bestSellingEvents.map((event, index) =>
                      renderEventItem(event, index)
                    )}
                  </div>
                )}
              </div>

              {/* LIHAT SEMUA HASIL */}
              {keyword && filteredEvents.length > 0 && (
                <button
                  type="button"
                  onClick={() => submitSearch(query)}
                  className="mt-3 w-full rounded-xl bg-purple-50 py-2.5 text-xs font-semibold text-[#7C3AED] transition-colors hover:bg-purple-100"
                >
                  Lihat semua hasil pencarian
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}