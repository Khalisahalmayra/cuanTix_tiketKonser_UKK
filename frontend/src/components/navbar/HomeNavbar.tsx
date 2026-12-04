
"use client";

import React, { useState, useRef, useEffect, RefObject } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import SearchBar from "@/components/search/SearchBar";
import GradientIcon from "@/components/icon/GradientIcon";
import ChatWidget, { OPEN_CHAT_EVENT } from "@/components/chat/ChatWidget";
import NotificationBell from "@/components/notifications/NotificationBell";
import LogoutConfirmModal from "@/components/account/LogoutConfirmModal";

const KOTA_LIST: string[] = [
  "Jakarta",
  "Surabaya",
  "Bandung",
  "Medan",
  "Semarang",
  "Makassar",
  "Palembang",
  "Tangerang",
  "Depok",
  "Bekasi",
  "Bogor",
  "Yogyakarta",
  "Malang",
  "Denpasar",
  "Batam",
  "Pekanbaru",
  "Bandar Lampung",
  "Padang",
  "Banjarmasin",
  "Samarinda",
  "Balikpapan",
  "Pontianak",
  "Manado",
  "Jayapura",
];

type GroupedKota = Record<string, string[]>;

type UserInfo = {
  nama: string;
  tipe: string;
  foto?: string;
};

const ROUTES = {
  buatEvent: "/buat-event",
  profil: "/akun/profile",
  riwayatTransaksi: "/akun/riwayat-transaksi",
  metodePembayaran: "/akun/metode-pembayaran",
  pesananKamu: "/akun/pesanan",
  pengajuanSaya: "/akun/pengajuan",
  ulasanSaya: "/akun/ulasan",
  pengaturanAkun: "/akun/pengaturan",
  pusatBantuan: "/bantuan",
  caraBeliTiket: "/bantuan/cara-beli-tiket",
  notifikasi: "/akun/notifikasi",
  wishlist: "/akun/wishlist",
} as const;

const CONTACT_WA_NUMBER = "6285220289837";
const CONTACT_EMAIL = "pumpkindspie@gmail.com";

