"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Ticket,
  MapPin,
  Sparkles,
  CalendarDays,
  Music2,
  Zap,
} from "lucide-react";
import BannerIndicators from "@/components/banner/BannerIndicators";

const SLIDES = [
  {
    id: "favorite",
    type: "image",
    image: "/image/banner_1.png",
    title: "Temukan Event Favoritmu",
    href: "/events/terbaru",
    button: "Jelajahi Event",
  },
  {
    id: "ticket",
    type: "design",
    label: "TIKET EVENT",
    title: "Jangan Sampai Kehabisan Tiket!",
    description:
      "Temukan event incaranmu dan amankan tiketnya sebelum kehabisan.",
    button: "Jelajahi Event",
    href: "/events/terbaru",
    theme: "pink",
  },
  {
    id: "easy",
    type: "design",
    label: "PESAN TIKET LEBIH MUDAH",
    title: "Satu Tempat untuk Semua Keseruan",
    description:
      "Jelajahi event, pilih tiket, dan nikmati pengalaman pemesanan praktis bersama CuanTix.",
    button: "Jelajahi Event",
    href: "/events/terbaru",
    theme: "purple",
  },
  {
    id: "location",
    type: "design",
    label: "EXPLORE YOUR CITY",
    title: "Keseruan Ada di Sekitarmu!",
    description:
      "Temukan konser, festival, dan acara menarik dari berbagai kota di Indonesia.",
    button: "Jelajahi Event",
    href: "/events/terbaru",
    theme: "blue",
  },
] as const;

