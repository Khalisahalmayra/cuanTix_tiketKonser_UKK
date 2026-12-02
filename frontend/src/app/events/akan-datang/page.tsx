
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import NavbarHome from "@/components/navbar/HomeNavbar";
import AuthGuard from "@/components/auth/AuthGuard";
import UpcomingEventCard from "@/components/cards/UpcomingEventCard";
import { fetchEvents, type Event } from "@/data/events";

export default function UpcomingEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch(() => setError("Gagal memuat event."))
      .finally(() => setLoading(false));
  }, []);

  const upcomingEvents = events
    .filter((event) => {
      const date = new Date(event.date);
      return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
    })
    .sort(
      (a, b) =>
        new Date(a.date).getTime() - new Date(b.date).getTime()
    );

  return (
    <AuthGuard>
      <main className="min-h-screen bg-white">
        <NavbarHome />

        <section className="w-full px-5 pb-16 pt-10 sm:px-8 lg:px-16">
          <Link
            href="/home"
            className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-purple-600"
          >
            ← Kembali ke Home
          </Link>

          <div className="mb-8">
            <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">
              Semua Event Akan Segera Datang
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Temukan event yang akan segera berlangsung.
            </p>

            <p className="mt-2 text-xs text-gray-400">
              {upcomingEvents.length} event ditemukan
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500">Memuat event...</p>
          ) : error ? (
            <p className="text-sm text-red-500">{error}</p>
          ) : upcomingEvents.length === 0 ? (
            <p className="text-sm text-gray-500">
              Belum ada event yang akan datang.
            </p>
          ) : (
            <div className="flex flex-col gap-6">
              {upcomingEvents.map((event) => {
                const date = new Date(event.date);

                return (
                  <UpcomingEventCard
                    key={event.id}
                    event={{
                      image: event.image,
                      location: event.location,
                      title: event.title,
                      organizer: event.organizer,
                      price: event.price,
                      tickets: event.tickets,
                      month: new Intl.DateTimeFormat("id-ID", {
                        month: "short",
                      }).format(date),
                      day: new Intl.DateTimeFormat("id-ID", {
                        day: "2-digit",
                      }).format(date),
                    }}
                    onRemind={() =>
                      alert(`Pengingat untuk ${event.title} belum tersedia.`)
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>
    </AuthGuard>
  );
}
