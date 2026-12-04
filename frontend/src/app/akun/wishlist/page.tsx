
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import AccountSidebar, { type AccountUser } from "@/components/account/AccountSidebar";

const TITLE_GRADIENT = "linear-gradient(90deg,#E91E8C 0%,#5B1AA8 100%)";
const BUTTON_PINK = "#EC407A";

export default function WishlistPage() {
  const router = useRouter();

  const [user, setUser] = useState<AccountUser>({
    nama: "Pengguna",
    tipe: "Personal",
    foto: "",
  });

  useEffect(() => {
    let active = true;

    async function fetchUser() {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/auth/me`,
          {
            method: "GET",
            credentials: "include",
          }
        );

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

          {/* EMPTY STATE */}
          <section className="mt-6 flex flex-col items-center gap-3 rounded-[10px] bg-white px-6 py-16 text-center shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
            <GradientIcon type="heart" size={48} />

            <p className="text-[15px] font-bold text-gray-900">
              Wishlist kamu masih kosong
            </p>

            <p className="max-w-sm text-[12px] text-gray-600">
              Tekan ikon hati pada event yang kamu suka, supaya mudah ditemukan
              lagi nanti.
            </p>

            <button
              onClick={() => router.push("/home")}
              className="mt-2 h-[36px] rounded-full px-8 text-[13px] font-semibold text-white shadow-md transition-opacity hover:opacity-90"
              style={{ background: BUTTON_PINK }}
            >
              Cari Event
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}