export default function HeroBanner() {
  const [activeBanner, setActiveBanner] = useState(0);
  const total = SLIDES.length;

  const nextBanner = useCallback(() => {
    setActiveBanner((current) => (current + 1) % total);
  }, [total]);

  const previousBanner = useCallback(() => {
    setActiveBanner((current) => (current - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    const timer = setInterval(nextBanner, 6000);
    return () => clearInterval(timer);
  }, [nextBanner, activeBanner]);

  const current = SLIDES[activeBanner];

  const themeClass =
    current.type === "design" && current.theme === "pink"
      ? "from-[#351078] via-[#8D1CC1] to-[#ED299B]"
      : current.type === "design" && current.theme === "purple"
        ? "from-[#210C65] via-[#6426C9] to-[#A52BC6]"
        : "from-[#171B65] via-[#4230B7] to-[#A02BC1]";

  // Style dasar tombol (tanpa margin)
  const buttonBase =
    "inline-flex w-fit items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#E91E8C] font-bold text-white shadow-lg shadow-purple-950/30 transition duration-300 hover:-translate-y-0.5 hover:from-[#6D28D9] hover:to-[#DB187F] hover:shadow-xl sm:gap-2 sm:rounded-xl";

  // Tombol di slide desain (pakai margin atas)
  const buttonDesignClass = `${buttonBase} mt-4 px-5 py-2.5 text-[10px] sm:mt-5 sm:px-6 sm:py-3 sm:text-xs md:text-sm`;

  // Tombol di atas gambar banner (ukuran ikut skala banner, tanpa margin)
  const buttonImageClass = `${buttonBase} px-2.5 py-1 text-[8px] sm:px-4 sm:py-1.5 sm:text-[11px] md:px-5 md:py-2 md:text-xs lg:px-6 lg:py-2.5 lg:text-sm`;

  return (
    <section className="w-full">
      <div className="mx-auto max-w-[1480px] px-4 pt-4 pb-3 sm:px-6 md:px-8 lg:px-10">
        <div className="group relative isolate overflow-hidden rounded-2xl border border-gray-100 bg-[#24105E] shadow-md md:rounded-3xl">
          {/* BANNER GAMBAR */}
          {current.type === "image" ? (
            <div className="relative w-full">
              <Image
                src={current.image}
                alt={current.title}
                width={2172}
                height={724}
                priority
                sizes="(max-width: 1480px) 100vw, 1480px"
                className="block h-auto w-full"
              />

              {/* TOMBOL JELAJAHI EVENT (di bawah teks deskripsi gambar) */}
              <div className="absolute left-[6.8%] top-[81%] z-10">
                <Link href={current.href} className={buttonImageClass}>
                  {current.button}
                  <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4" />
                </Link>
              </div>
            </div>
          ) : (
            <div
              className={`relative aspect-[16/7] w-full overflow-hidden bg-gradient-to-br sm:aspect-[2.4/1] lg:aspect-[3/1] ${themeClass}`}
            >
              {/* DEKORASI */}
              <div className="absolute -right-16 -top-28 h-72 w-72 rounded-full border border-white/10 sm:h-96 sm:w-96" />
              <div className="absolute -right-8 -top-20 h-56 w-56 rounded-full border border-white/10 sm:h-72 sm:w-72" />
              <div className="absolute -bottom-32 right-[15%] h-72 w-72 rounded-full bg-white/10 blur-3xl" />

              {/* IKON UTAMA */}
              <div className="absolute right-[8%] top-1/2 hidden -translate-y-1/2 sm:block">
                <div className="flex h-36 w-36 items-center justify-center rounded-[35px] border border-white/20 bg-white/10 shadow-2xl backdrop-blur-md md:h-52 md:w-52 md:rounded-[48px]">
                  {current.id === "ticket" && (
                    <Ticket className="h-20 w-20 -rotate-12 text-white md:h-28 md:w-28" />
                  )}

                  {current.id === "easy" && (
                    <div className="relative">
                      <Sparkles className="h-20 w-20 text-white md:h-28 md:w-28" />
                      <Music2 className="absolute -bottom-4 -right-7 h-10 w-10 text-pink-200 md:h-14 md:w-14" />
                    </div>
                  )}

                  {current.id === "location" && (
                    <MapPin className="h-20 w-20 text-white md:h-28 md:w-28" />
                  )}
                </div>

                <div className="absolute -right-5 -top-5 rounded-2xl border border-white/20 bg-white/15 p-3 backdrop-blur-md">
                  {current.id === "ticket" ? (
                    <Sparkles className="h-7 w-7 text-pink-200" />
                  ) : current.id === "easy" ? (
                    <Ticket className="h-7 w-7 text-pink-200" />
                  ) : (
                    <CalendarDays className="h-7 w-7 text-pink-200" />
                  )}
                </div>

                {current.id === "location" && (
                  <div className="absolute -bottom-5 -left-5 rounded-full bg-pink-400 p-3">
                    <Zap className="h-7 w-7 text-white" />
                  </div>
                )}
              </div>

              {/* KONTEN */}
              <div className="relative z-10 flex h-full w-full max-w-[70%] flex-col justify-center px-5 py-5 text-white sm:px-8 md:px-12 lg:px-16">
                <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-[9px] font-bold tracking-wider backdrop-blur-sm sm:px-4 sm:py-2 sm:text-xs">
                  <Sparkles className="h-3.5 w-3.5 text-pink-200 sm:h-4 sm:w-4" />
                  {current.label}
                </div>

                <h2 className="max-w-[560px] text-xl font-extrabold leading-tight tracking-tight sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl">
                  {current.title}
                </h2>

                <p className="mt-2 max-w-[450px] text-[10px] leading-relaxed text-white/85 sm:mt-3 sm:text-xs md:text-sm lg:text-base">
                  {current.description}
                </p>

                {/* TOMBOL JELAJAHI EVENT */}
                <Link href={current.href} className={buttonDesignClass}>
                  {current.button}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <span className="absolute bottom-5 right-7 hidden text-sm font-semibold italic text-white/60 sm:block">
                Live Your Moment
              </span>
            </div>
          )}

          {/* NAVIGASI */}
          <button
            type="button"
            onClick={previousBanner}
            aria-label="Banner sebelumnya"
            className="absolute left-3 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md transition hover:scale-105 hover:bg-white sm:left-4 sm:h-10 sm:w-10"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={nextBanner}
            aria-label="Banner berikutnya"
            className="absolute right-3 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md transition hover:scale-105 hover:bg-white sm:right-4 sm:h-10 sm:w-10"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <BannerIndicators
            total={total}
            activeIndex={activeBanner}
            onSelect={setActiveBanner}
          />
        </div>
      </div>
    </section>
  );
}