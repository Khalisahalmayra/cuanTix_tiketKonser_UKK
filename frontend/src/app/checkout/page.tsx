"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import EventBanner from "@/components/banner/EventBanner";
import EventSeatingViewer from "@/components/event-detail/EventSeatingViewer";
import { startPaymentTimer } from "@/hooks/usePaymentTimer";
import {
  BookedSeatRecord,
  SeatingLayout,
  SelectedSeatItem,
} from "@/types/seating";
import {
  clearCheckoutSeats,
  getNumberedZonesForTicket,
  isSeatBooked,
  loadCheckoutSeats,
  saveCheckoutSeats,
} from "@/utils/seating";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

// Gambar cadangan kalau event belum punya banner / poster
const FALLBACK_IMAGE = "/image/snada-event.png";

const MAX_QTY = 4;

type Ticket = {
  id: string | number;
  name: string;
  price: number;
  available: number;
  // Belum dikirim backend. Kalau nanti ditambahkan, otomatis tampil.
  benefits?: string[];
};

// Bentuk respons GET /api/events/:slug
type EventDetail = {
  id: string | number;
  slug: string;
  title: string;
  image: string | null;
  poster: string | null;
  city: string;
  venue: string;
  date: string; // ISO (start_at)
  category: string;
  tickets: Ticket[];
  denah?: string | null;
  seating_layout?: SeatingLayout | null;
  booked_seats?: BookedSeatRecord[];
};

const formatPrice = (price: number) => "Rp" + price.toLocaleString("id-ID");

const ticketAnchor = (id: string | number) => `tiket-${id}`;

const TZ = "Asia/Jakarta";

// "Sabtu, 10 Oktober 2026 - 22.00 WIB"
function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const tanggal = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(d);
  const jam = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TZ,
  }).format(d);
  return `${tanggal} - ${jam} WIB`;
}

