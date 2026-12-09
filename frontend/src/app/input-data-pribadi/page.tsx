
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import EventBanner from "@/components/banner/EventBanner";
import PaymentTimerBar from "@/components/payment/PaymentTimerBar";
import {
  usePaymentTimer,
  getPaymentDeadline,
} from "@/hooks/usePaymentTimer";
import {
  BookedSeatRecord,
  SeatingLayout,
  SelectedSeatItem,
} from "@/types/seating";
import {
  clearCheckoutSeats,
  getNumberedZonesForTicket,
  loadCheckoutSeats,
} from "@/utils/seating";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const FALLBACK_IMAGE = "/image/snada-event.png";

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string;
  phone: string;
  idNumber: string;
  dd: string;
  mm: string;
  yyyy: string;
  gender: "" | "L" | "P";
  whatsapp: "" | "ya" | "tidak";
  agreeTerms: boolean;
  agreeData: boolean;
};

const initialForm: FormState = {
  firstName: "",
  lastName: "",
  email: "",
  countryCode: "+62",
  phone: "",
  idNumber: "",
  dd: "",
  mm: "",
  yyyy: "",
  gender: "",
  whatsapp: "",
  agreeTerms: false,
  agreeData: false,
};

type Errors = Partial<Record<keyof FormState | "dob" | "submit", string>>;

const inputClass =
  "h-[52px] w-full rounded-md border border-pink-400 bg-white px-4 text-base outline-none transition focus:border-purple-600 focus:ring-2 focus:ring-purple-200";

const labelClass = "mb-2 block text-base font-bold text-purple-800";

function ErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-sm text-red-600">{message}</p>;
}

const formatPrice = (price: number) => "Rp" + price.toLocaleString("id-ID");

type TicketType = {
  id: string | number;
  name: string;
  price: number;
  available?: number;
};

type EventDetail = {
  id: string | number;
  slug: string;
  title: string;
  image: string | null;
  poster: string | null;
  city: string;
  venue: string;
  date: string;
  category: string;
  tickets?: TicketType[];
  ticket_types?: TicketType[];
  denah?: string | null;
  seating_layout?: SeatingLayout | null;
  booked_seats?: BookedSeatRecord[];
};

