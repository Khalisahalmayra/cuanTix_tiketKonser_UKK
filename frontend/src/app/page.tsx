
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import GradientIcon from "@/components/icon/GradientIcon";
import LandingNavbar from "@/components/navbar/LandingNavbar";
import Footer from "@/components/footer/Footer";

import HeroBanner from "@/components/banner/HeroBanner";
import CategoryList from "@/components/category/CategoryList";
import EventCard from "@/components/cards/EventCard";
import UpcomingEventCard from "@/components/cards/UpcomingEventCard";

import { fetchEvents, type Event } from "@/data/events";

const SEARCH_BORDER_GRADIENT =
  "linear-gradient(90deg, #7C3AED 0%, #E91E8C 100%)";

const PROMO_BANNERS = [
  {
    src: "/image/promo-bayar-makin-praktis.png",
    alt: "Gojek - Jalan & Jajan Lebih Hemat",
  },
  {
    src: "/image/promo-gojek.png",
    alt: "BCA - Bayar Makin Praktis dengan QRIS CPM",
  },
  {
    src: "/image/promo-shower-fresh.png",
    alt: "Rexona - Stay Shower Fresh All Day Long",
  },
];

export default function Home() {
  const searchParams = useSearchParams();

  const activeCity = searchParams.get("city") || "Semua Lokasi";

  const [activeCategory, setActiveCategory] = useState("Semua");
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Mengambil data event dari API
  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch(() =>
        setError("Gagal memuat event. Pastikan backend berjalan.")
      )
      .finally(() => setLoading(false));
  }, []);

  // Filter berdasarkan kategori dan lokasi
  const filteredEvents: Event[] = events.filter((event) => {
    const matchCategory =
      activeCategory === "Semua" ||
      event.category?.toLowerCase() === activeCategory.toLowerCase();

    const city = activeCity.toLowerCase();

    const matchCity =
      activeCity === "Semua Lokasi" ||
      event.location?.toLowerCase().includes(city) ||
      event.venue?.toLowerCase().includes(city);

    return matchCategory && matchCity;
  });

  // Konser terbaru
  const konserTerbaru: Event[] = [...filteredEvents]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )
    .slice(0, 8);

  // Event yang akan datang
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingEvents = [...filteredEvents]
    .filter((event) => {
      const eventDate = new Date(event.date);

      return (
        !Number.isNaN(eventDate.getTime()) &&
        eventDate >= today
      );
    })
    .sort(
      (a, b) =>
        new Date(a.date).getTime() -
        new Date(b.date).getTime()
    )
    .slice(0, 4);

  // Pengingat event
  const handleRemind = (eventTitle: string) => {
    alert(`Pengingat untuk "${eventTitle}" dipilih.`);
  };

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* NAVBAR */}
      <LandingNavbar />

      <main className="w-full">
        {/* HERO BANNER */}
        <HeroBanner />

        {/* KATEGORI */}
        <CategoryList
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
        />

        {/* PROMO BANNER */}
        <section className="w-full px-5 pt-8 sm:px-8 lg:px-16">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROMO_BANNERS.map((banner) => (
              <div
                key={banner.src}
                className="overflow-hidden rounded-2xl shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <Image
                  src={banner.src}
                  alt={banner.alt}
                  width={0}
                  height={0}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="h-auto w-full"
                />
              </div>
            ))}
          </div>
        </section>

        {/* EVENT KONSER TERBARU */}
        <section className="w-full px-5 pb-16 pt-8 sm:px-8 lg:px-16">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GradientIcon type="megaphone" size={32} />

              <div>
                <h2 className="text-lg font-extrabold text-gray-900 sm:text-xl">
                  Event Konser Terbaru
                </h2>

                {activeCity !== "Semua Lokasi" && (
                  <p className="mt-1 text-xs text-gray-500">
                    Lokasi: {activeCity}
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/events/terbaru"
              className="shrink-0 rounded-[10px] px-5 py-2 text-xs font-semibold text-gray-900 transition-all duration-200 hover:bg-[#F3EBFF]"
              style={{
                border: "1.5px solid transparent",
                backgroundImage: `linear-gradient(white, white), ${SEARCH_BORDER_GRADIENT}`,
                backgroundOrigin: "border-box",
                backgroundClip: "padding-box, border-box",
              }}
            >
              Lihat Semua
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500">Memuat event...</p>
          ) : error ? (
            <p className="text-sm text-red-500">{error}</p>
          ) : konserTerbaru.length === 0 ? (
            <p className="text-sm text-gray-500">
              Belum ada event untuk kategori atau lokasi ini.
            </p>
          ) : (
            <div
              className="
                flex gap-4
                overflow-x-auto
                overflow-y-hidden
                pb-4
                scroll-smooth
                snap-x snap-mandatory
                cursor-grab active:cursor-grabbing
              "
            >
              {konserTerbaru.map((event) => (
                <div
                  key={event.id}
                  className="
                    w-[calc((100%-16px)/2)]
                    sm:w-[calc((100%-32px)/3)]
                    lg:w-[calc((100%-48px)/4)]
                    shrink-0
                    snap-start
                  "
                >
                  <EventCard event={event} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* AKAN SEGERA DATANG */}
        <section className="w-full px-5 pb-16 pt-8 sm:px-8 lg:px-16">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GradientIcon type="megaphone" size={32} />

              <div>
                <h2 className="text-lg font-extrabold text-gray-900 sm:text-xl">
                  Akan Segera Datang
                </h2>

                {activeCity !== "Semua Lokasi" && (
                  <p className="mt-1 text-xs text-gray-500">
                    Lokasi: {activeCity}
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/events/akan-datang"
              className="shrink-0 rounded-[10px] px-5 py-2 text-xs font-semibold text-gray-900 transition-all duration-200 hover:bg-[#F3EBFF]"
              style={{
                border: "1.5px solid transparent",
                backgroundImage: `linear-gradient(white, white), ${SEARCH_BORDER_GRADIENT}`,
                backgroundOrigin: "border-box",
                backgroundClip: "padding-box, border-box",
              }}
            >
              Lihat Semua
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500">Memuat event...</p>
          ) : error ? (
            <p className="text-sm text-red-500">{error}</p>
          ) : upcomingEvents.length === 0 ? (
            <p className="text-sm text-gray-500">
              Belum ada event yang akan datang untuk lokasi ini.
            </p>
          ) : (
            <div className="flex flex-col gap-6">
              {upcomingEvents.map((event) => {
                const eventDate = new Date(event.date);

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
                      }).format(eventDate),
                      day: new Intl.DateTimeFormat("id-ID", {
                        day: "2-digit",
                      }).format(eventDate),
                    }}
                    onRemind={() => handleRemind(event.title)}
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* FOOTER */}
      <Footer />
    </div>
  );
}
