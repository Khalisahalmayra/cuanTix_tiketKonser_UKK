
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";

import NavbarHome from "@/components/navbar/HomeNavbar";
import AuthGuard from "@/components/auth/AuthGuard";
import EventCard from "@/components/cards/EventCard";
import CategoryList from "@/components/category/CategoryList";
import { fetchEvents, type Event } from "@/data/events";

export default function EventListPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const type = params.type as string;
  const activeCategory = searchParams.get("category") || "Semua";

  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch(() => setError("Gagal memuat event. Pastikan backend berjalan."))
      .finally(() => setLoading(false));
  }, []);

  const handleCategoryChange = (category: string) => {
    const search = new URLSearchParams(searchParams.toString());

    if (category === "Semua") {
      search.delete("category");
    } else {
      search.set("category", category);
    }

    const query = search.toString();
    router.push(query ? `?${query}` : window.location.pathname);
  };

  const filtered = events.filter(
    (event) =>
      activeCategory === "Semua" ||
      event.category?.toLowerCase() === activeCategory.toLowerCase()
  );

  const sortedEvents = [...filtered].sort((a, b) => {
    if (type === "terlaris") {
      return b.soldCount - a.soldCount;
    }

    return (
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime()
    );
  });

  const pageTitle =
    type === "terlaris"
      ? "Semua Konser Terlaris"
      : "Semua Konser Terbaru";

  if (type !== "terlaris" && type !== "terbaru") {
    return <div className="p-10">Halaman tidak ditemukan.</div>;
  }

  return (
    <AuthGuard>
      <main className="min-h-screen bg-white">
        <NavbarHome />

        <section className="w-full px-5 pb-16 pt-10 sm:px-8 lg:px-16">
          <Link
            href="/home"
            className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-purple-600"
          >
            ← Kembali ke Home
          </Link>

          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">
              {pageTitle}
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              {activeCategory === "Semua"
                ? "Temukan berbagai event konser pilihan untukmu."
                : `Menampilkan event kategori ${activeCategory}.`}
            </p>
          </div>

          {/* Filter kategori seperti di homepage */}
          <div className="mb-8">
            <CategoryList
              activeCategory={activeCategory}
              onCategoryChange={handleCategoryChange}
            />
          </div>

          <p className="mb-4 text-xs text-gray-400">
            {sortedEvents.length} event ditemukan
          </p>

          {loading ? (
            <p className="text-sm text-gray-500">
              Memuat event...
            </p>
          ) : error ? (
            <p className="text-sm text-red-500">{error}</p>
          ) : sortedEvents.length === 0 ? (
            <p className="text-sm text-gray-500">
              Belum ada event untuk kategori ini.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {sortedEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </section>
      </main>
    </AuthGuard>
  );
}