function formatEventDate(iso?: string): string {
  if (!iso) return "-";

  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";

  return (
    new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function InputDataPribadiContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const eventSlug = searchParams.get("event") ?? "";
  const eventIdParam = searchParams.get("eventId");
  const ticketIdParam = searchParams.get("ticketId");
  const ticketNameParam = searchParams.get("ticket") ?? "Tiket Konser";
  const qty = Math.max(1, Number(searchParams.get("qty")) || 1);

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [eventLoading, setEventLoading] = useState<boolean>(Boolean(eventSlug));
  const [eventLoadError, setEventLoadError] = useState<string>("");
  const [ticketPrice, setTicketPrice] = useState<number>(0);
  const [selectedSeats, setSelectedSeats] = useState<SelectedSeatItem[]>([]);
  const [seatConflict, setSeatConflict] = useState<boolean>(false);
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  // COUNTDOWN TIMER
  const secondsLeft = usePaymentTimer();
  const expired = secondsLeft === 0;

  // Ambil info user yang sedang login untuk auto-fill
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch(`${API_URL}/api/auth/me`, {
          credentials: "include",
        });

        if (res.ok) {
          const data = await res.json();

          if (data && data.user) {
            setIsLoggedIn(true);

            const fullName = data.user.name || "";
            const parts = fullName.trim().split(" ");
            const first = parts[0] || "";
            const last = parts.slice(1).join(" ") || "";

            setForm((prev) => ({
              ...prev,
              firstName: prev.firstName || first,
              lastName: prev.lastName || last,
              email: prev.email || data.user.email || "",
              phone:
                prev.phone ||
                (data.user.phone
                  ? data.user.phone.replace(/^\+62|^0/, "")
                  : ""),
            }));
          }
        }
      } catch {
        // User belum login atau backend offline
      } finally {
        setAuthChecked(true);
      }
    }

    checkAuth();
  }, []);

  // Ambil data event dari backend
  useEffect(() => {
    if (!eventSlug) return;

    let cancelled = false;

    fetch(`${API_URL}/api/events/${encodeURIComponent(eventSlug)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return (await res.json()) as EventDetail;
      })
      .then((data: EventDetail) => {
        if (cancelled) return;

        setEvent(data);
        setEventLoadError("");

        const allTickets = data.tickets || data.ticket_types || [];

        const found =
          allTickets.find((t) => String(t.id) === ticketIdParam) ||
          allTickets.find(
            (t) => t.name.toLowerCase() === ticketNameParam.toLowerCase()
          );

        if (found) {
          setTicketPrice(Number(found.price) || 0);
        }

        const effectiveEventId = data.id || eventIdParam;
        const effectiveTicketId = found?.id || ticketIdParam;
        if (effectiveEventId && effectiveTicketId) {
          setSelectedSeats(loadCheckoutSeats(effectiveEventId, effectiveTicketId));
        }
      })
      .catch((err) => {
        console.error("Gagal memuat event:", err);
        if (!cancelled) {
          setEventLoadError(
            "Gagal memuat detail event dan konfigurasi kursi. Silakan segarkan halaman atau kembali ke checkout."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setEventLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [eventSlug, eventIdParam, ticketIdParam, ticketNameParam]);

  const update = <K extends keyof FormState>(
    key: K,
    value: FormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));

    setErrors((prev) => ({
      ...prev,
      [key]: undefined,
      dob: undefined,
      submit: undefined,
    }));
  };

  const onlyDigits = (value: string) => value.replace(/\D/g, "");

  // VALIDASI
  const validate = (): Errors => {
    const e: Errors = {};

    if (!form.firstName.trim()) {
      e.firstName = "Nama depan wajib diisi.";
    }

    if (!form.lastName.trim()) {
      e.lastName = "Nama belakang wajib diisi.";
    }

    if (!form.email.trim()) {
      e.email = "Email wajib diisi.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      e.email = "Format email tidak valid.";
    }

    if (!form.phone) {
      e.phone = "Nomor telepon wajib diisi.";
    } else if (form.phone.length < 8 || form.phone.length > 13) {
      e.phone = "Nomor telepon harus 8-13 digit.";
    }

    if (!form.idNumber.trim()) {
      e.idNumber = "Nomor identitas wajib diisi.";
    } else if (form.idNumber.trim().length < 6) {
      e.idNumber = "Nomor identitas terlalu pendek.";
    }

    const d = Number(form.dd);
    const m = Number(form.mm);
    const y = Number(form.yyyy);
    const date = new Date(y, m - 1, d);

    const validDate =
      form.dd &&
      form.mm &&
      form.yyyy.length === 4 &&
      date.getFullYear() === y &&
      date.getMonth() === m - 1 &&
      date.getDate() === d &&
      date <= new Date();

    if (!validDate) {
      e.dob = "Tanggal lahir tidak valid.";
    }

    if (!form.gender) {
      e.gender = "Pilih jenis kelamin.";
    }

    if (!form.whatsapp) {
      e.whatsapp = "Pilih salah satu.";
    }

    if (!form.agreeTerms) {
      e.agreeTerms = "Anda harus menyetujui Syarat & Ketentuan.";
    }

    if (!form.agreeData) {
      e.agreeData = "Anda harus menyetujui Kebijakan Pemrosesan Data.";
    }

    return e;
  };

  // LANJUT KE PEMBAYARAN
  const handleNext = async () => {
    if (expired || isSubmitting || eventLoading) return;

    const e = validate();
    setErrors(e);

    if (Object.keys(e).length > 0) return;

    setIsSubmitting(true);
    setErrors({});

    try {
      if (!event) {
        throw new Error(
          eventLoadError ||
            "Detail event dan kebutuhan pemilihan kursi belum siap. Silakan tunggu sebentar atau muat ulang halaman."
        );
      }

      const targetEventId = event.id || eventIdParam;
      const targetTicketId = ticketIdParam;
      const paymentDeadline = getPaymentDeadline();
      const allTickets = event.tickets || event.ticket_types || [];
      const activeTicket =
        allTickets.find((t) => String(t.id) === String(targetTicketId)) ||
        allTickets.find(
          (t) => t.name.toLowerCase() === ticketNameParam.toLowerCase()
        );
      const effectiveTicketName = activeTicket?.name || ticketNameParam;
      const requiresSeatSelection = Boolean(
        getNumberedZonesForTicket(event.seating_layout, effectiveTicketName)
          .length > 0
      );

      if (
        !paymentDeadline ||
        new Date(paymentDeadline).getTime() <= Date.now()
      ) {
        throw new Error(
          "Waktu pemesanan telah habis. Silakan ulangi pemesanan."
        );
      }

      if (!targetEventId || !targetTicketId) {
        throw new Error(
          "Data event atau jenis tiket tidak valid. Silakan ulangi pemesanan."
        );
      }

      if (requiresSeatSelection && selectedSeats.length !== qty) {
        setSeatConflict(true);
        throw new Error(
          `Jumlah kursi terpilih (${selectedSeats.length}) tidak sesuai dengan jumlah tiket (${qty}). Silakan pilih kursi kembali.`
        );
      }

      setSeatConflict(false);

      const payload = {
        event_id: Number(targetEventId),
        items: [
          {
            ticket_type_id: Number(targetTicketId),
            quantity: qty,
            ...(requiresSeatSelection
              ? {
                  selected_seats: selectedSeats.map((s) => ({
                    zone_id: s.zoneId,
                    section: s.section,
                    seat_code: s.seat,
                  })),
                }
              : {}),
          },
        ],
        customer_details: {
          name: `${form.firstName.trim()} ${form.lastName.trim()}`,
          email: form.email.trim(),
          phone: `${form.countryCode}${form.phone.trim()}`,
          id_card: form.idNumber.trim(),
        },
        expires_at: paymentDeadline,
      };

      const res = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.status === 401) {
        const returnUrl = `/input-data-pribadi?event=${encodeURIComponent(
          eventSlug
        )}&eventId=${targetEventId}&ticketId=${targetTicketId}&ticket=${encodeURIComponent(
          ticketNameParam
        )}&qty=${qty}`;

        router.push(
          `/auth/login?redirect=${encodeURIComponent(returnUrl)}`
        );
        return;
      }

      if (res.status === 409) {
        if (data?.code === "SEAT_CONFLICT") {
          setSeatConflict(true);
          throw new Error(
            data.message ||
              "Kursi yang dipilih baru saja dipesan oleh pembeli lain. Silakan pilih kursi lain."
          );
        }
        setSeatConflict(false);
        throw new Error(
          data?.message || "Kuota kategori tiket yang dipilih sudah habis."
        );
      }

      if (!res.ok) {
        throw new Error(data.message || "Gagal membuat pesanan.");
      }

      const orderCode = data.order?.order_code;

      if (!orderCode) {
        throw new Error("Nomor pesanan tidak diterima dari server.");
      }

      clearCheckoutSeats(targetEventId, targetTicketId);

      router.push(
        `/pembayaran?orderCode=${encodeURIComponent(orderCode)}`
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrors({ submit: err.message });
      } else {
        setErrors({
          submit: "Terjadi kesalahan saat memproses pesanan.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const bannerImg = event?.image || event?.poster || FALLBACK_IMAGE;
  const eventTitle = event?.title || "Detail Pemesanan Tiket";
  const lokasi = event
    ? [event.venue, event.city].filter(Boolean).join(", ")
    : "Venue Konser";
  const tanggal = formatEventDate(event?.date);
  const total = ticketPrice * qty;

  return (
    <main className="min-h-screen bg-white text-black">
      <HomeNavbar />

      <EventBanner
        image={bannerImg}
        title={eventTitle}
        location={lokasi}
        date={tanggal}
        price={formatPrice(ticketPrice)}
        category={event?.category || "Konser Musik"}
      />

      <PaymentTimerBar secondsLeft={secondsLeft} />

      <div className="mx-auto grid max-w-[1450px] grid-cols-1 items-start gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10 lg:px-10">
        <section className="min-w-0 space-y-6">
          {authChecked && !isLoggedIn && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
              <p className="font-bold">
                Perhatian: Anda belum masuk (login)
              </p>
              <p className="mt-1">
                Silakan{" "}
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/auth/login?redirect=${encodeURIComponent(
                        window.location.pathname + window.location.search
                      )}`
                    )
                  }
                  className="font-bold underline hover:text-amber-900"
                >
                  masuk ke akun CuanTix
                </button>{" "}
                agar e-tiket tersimpan aman pada akun Anda saat pembayaran
                berhasil.
              </p>
            </div>
          )}

          {eventLoading && (
            <div className="rounded-xl border border-purple-200 bg-purple-50 p-4 text-sm text-purple-800">
              <p className="font-bold">Memuat Detail Event...</p>
              <p className="mt-1">
                Sedang memeriksa konfigurasi kategori tiket dan kebutuhan pemilihan kursi sebelum pemesanan dapat dilanjutkan.
              </p>
            </div>
          )}

          {!eventLoading && eventLoadError && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-bold">Data Event Tidak Tersedia</p>
              <p className="mt-1">{eventLoadError}</p>
            </div>
          )}

          {errors.submit && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-bold">Gagal Membuat Pesanan</p>
              <p className="mt-1">{errors.submit}</p>
              {seatConflict && eventSlug && (
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/checkout?event=${encodeURIComponent(
                        eventSlug
                      )}&ticketId=${encodeURIComponent(
                        ticketIdParam || ""
                      )}&ticket=${encodeURIComponent(
                        ticketNameParam
                      )}&qty=${qty}&seatConflict=1`
                    )
                  }
                  className="mt-3 inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700"
                >
                  Kembali Pilih Kursi
                </button>
              )}
            </div>
          )}

          <div>
            <label htmlFor="firstName" className={labelClass}>
              Nama Depan:
            </label>
            <input
              id="firstName"
              type="text"
              autoComplete="given-name"
              value={form.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              className={inputClass}
            />
            <ErrorText message={errors.firstName} />
          </div>

          <div>
            <label htmlFor="lastName" className={labelClass}>
              Nama Belakang:
            </label>
            <input
              id="lastName"
              type="text"
              autoComplete="family-name"
              value={form.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              className={inputClass}
            />
            <ErrorText message={errors.lastName} />
          </div>

          <div>
            <label htmlFor="email" className={labelClass}>
              Email:
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              className={inputClass}
            />
            <ErrorText message={errors.email} />
          </div>

          <div>
            <label htmlFor="phone" className={labelClass}>
              Nomor Telepon:
            </label>

            <div className="flex gap-2">
              <div className="relative w-[110px] shrink-0">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-5 -translate-y-1/2 overflow-hidden rounded-full border border-gray-200"
                >
                  <span className="block h-1/2 bg-red-600" />
                  <span className="block h-1/2 bg-white" />
                </span>

                <select
                  aria-label="Kode negara"
                  value={form.countryCode}
                  onChange={(e) => update("countryCode", e.target.value)}
                  className="h-[52px] w-full cursor-pointer appearance-none rounded-md border border-pink-400 bg-white pl-11 pr-8 text-base outline-none transition focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
                >
                  <option value="+62">+62 (ID)</option>
                  <option value="+60">+60 (MY)</option>
                  <option value="+65">+65 (SG)</option>
                  <option value="+1">+1 (US)</option>
                </select>

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                  <GradientIcon
                    type="chevronDown"
                    size={16}
                    color="#4B5563"
                  />
                </span>
              </div>

              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={form.phone}
                onChange={(e) => update("phone", onlyDigits(e.target.value))}
                className={inputClass}
              />
            </div>

            <ErrorText message={errors.phone} />
          </div>

          <div>
            <label htmlFor="idNumber" className={labelClass}>
              Nomor Identitas (KTP/SIM/Paspor, dll.) :
            </label>
            <input
              id="idNumber"
              type="text"
              value={form.idNumber}
              onChange={(e) => update("idNumber", e.target.value)}
              className={inputClass}
            />
            <ErrorText message={errors.idNumber} />
          </div>

          <div>
            <span className={labelClass}>Tanggal Lahir:</span>

            <div className="flex gap-3">
              <input
                aria-label="Tanggal"
                placeholder="dd"
                inputMode="numeric"
                maxLength={2}
                value={form.dd}
                onChange={(e) => update("dd", onlyDigits(e.target.value))}
                className="h-[48px] w-[72px] rounded-md border border-pink-400 text-center outline-none transition focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
              />

              <input
                aria-label="Bulan"
                placeholder="mm"
                inputMode="numeric"
                maxLength={2}
                value={form.mm}
                onChange={(e) => update("mm", onlyDigits(e.target.value))}
                className="h-[48px] w-[96px] rounded-md border border-pink-400 text-center outline-none transition focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
              />

              <input
                aria-label="Tahun"
                placeholder="yyyy"
                inputMode="numeric"
                maxLength={4}
                value={form.yyyy}
                onChange={(e) => update("yyyy", onlyDigits(e.target.value))}
                className="h-[48px] w-[88px] rounded-md border border-pink-400 text-center outline-none transition focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
              />
            </div>

            <ErrorText message={errors.dob} />
          </div>

          <fieldset>
            <legend className="mb-2 text-base font-bold text-purple-800">
              Jenis Kelamin:
            </legend>

            <div className="space-y-2">
              {[
                { value: "L", label: "Laki Laki" },
                { value: "P", label: "Perempuan" },
              ].map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3"
                >
                  <input
                    type="radio"
                    name="gender"
                    value={option.value}
                    checked={form.gender === option.value}
                    onChange={() =>
                      update("gender", option.value as "L" | "P")
                    }
                    className="h-5 w-5 shrink-0 cursor-pointer appearance-none rounded-full border border-pink-400 bg-white transition checked:border-[6px] checked:border-pink-500"
                  />
                  {option.label}
                </label>
              ))}
            </div>

            <ErrorText message={errors.gender} />
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-base font-bold leading-snug text-purple-800">
              Saya setuju untuk menerima pemberitahuan terkait pemesanan tiket
              ini melalui akun WhatsApp saya, jika ada.
            </legend>

            <div className="flex gap-6">
              {[
                { value: "ya", label: "Iya, Setuju" },
                { value: "tidak", label: "Tidak Setuju" },
              ].map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3"
                >
                  <input
                    type="radio"
                    name="whatsapp"
                    value={option.value}
                    checked={form.whatsapp === option.value}
                    onChange={() =>
                      update("whatsapp", option.value as "ya" | "tidak")
                    }
                    className="h-5 w-5 shrink-0 cursor-pointer appearance-none rounded-full border border-pink-400 bg-white transition checked:border-[6px] checked:border-pink-500"
                  />
                  {option.label}
                </label>
              ))}
            </div>

            <ErrorText message={errors.whatsapp} />
          </fieldset>

          <div className="space-y-4">
            <div>
              <label className="flex cursor-pointer items-start gap-4">
                <input
                  type="checkbox"
                  checked={form.agreeTerms}
                  onChange={(e) => update("agreeTerms", e.target.checked)}
                  className="mt-1 h-7 w-7 shrink-0 cursor-pointer accent-pink-600"
                />

                <span className="font-bold leading-snug text-purple-800">
                  Dengan mengeklik &ldquo;Selanjutnya&rdquo;, Anda menyetujui
                  Syarat &amp; Ketentuan serta Kebijakan Privasi Cuantix.
                </span>
              </label>

              <ErrorText message={errors.agreeTerms} />
            </div>

            <div>
              <label className="flex cursor-pointer items-start gap-4">
                <input
                  type="checkbox"
                  checked={form.agreeData}
                  onChange={(e) => update("agreeData", e.target.checked)}
                  className="mt-1 h-7 w-7 shrink-0 cursor-pointer accent-pink-600"
                />

                <span className="font-bold leading-snug text-purple-800">
                  Dengan mengeklik &ldquo;Selanjutnya&rdquo;, Anda menyetujui
                  Kebijakan Pemrosesan Data Pribadi Cuantix.
                </span>
              </label>

              <ErrorText message={errors.agreeData} />
            </div>
          </div>

          <div className="flex items-center gap-6 pt-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="rounded-lg border border-purple-500 px-8 py-3 font-bold text-purple-800 transition hover:bg-purple-50"
            >
              Sebelumnya
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={
                expired ||
                isSubmitting ||
                eventLoading ||
                !event ||
                Boolean(eventLoadError)
              }
              className="flex items-center gap-2 rounded-lg border border-purple-500 bg-purple-600 px-8 py-3 font-bold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-300 disabled:text-gray-500"
            >
              {eventLoading ? (
                <span>Memuat Data Event...</span>
              ) : isSubmitting ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  <span>Memproses Pesanan...</span>
                </>
              ) : (
                <span>Lanjut ke Pembayaran</span>
              )}
            </button>
          </div>
        </section>

        <aside className="min-w-0 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-xl border border-pink-300 bg-white shadow-sm">
            <div className="border-b border-pink-300 px-5 py-5">
              <h2 className="font-bold text-purple-800">
                {ticketNameParam}
              </h2>

              <p className="mt-2 text-sm text-gray-700">
                Jumlah:{" "}
                <span className="font-semibold text-gray-900">
                  {qty} Tiket
                </span>
              </p>

              <p className="mt-1 text-sm text-gray-700">
                Harga per Tiket:{" "}
                <span className="font-semibold text-gray-900">
                  {formatPrice(ticketPrice)}
                </span>
              </p>

              {selectedSeats.length > 0 && (
                <div className="mt-3 rounded-lg border border-purple-200 bg-purple-50/60 px-3 py-2">
                  <p className="text-xs font-bold text-purple-900">
                    Kursi Dipilih ({selectedSeats.length}/{qty}):
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedSeats.map((s) => (
                      <span
                        key={`${s.zoneId}-${s.seat}`}
                        className="rounded-md border border-purple-200 bg-white px-2 py-0.5 text-xs font-semibold text-purple-800"
                      >
                        {s.section} · {s.seat}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-b border-pink-300 px-5 py-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Waktu &amp; Lokasi Acara:
              </p>

              <p className="mt-1 font-bold text-purple-900">{tanggal}</p>
              <p className="mt-1 text-gray-600">{lokasi}</p>
            </div>

            <ul className="space-y-3 px-5 py-4 text-sm text-purple-800">
              <li className="flex items-center gap-3">
                <GradientIcon type="wallet" size={20} />
                Pengembalian dana tidak diperbolehkan.
              </li>

              <li className="flex items-center gap-3">
                <GradientIcon type="ticket" size={20} />
                Konfirmasi Instan via Midtrans Snap
              </li>

              <li className="flex items-center gap-3">
                <GradientIcon type="calendar" size={20} />
                Berlaku pada tanggal pelaksanaan acara
              </li>
            </ul>

            <div className="h-2 bg-gradient-to-r from-purple-800 to-pink-500" />

            <div className="flex items-center justify-between gap-3 px-5 py-4 text-base">
              <span className="font-semibold text-gray-800">
                Total Pembayaran:
              </span>

              <span className="font-extrabold text-purple-900">
                {formatPrice(total)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function InputDataPribadiPage() {
  return (
    <Suspense fallback={null}>
      <InputDataPribadiContent />
    </Suspense>
  );
}