// { day: "10", monthYear: "Oktober 2026" }
function formatDateParts(iso: string): { day: string; monthYear: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: "-", monthYear: "" };
  return {
    day: new Intl.DateTimeFormat("id-ID", { day: "numeric", timeZone: TZ }).format(d),
    monthYear: new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
      timeZone: TZ,
    }).format(d),
  };
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const eventSlug = searchParams.get("event");
  const selectedId = searchParams.get("ticketId");
  const selectedName = searchParams.get("ticket");
  const qtyParam = searchParams.get("qty");
  const seatConflict = searchParams.get("seatConflict") === "1";

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<"noevent" | "notfound" | "failed" | null>(null);

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedSeatsByTicket, setSelectedSeatsByTicket] = useState<
    Record<string, SelectedSeatItem[]>
  >({});
  const [activeId, setActiveId] = useState<string>("");

  const scrollToTicket = (id: string) => {
    document.getElementById(ticketAnchor(id))?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  // Dipanggil saat kartu kiri atau item kanan diklik
  const selectTicket = (id: string, scroll = false) => {
    setActiveId(id);
    if (scroll) scrollToTicket(id);
  };

  // Ambil detail event + daftar tiket dari backend, lalu pulihkan pilihan kursi tersimpan
  useEffect(() => {
    if (!eventSlug) return;
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`${API_URL}/api/events/${encodeURIComponent(eventSlug as string)}`);
        if (res.status === 404) {
          if (!cancelled) setError("notfound");
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: EventDetail = await res.json();
        if (cancelled) return;

        const list = data.tickets ?? [];
        const found =
          list.find((t) => selectedId && String(t.id) === selectedId) ??
          list.find((t) => selectedName && t.name === selectedName);
        const target = found ?? list[0];
        const bookedSeats = data.booked_seats || [];
        const restoredSeatsMap: Record<string, SelectedSeatItem[]> = {};
        const restoredQtyMap: Record<string, number> = {};
        const parsedQty = Number(qtyParam);

        for (const t of list) {
          const id = String(t.id);
          const numberedZones = getNumberedZonesForTicket(data.seating_layout, t.name);
          if (numberedZones.length === 0) continue;

          const maxQtyForTicket = Math.max(1, Math.min(MAX_QTY, Math.max(0, t.available)));
          const saved = loadCheckoutSeats(data.id, t.id).filter((s) => {
            const validZone = numberedZones.some(
              (z) =>
                z.id === s.zoneId &&
                z.name.trim().toLowerCase() === s.section.trim().toLowerCase()
            );
            return validZone && !isSeatBooked(bookedSeats, s.section, s.seat);
          });

          const targetQty =
            target && String(target.id) === id && Number.isInteger(parsedQty) && parsedQty >= 1
              ? Math.min(maxQtyForTicket, parsedQty)
              : saved.length > 0
              ? Math.min(maxQtyForTicket, saved.length)
              : 1;

          const trimmedSeats = saved.slice(0, targetQty);
          if (trimmedSeats.length > 0) {
            restoredSeatsMap[id] = trimmedSeats;
          }
          if (trimmedSeats.length !== saved.length) {
            saveCheckoutSeats(data.id, t.id, trimmedSeats);
          }
          if (target && String(target.id) === id && Number.isInteger(parsedQty) && parsedQty >= 1) {
            restoredQtyMap[id] = targetQty;
          } else if (trimmedSeats.length > 1) {
            restoredQtyMap[id] = targetQty;
          }
        }

        setError(null);
        setEvent(data);
        if (target) {
          setActiveId(String(target.id));
          if (found) setTimeout(() => scrollToTicket(String(target.id)), 0);
        }
        if (Object.keys(restoredSeatsMap).length > 0) {
          setSelectedSeatsByTicket(restoredSeatsMap);
        }
        if (Object.keys(restoredQtyMap).length > 0) {
          setQuantities((prev) => ({ ...restoredQtyMap, ...prev }));
        }
      } catch {
        if (!cancelled) setError("failed");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [eventSlug, selectedId, selectedName, qtyParam]);

  const handleToggleSeat = (seat: SelectedSeatItem) => {
    if (!event) return;
    const list = event.tickets ?? [];
    const targetTicket =
      list.find((t) =>
        getNumberedZonesForTicket(event.seating_layout, t.name).some((z) => z.id === seat.zoneId)
      ) ?? list.find((t) => String(t.id) === activeId);

    if (!targetTicket) return;
    const tid = String(targetTicket.id);
    if (tid !== activeId) {
      setActiveId(tid);
    }

    const ticketQty = quantities[tid] ?? 1;
    setSelectedSeatsByTicket((prev) => {
      const current = prev[tid] ?? [];
      const exists = current.some(
        (s) => s.zoneId === seat.zoneId && s.seat.toUpperCase() === seat.seat.toUpperCase()
      );
      let next: SelectedSeatItem[];
      if (exists) {
        next = current.filter(
          (s) => !(s.zoneId === seat.zoneId && s.seat.toUpperCase() === seat.seat.toUpperCase())
        );
      } else if (current.length >= ticketQty) {
        return prev;
      } else {
        next = [...current, seat];
      }
      saveCheckoutSeats(event.id, targetTicket.id, next);
      return { ...prev, [tid]: next };
    });
  };

  const handleSelectTicketNameFromMap = (ticketName: string) => {
    const matched = (event?.tickets ?? []).find(
      (t) => t.name.trim().toLowerCase() === ticketName.trim().toLowerCase()
    );
    if (matched) {
      setActiveId(String(matched.id));
    }
  };

  const handleBuy = (ticket: Ticket) => {
    if (!event) return;

    const id = String(ticket.id);
    const qty = quantities[id] ?? 1;
    const isNumbered =
      getNumberedZonesForTicket(event.seating_layout, ticket.name).length > 0;
    const seatsForTicket = selectedSeatsByTicket[id] ?? [];

    if (isNumbered) {
      if (seatsForTicket.length !== qty) return;
      saveCheckoutSeats(event.id, ticket.id, seatsForTicket);
    } else {
      clearCheckoutSeats(event.id, ticket.id);
    }

    startPaymentTimer();

    router.push(
      `/input-data-pribadi?event=${encodeURIComponent(event.slug)}&eventId=${event.id}&ticketId=${ticket.id}&ticket=${encodeURIComponent(ticket.name)}&qty=${qty}`
    );
  };

  /* ---------- Loading / error ---------- */
  const effectiveError = !eventSlug ? "noevent" : error;
  const effectiveLoading = Boolean(eventSlug) && loading;

  if (effectiveLoading || effectiveError || !event) {
    const message =
      effectiveError === "noevent"
        ? { title: "Pilih event dulu", desc: "Buka halaman detail event, lalu pilih kategori tiket." }
        : effectiveError === "notfound"
        ? { title: "Event tidak ditemukan", desc: "Event ini mungkin sudah tidak tersedia." }
        : { title: "Gagal memuat tiket", desc: "Periksa koneksi atau pastikan server backend sedang berjalan." };

    return (
      <main className="min-h-screen bg-white text-black">
        <HomeNavbar />
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-3 px-6 py-24 text-center">
          {effectiveLoading ? (
            <p className="text-sm text-gray-500">Memuat tiket…</p>
          ) : (
            <>
              <GradientIcon type="ticket" size={48} />
              <h1 className="text-lg font-bold">{message.title}</h1>
              <p className="text-sm text-gray-600">{message.desc}</p>
              <button
                onClick={() => router.push("/home")}
                className="mt-2 h-[36px] rounded-full px-8 text-[13px] font-semibold text-white shadow-md transition-opacity hover:opacity-90"
                style={{ background: "#EC407A" }}
              >
                Kembali ke Beranda
              </button>
            </>
          )}
        </div>
      </main>
    );
  }

  /* ---------- Data turunan ---------- */
  const tickets = event.tickets ?? [];
  const prices = tickets.map((t) => t.price);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const lokasi = [event.venue, event.city].filter(Boolean).join(", ");
  const dateParts = formatDateParts(event.date);
  const activeTicket =
    tickets.find((t) => String(t.id) === activeId) ?? tickets[0] ?? null;
  const isActiveNumberedSeated = Boolean(
    activeTicket &&
      getNumberedZonesForTicket(event.seating_layout, activeTicket.name).length > 0
  );
  const activeTicketQty = activeTicket
    ? quantities[String(activeTicket.id)] ?? 1
    : 1;
  const activeSelectedSeats = activeTicket
    ? selectedSeatsByTicket[String(activeTicket.id)] ?? []
    : [];

  return (
    <main className="min-h-screen bg-white text-black">
      {/* ================= NAVBAR ================= */}
      <HomeNavbar />

      {/* ================= BANNER EVENT ================= */}
      <EventBanner
        image={event.image || event.poster || FALLBACK_IMAGE}
        title={event.title}
        location={lokasi}
        date={formatEventDate(event.date)}
        price={formatPrice(minPrice)}
        category={event.category}
      />

      {/* ================= JUDUL SECTION ================= */}
      <div className="mx-auto max-w-[1450px] px-5 pt-8 lg:px-10">
        <h2 className="flex items-center gap-4 text-lg font-bold md:text-xl">
          <GradientIcon type="fileText" size={25} />
          Penjualan Umum – Semua Metode Pembayaran
        </h2>

        {seatConflict && (
          <div className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p className="font-bold">Kursi Sudah Dipesan Pembeli Lain</p>
            <p className="mt-0.5">
              Salah satu kursi yang sebelumnya Anda pilih baru saja dipesan orang lain. Silakan pilih ulang kursi yang tersedia pada denah di bawah ini.
            </p>
          </div>
        )}
      </div>

      {tickets.length === 0 ? (
        <p className="mx-auto max-w-[1450px] px-5 py-10 text-center text-sm text-gray-500 lg:px-10">
          Belum ada tiket untuk event ini.
        </p>
      ) : (
        /* ================= KONTEN ================= */
        <div className="mx-auto grid max-w-[1450px] grid-cols-1 items-start gap-8 px-5 py-6 lg:grid-cols-2 lg:gap-9 lg:px-10">
          {/* ================= KOLOM KIRI: KARTU TIKET + DENAH KURSI ================= */}
          <div className="min-w-0 space-y-5">
            {tickets.map((ticket) => {
              const id = String(ticket.id);
              const available = Math.max(0, ticket.available);
              const soldOut = available === 0;
              const qty = quantities[id] ?? 1;
              const isSelected = activeId === id;
              const isNumberedTicket =
                getNumberedZonesForTicket(event.seating_layout, ticket.name).length > 0;
              const seatsForCard = selectedSeatsByTicket[id] ?? [];

              return (
                <article
                  key={id}
                  id={ticketAnchor(id)}
                  onClick={() => selectTicket(id)}
                  className={`relative scroll-mt-24 cursor-pointer rounded-xl border bg-white transition-all duration-200 ${
                    isSelected
                      ? "border-purple-500 shadow-[0_6px_14px_-4px_rgba(124,58,237,0.45)]"
                      : "border-pink-300 hover:border-purple-400 hover:shadow-md"
                  }`}
                >
                  {/* BAGIAN ATAS: NAMA + BENEFIT */}
                  <div className="px-5 pb-4 pt-5">
                    <h3 className="text-sm font-bold">{ticket.name}</h3>

                    {ticket.benefits && ticket.benefits.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-6 text-sm leading-snug">
                        {ticket.benefits.map((benefit) => (
                          <li key={benefit}>{benefit}</li>
                        ))}
                      </ul>
                    )}

                    <p className="mt-5 flex items-center gap-2 text-xs font-medium text-purple-800">
                      <GradientIcon type="clock" size={17} />
                      Acara berlangsung {dateParts.day} {dateParts.monthYear}
                    </p>
                  </div>

                  {/* GARIS PUTUS-PUTUS + LEKUKAN TIKET */}
                  <div className="relative">
                    <div className="border-t border-dashed border-pink-300" />
                    <span
                      aria-hidden="true"
                      className="absolute -left-[13px] top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border border-pink-300 bg-white [clip-path:inset(0_0_0_50%)]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -right-[13px] top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border border-pink-300 bg-white [clip-path:inset(0_50%_0_0)]"
                    />
                  </div>

                  {/* BAGIAN BAWAH: HARGA + JUMLAH */}
                  <div className="flex items-center justify-between gap-3 px-5 py-4">
                    <p className="text-sm font-medium">{formatPrice(ticket.price)}</p>

                    <div className="min-w-0 flex-1 px-2">
                      <p className="text-sm font-medium">{ticket.name}</p>
                      <p className="text-[11px] font-bold text-purple-800">
                        {soldOut ? "Habis" : `${available} Kursi Tersisa`}
                      </p>
                      {isNumberedTicket && !soldOut && (
                        <p className="mt-0.5 text-[11px] font-medium text-gray-600">
                          {seatsForCard.length > 0
                            ? `Kursi dipilih (${seatsForCard.length}/${qty}): ${seatsForCard
                                .map((s) => s.seat)
                                .join(", ")}`
                            : `Pilih ${qty} kursi bernomor di denah`}
                        </p>
                      )}
                    </div>

                    <div className="relative w-[100px] shrink-0 md:w-[100px]">
                      <select
                        aria-label={`Jumlah tiket ${ticket.name}`}
                        value={qty}
                        disabled={soldOut}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const nextQty = Number(e.target.value);
                          setQuantities((prev) => ({
                            ...prev,
                            [id]: nextQty,
                          }));
                          if (isNumberedTicket) {
                            setSelectedSeatsByTicket((prev) => {
                              const currentSeats = prev[id] ?? [];
                              if (currentSeats.length <= nextQty) return prev;
                              const trimmed = currentSeats.slice(0, nextQty);
                              saveCheckoutSeats(event.id, ticket.id, trimmed);
                              return { ...prev, [id]: trimmed };
                            });
                          }
                        }}
                        className="w-full cursor-pointer appearance-none rounded-lg border border-pink-300 bg-white py-2.5 pl-5 pr-9 text-base outline-none transition hover:bg-pink-50 focus:border-pink-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {Array.from(
                          { length: Math.max(1, Math.min(MAX_QTY, available)) },
                          (_, i) => i + 1
                        ).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>

                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                        <GradientIcon type="chevronDown" size={17} color="#4B5563" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}

            {isActiveNumberedSeated && activeTicket && (
              <div className="rounded-xl border border-purple-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      Pilih Kursi — {activeTicket.name}
                    </h3>
                    <p className="text-xs text-gray-500">
                      Pilih {activeTicketQty} kursi sesuai jumlah tiket ({activeSelectedSeats.length}/{activeTicketQty} dipilih).
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      activeSelectedSeats.length === activeTicketQty
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-purple-50 text-purple-800"
                    }`}
                  >
                    {activeSelectedSeats.length}/{activeTicketQty} Kursi
                  </span>
                </div>

                <EventSeatingViewer
                  seatingLayout={event.seating_layout}
                  denahUrl={event.denah}
                  eventTitle={event.title}
                  bookedSeats={event.booked_seats || []}
                  selectedSeats={activeSelectedSeats}
                  highlightedTicketName={activeTicket.name}
                  interactiveSeats={true}
                  maxSelectableSeats={activeTicketQty}
                  onSelectTicketName={handleSelectTicketNameFromMap}
                  onToggleSeat={handleToggleSeat}
                  showSeatInspect={true}
                />
              </div>
            )}
          </div>

          {/* ================= KOLOM KANAN: DAFTAR KATEGORI ================= */}
          <aside className="min-w-0 lg:sticky lg:top-6">
            <div className="overflow-hidden rounded-xl border border-purple-300 bg-white">
              {tickets.map((ticket, index) => {
                const id = String(ticket.id);
                const available = Math.max(0, ticket.available);
                const soldOut = available === 0;
                const isActive = activeId === id;
                const qty = quantities[id] ?? 1;
                const isNumberedTicket =
                  getNumberedZonesForTicket(event.seating_layout, ticket.name).length > 0;
                const seatsForAside = selectedSeatsByTicket[id] ?? [];
                const missingSeats = isNumberedTicket && seatsForAside.length !== qty;

                return (
                  <div
                    key={id}
                    className={index !== tickets.length - 1 ? "border-b border-purple-300" : ""}
                  >
                    {/* BARIS KATEGORI */}
                    <button
                      onClick={() => selectTicket(id, true)}
                      aria-expanded={isActive}
                      className={`flex w-full items-center justify-between gap-3 px-5 text-left transition md:px-6 ${
                        isActive
                          ? "pb-2 pt-5 hover:bg-transparent"
                          : "py-4 hover:bg-purple-50 md:py-[18px]"
                      }`}
                    >
                      <span
                        className={`text-sm md:text-base ${
                          isActive ? "font-bold text-purple-800" : "font-medium"
                        }`}
                      >
                        {ticket.name}
                      </span>
                      <span className="text-sm font-semibold text-purple-800 md:text-base">
                        {soldOut ? "Habis" : `${available} Kursi Tersisa`}
                      </span>
                    </button>

                    {/* DETAIL (muncul saat aktif) */}
                    {isActive && (
                      <div className="px-5 pb-5 md:px-6">
                        <p className="flex items-center gap-2 text-sm">
                          <GradientIcon type="calendar" size={16} />
                          Tanggal Acara
                        </p>

                        <div className="mt-2 inline-flex flex-col items-center rounded-lg border border-purple-300 px-4 py-1.5 text-center text-sm leading-tight">
                          <span>{dateParts.day}</span>
                          <span>{dateParts.monthYear}</span>
                        </div>

                        <p className="mt-3 flex items-center gap-3 text-sm">
                          <span>Masa berlaku:</span>
                          <span className="italic text-pink-600">
                            {dateParts.day} {dateParts.monthYear}
                          </span>
                        </p>

                        {isNumberedTicket && (
                          <div className="mt-3 rounded-lg border border-purple-200 bg-purple-50/60 px-3 py-2 text-xs">
                            {seatsForAside.length > 0 ? (
                              <p className="font-semibold text-purple-900">
                                Kursi dipilih ({seatsForAside.length}/{qty}):{" "}
                                <span className="font-bold">
                                  {seatsForAside.map((s) => `${s.section} ${s.seat}`).join(", ")}
                                </span>
                              </p>
                            ) : (
                              <p className="font-medium text-purple-800">
                                Pilih {qty} kursi bernomor pada denah sebelum melanjutkan.
                              </p>
                            )}
                            {missingSeats && seatsForAside.length > 0 && (
                              <p className="mt-1 font-semibold text-amber-700">
                                Pilih {qty - seatsForAside.length} kursi lagi agar sesuai jumlah tiket.
                              </p>
                            )}
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-3">
                          <p className="text-sm">
                            Total ({qty} Tiket):{" "}
                            <span className="font-medium italic text-pink-600">
                              {formatPrice(ticket.price * qty)}
                            </span>
                          </p>

                          <button
                            onClick={() => handleBuy(ticket)}
                            disabled={soldOut || missingSeats}
                            className="rounded-lg border border-pink-400 px-6 py-2 text-sm font-bold text-pink-600 transition hover:bg-pink-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {soldOut ? "Habis" : missingSeats ? "Pilih Kursi" : "Beli Tiket"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}

export default function CheckoutPage() {
  // useSearchParams di App Router harus dibungkus Suspense
  return (
    <Suspense fallback={null}>
      <CheckoutContent />
    </Suspense>
  );
}