function buildWhatsAppLink(nama: string): string {
  const text = `Halo Cuantix, saya ${nama}. Saya butuh bantuan terkait pemesanan tiket.`;
  return `https://wa.me/${CONTACT_WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

function buildEmailLink(nama: string): string {
  const subject = "Bantuan Cuantix";
  const body = `Halo tim Cuantix,\n\nNama: ${nama}\nKendala: \n\nTerima kasih.`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const SEARCH_BORDER_GRADIENT =
  "linear-gradient(90deg,#7C3AED 0%,#E91E8C 100%)";

function pillClass(active: boolean): string {
  return `flex h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all duration-200 cursor-pointer sm:text-sm ${
    active
      ? "border-[#7C3AED] bg-[#FAF5FF] text-[#7C3AED] shadow-2xs"
      : "border-gray-200/90 bg-white text-gray-700 hover:border-purple-300 hover:bg-[#FAF8FE] hover:text-[#7C3AED]"
  }`;
}

function groupByLetter(list: string[]): GroupedKota {
  const sorted = [...list].sort((a, b) => a.localeCompare(b));
  const groups: GroupedKota = {};

  for (const kota of sorted) {
    const letter = kota[0].toUpperCase();
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(kota);
  }

  return groups;
}

function useOutsideClose<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onClose: () => void
): void {
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }

    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [ref, onClose]);
}

type MenuItemProps = {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
};

function MenuItem({
  icon,
  label,
  onClick,
  href,
  danger = false,
}: MenuItemProps) {
  const className =
    "w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left text-[13px] font-semibold hover:bg-[#F3EBFF] transition-colors";

  const style = {
    color: danger ? "#E11D2E" : "#3B0F8C",
  };

  const content = (
    <>
      <span className="w-6 h-6 flex items-center justify-center shrink-0">
        {icon}
      </span>
      {label}
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={className}
      style={style}
    >
      {content}
    </button>
  );
}

export default function HomeNavbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Lokasi aktif diambil dari URL
  const selectedLokasi = searchParams.get("city") || "Semua Lokasi";

  const [lokasiOpen, setLokasiOpen] = useState(false);
  const [lokasiQuery, setLokasiQuery] = useState("");

  const lokasiRef = useRef<HTMLDivElement>(null);
  useOutsideClose(lokasiRef, () => setLokasiOpen(false));

  const [akunOpen, setAkunOpen] = useState(false);
  const akunRef = useRef<HTMLDivElement>(null);
  useOutsideClose(akunRef, () => setAkunOpen(false));

  const [helpOpen, setHelpOpen] = useState(false);
  const helpRef = useRef<HTMLDivElement>(null);
  useOutsideClose(helpRef, () => setHelpOpen(false));

  const [logoutOpen, setLogoutOpen] = useState(false);

  const [user, setUser] = useState<UserInfo>({
    nama: "Pengguna",
    tipe: "Personal",
  });

  // Mengambil data user
  useEffect(() => {
    let active = true;

    async function fetchUser() {
      try {
        const res = await fetch("http://localhost:4000/api/auth/me", {
          method: "GET",
          credentials: "include",
        });

        if (!res.ok) return;

        const data = await res.json();

        if (active && data.user) {
          setUser((prev) => ({
            ...prev,
            nama: data.user.name || "Pengguna",
            tipe: data.user.role === "admin" ? "Admin" : "Personal",
          }));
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

  // Memilih kota dan menyimpan filter ke URL
  function handleSelectLokasi(kota: string) {
    const params = new URLSearchParams(searchParams.toString());

    if (kota === "Semua Lokasi") {
      params.delete("city");
    } else {
      params.set("city", kota);
    }

    const query = params.toString();

    router.push(query ? `${pathname}?${query}` : pathname);

    setLokasiOpen(false);
    setLokasiQuery("");
  }

  const filteredKota = KOTA_LIST.filter((kota) =>
    kota.toLowerCase().includes(lokasiQuery.toLowerCase())
  );

  const groupedKota = groupByLetter(filteredKota);

  function closeAll(): void {
    setLokasiOpen(false);
    setAkunOpen(false);
    setHelpOpen(false);
  }

  function goTo(path: string): void {
    closeAll();
    router.push(path);
  }

  function handleLogout(): void {
    closeAll();
    setLogoutOpen(true);
  }

  async function confirmLogout(): Promise<void> {
    try {
      const res = await fetch("http://localhost:4000/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Logout gagal");
      }

      setLogoutOpen(false);
      router.replace("/");
    } catch (error) {
      console.error("Gagal logout:", error);
      alert("Tidak dapat melakukan logout. Silakan coba lagi.");
    }
  }

  function openWebsiteChat(): void {
    closeAll();
    window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
  }

  return (
    <div
      style={{ fontFamily: "'Poppins', 'Inter', sans-serif" }}
      className="relative z-40 w-full bg-white"
    >
      <nav className="mx-auto flex h-[82px] md:h-[88px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8 md:px-10 lg:gap-8 lg:px-14 xl:px-16">

        {/* LOGO */}
        <div className="flex items-center shrink-0">
          <img
            src="/image/logo-cuantix.png"
            alt="Cuantix"
            className="h-12 w-auto shrink-0 object-contain md:h-14"
          />
        </div>

        {/* SEARCH */}
        <div className="mx-auto hidden max-w-[420px] flex-1 sm:block lg:max-w-[460px]">
          <SearchBar />
        </div>

        {/* BUAT EVENT KAMU */}
        <button
          type="button"
          onClick={() => router.push(ROUTES.buatEvent)}
          className={`shrink-0 ${pillClass(false)}`}
        >
          <GradientIcon type="plusCircle" size={16} />
          Buat Event Kamu
        </button>

        {/* LOKASI */}
        <div className="relative shrink-0" ref={lokasiRef}>
          <button
            type="button"
            onClick={() => {
              const next = !lokasiOpen;
              closeAll();
              setLokasiOpen(next);
            }}
            className={pillClass(lokasiOpen)}
          >
            <GradientIcon type="mapPin" size={16} />
            {selectedLokasi}
          </button>

          {lokasiOpen && (
            <div className="absolute right-0 mt-3 w-72 bg-white rounded-2xl shadow-2xl p-4 z-50 max-h-96 flex flex-col">
              {/* SEARCH KOTA */}
              <div className="flex items-center gap-2 rounded-full border-2 border-[#7C3AED] px-4 py-2 mb-3 shrink-0">
                <input
                  autoFocus
                  value={lokasiQuery}
                  onChange={(e) => setLokasiQuery(e.target.value)}
                  placeholder="Cari Nama Kota"
                  className="flex-1 outline-none bg-transparent text-sm text-[#6D28D9]"
                />
                <GradientIcon type="search" size={16} />
              </div>

              <div className="overflow-y-auto pr-1">

                {/* SEMUA LOKASI */}
                <button
                  type="button"
                  onClick={() => handleSelectLokasi("Semua Lokasi")}
                  className={`w-full text-left text-sm py-2 px-2 rounded-lg mb-1 ${
                    selectedLokasi === "Semua Lokasi"
                      ? "bg-purple-50 text-[#7C3AED] font-bold"
                      : "text-gray-700 hover:bg-purple-50"
                  }`}
                >
                  Semua Lokasi
                </button>

                {Object.keys(groupedKota).length === 0 && (
                  <p className="text-xs text-gray-400 px-1 py-2">
                    Kota tidak ditemukan
                  </p>
                )}

                {Object.entries(groupedKota).map(([letter, kotas]) => (
                  <div key={letter} className="mb-2">
                    <div className="text-xs font-bold text-gray-800 px-1 pt-1 pb-0.5">
                      {letter}
                    </div>

                    {kotas.map((kota) => (
                      <button
                        key={kota}
                        type="button"
                        onClick={() => handleSelectLokasi(kota)}
                        className={`w-full text-left text-sm py-1.5 px-2 rounded hover:bg-purple-50 ${
                          selectedLokasi === kota
                            ? "bg-purple-50 text-[#7C3AED] font-bold"
                            : "text-gray-700"
                        }`}
                      >
                        {kota}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* NOTIFIKASI */}
        <NotificationBell allHref={ROUTES.notifikasi} />

        {/* PUSAT BANTUAN */}
        <div className="relative shrink-0" ref={helpRef}>
          <button
            type="button"
            onClick={() => {
              const next = !helpOpen;
              closeAll();
              setHelpOpen(next);
            }}
            aria-label="Pusat Bantuan"
            aria-haspopup="menu"
            aria-expanded={helpOpen}
            className={`flex h-[44px] w-[44px] items-center justify-center rounded-full border transition-all duration-200 cursor-pointer ${
              helpOpen
                ? "border-[#7C3AED] bg-[#FAF5FF] shadow-2xs"
                : "border-gray-200/90 bg-white hover:border-purple-300 hover:bg-[#FAF8FE]"
            }`}
          >
            <GradientIcon type="help" size={20} />
          </button>

          {helpOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-3 w-[300px] max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-2xl z-50 overflow-hidden"
            >
              <div className="px-4 pt-4 pb-2">
                <h4 className="text-[15px] font-bold text-gray-900">
                  Pusat Bantuan
                </h4>
                <p className="mt-1 text-xs text-gray-500">
                  Ada kendala? Kami siap membantu kamu.
                </p>
              </div>

              <div className="px-4 pb-2">
                <MenuItem
                  icon={<GradientIcon type="help" size={20} />}
                  label="Pertanyaan Umum (FAQ)"
                  onClick={() => goTo(ROUTES.pusatBantuan)}
                />
                <MenuItem
                  icon={<GradientIcon type="ticket" size={20} />}
                  label="Cara Membeli Tiket"
                  onClick={() => goTo(ROUTES.caraBeliTiket)}
                />
              </div>

              <div className="border-t border-gray-200 px-4 pt-3 pb-2">
                <h5 className="mb-1 text-xs font-bold uppercase tracking-wide text-gray-500">
                  Hubungi Kami
                </h5>
                <MenuItem
                  icon={<GradientIcon type="messageSquare" size={20} />}
                  label="Chat di Website"
                  onClick={openWebsiteChat}
                />
                <MenuItem
                  icon={<GradientIcon type="whatsapp" size={20} />}
                  label="Chat via WhatsApp"
                  href={buildWhatsAppLink(user.nama)}
                />
                <MenuItem
                  icon={<GradientIcon type="mail" size={20} />}
                  label="Kirim Email"
                  href={buildEmailLink(user.nama)}
                />
              </div>

              <div className="border-t border-gray-200 px-4 py-3 text-center">
                <button
                  type="button"
                  onClick={() => goTo(ROUTES.pusatBantuan)}
                  className="text-[13px] font-semibold transition-opacity hover:opacity-80"
                  style={{ color: "#E91E8C" }}
                >
                  Buka Pusat Bantuan
                </button>
              </div>
            </div>
          )}
        </div>

        {/* AKUN */}
        <div className="relative shrink-0" ref={akunRef}>
          <button
            type="button"
            onClick={() => {
              const next = !akunOpen;
              closeAll();
              setAkunOpen(next);
            }}
            aria-haspopup="menu"
            aria-expanded={akunOpen}
            className="flex h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold text-white shadow-sm transition-all hover:opacity-95 hover:shadow-md active:scale-[0.98] cursor-pointer sm:text-sm"
            style={{ background: SEARCH_BORDER_GRADIENT }}
          >
            <GradientIcon type="user" size={16} color="#ffffff" />
            Akun
          </button>

          {akunOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-3 w-[300px] max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-2xl z-50 overflow-hidden"
            >
              {/* KARTU PROFIL */}
              <div className="p-3">
                <button
                  type="button"
                  onClick={() => goTo(ROUTES.profil)}
                  className="w-full flex items-center gap-3 rounded-xl bg-[#EDEDED] px-2.5 py-2.5 text-left hover:bg-[#E4E4E4] transition-colors"
                >
                  {user.foto ? (
                    <img
                      src={user.foto}
                      alt={user.nama}
                      className="w-14 h-14 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-14 h-14 rounded-full bg-[#C9B8E8] flex items-center justify-center shrink-0">
                      <GradientIcon type="user" size={28} color="#ffffff" />
                    </span>
                  )}

                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] text-gray-900 truncate">
                      {user.nama}
                    </span>
                    <span
                      className="inline-block mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ background: "#FBD3E6", color: "#E91E8C" }}
                    >
                      {user.tipe}
                    </span>
                  </span>

                  <GradientIcon type="chevronRight" size={20} />
                </button>
              </div>

              {/* MY ACTIVITY */}
              <div className="px-4 pt-1 pb-2">
                <h4 className="text-[15px] font-bold text-gray-900 mb-1">
                  My Activity
                </h4>
                <MenuItem
                  icon={<GradientIcon type="trending" size={20} />}
                  label="Riwayat Transaksi"
                  onClick={() => goTo(ROUTES.riwayatTransaksi)}
                />
                <MenuItem
                  icon={<GradientIcon type="wallet" size={20} />}
                  label="Metode Pembayaran"
                  onClick={() => goTo(ROUTES.metodePembayaran)}
                />
                <MenuItem
                  icon={<GradientIcon type="fileText" size={20} />}
                  label="Pesanan Kamu"
                  onClick={() => goTo(ROUTES.pesananKamu)}
                />
                <MenuItem
                  icon={<GradientIcon type="megaphone" size={20} />}
                  label="Pengajuan Saya"
                  onClick={() => goTo(ROUTES.pengajuanSaya)}
                />
                <MenuItem
                  icon={<GradientIcon type="messageSquare" size={20} />}
                  label="Ulasan Saya"
                  onClick={() => goTo(ROUTES.ulasanSaya)}
                />
                <MenuItem
                  icon={<GradientIcon type="heart" size={20} />}
                  label="Wishlist"
                  onClick={() => goTo(ROUTES.wishlist)}
                />
              </div>

              {/* PUSAT BANTUAN */}
              <div className="px-4 pt-2 pb-3">
                <h4 className="text-[15px] font-bold text-gray-900 mb-1">
                  Pusat Bantuan
                </h4>
                <MenuItem
                  icon={<GradientIcon type="settings" size={20} />}
                  label="Pengaturan Akun"
                  onClick={() => goTo(ROUTES.pengaturanAkun)}
                />
                <MenuItem
                  icon={<GradientIcon type="help" size={20} />}
                  label="Pusat Bantuan"
                  onClick={() => goTo(ROUTES.pusatBantuan)}
                />
              </div>

              {/* KELUAR */}
              <div className="border-t border-gray-300 px-4 py-3">
                <MenuItem
                  icon={<GradientIcon type="logOut" size={20} />}
                  label="Keluar"
                  danger
                  onClick={handleLogout}
                />
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* KONFIRMASI KELUAR */}
      <LogoutConfirmModal
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={confirmLogout}
      />

      {/* CHAT WEBSITE */}
      <ChatWidget />
    </div>
  );
}
