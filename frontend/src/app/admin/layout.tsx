"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  LayoutDashboard,
  Calendar,
  FileCheck2,
  Globe,
  Users,
  Receipt,
  BarChart3,
  Activity,
  LogOut,
  Menu,
  X,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const PAGE_LABELS: { match: (p: string) => boolean; title: string }[] = [
  { match: (p) => p === "/admin" || p === "/admin/dashboard", title: "Dashboard" },
  { match: (p) => p.startsWith("/admin/events/new"), title: "Tambah Event" },
  { match: (p) => p.includes("/edit"), title: "Edit Event" },
  { match: (p) => p.startsWith("/admin/events"), title: "Kelola Event" },
  { match: (p) => p.startsWith("/admin/pengajuan-event/"), title: "Detail Pengajuan" },
  { match: (p) => p.startsWith("/admin/pengajuan-event"), title: "Pengajuan Event" },
  { match: (p) => p.startsWith("/admin/transaksi"), title: "Kelola Transaksi" },
  { match: (p) => p.startsWith("/admin/laporan"), title: "Laporan" },
  { match: (p) => p.startsWith("/admin/monitoring-petugas"), title: "Monitoring Petugas" },
  { match: (p) => p.startsWith("/admin/petugas"), title: "Kelola Petugas" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);
  const [drawerOpenForPath, setDrawerOpenForPath] = useState<string | null>(
    null
  );
  const drawerOpen = drawerOpenForPath === pathname;
  const setDrawerOpen = (open: boolean) =>
    setDrawerOpenForPath(open ? pathname : null);

  useEffect(() => {
    let active = true;

    const checkAdmin = async () => {
      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          router.replace("/auth/login");
          return;
        }

        const data = await response.json();
        const user = data.user ?? data;

        if (user.role !== "admin") {
          router.replace("/auth/login");
          return;
        }

        if (active) setAllowed(true);
      } catch {
        router.replace("/auth/login");
      }
    };

    checkAdmin();

    return () => {
      active = false;
    };
  }, [router]);

  // Tutup drawer saat menekan Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpenForPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Gagal logout:", error);
    } finally {
      router.replace("/auth/login");
      router.refresh();
    }
  };

  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F5FC]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#7C3AED] border-t-transparent" />
          <p className="text-xs font-medium text-slate-500">
            Memverifikasi akses admin...
          </p>
        </div>
      </div>
    );
  }

  const isDashboardActive =
    pathname === "/admin" || pathname === "/admin/dashboard";
  const isEventsActive = pathname.startsWith("/admin/events");
  const isSubmissionsActive = pathname.startsWith("/admin/pengajuan-event");
  const isTransactionsActive = pathname.startsWith("/admin/transaksi");
  const isReportsActive = pathname.startsWith("/admin/laporan");
  const isMonitoringPetugasActive = pathname.startsWith("/admin/monitoring-petugas");
  const isPetugasActive = pathname.startsWith("/admin/petugas");

  const activePageTitle =
    PAGE_LABELS.find((item) => item.match(pathname))?.title ?? "Admin";

  const renderSidebarContent = (showCloseButton: boolean) => (
    <>
      {/* Brand Header (diam di atas sidebar) */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-5 pt-5 pb-4 border-b border-purple-800/30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-white p-1 shadow-sm">
            <Image
              src="/image/logo-cuantix.png"
              alt="CuanTix Logo"
              fill
              sizes="36px"
              className="object-contain p-0.5"
              priority
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight text-white">
              CuanTix <span className="text-[#E91E8C]">Admin</span>
            </h1>
            <p className="truncate text-[11px] font-medium text-purple-300/80">
              Workspace Manajemen
            </p>
          </div>
        </div>

        {showCloseButton && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu navigasi"
            className="rounded-lg p-1.5 text-purple-200 hover:bg-white/10 hover:text-white cursor-pointer lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigasi Menu (scroll internal jika layar pendek) */}
      <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-1.5 text-xs font-semibold">
        <Link
          href="/admin/dashboard"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${isDashboardActive
            ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
            : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
            }`}
        >
          <LayoutDashboard
            className={`h-4 w-4 shrink-0 ${isDashboardActive ? "text-purple-300" : "text-purple-300/70"
              }`}
          />
          <span>Dashboard</span>
        </Link>

        <Link
          href="/admin/events"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${isEventsActive
            ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
            : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
            }`}
        >
          <Calendar
            className={`h-4 w-4 shrink-0 ${isEventsActive ? "text-purple-300" : "text-purple-300/70"
              }`}
          />
          <span>Kelola Event</span>
        </Link>

        <Link
          href="/admin/pengajuan-event"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${isSubmissionsActive
            ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
            : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
            }`}
        >
          <FileCheck2
            className={`h-4 w-4 shrink-0 ${isSubmissionsActive ? "text-purple-300" : "text-purple-300/70"
              }`}
          />
          <span>Pengajuan Event</span>
        </Link>

        <Link
          href="/admin/transaksi"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${isTransactionsActive
            ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
            : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
            }`}
        >
          <Receipt
            className={`h-4 w-4 shrink-0 ${isTransactionsActive ? "text-purple-300" : "text-purple-300/70"
              }`}
          />
          <span>Kelola Transaksi</span>
        </Link>

        <Link
          href="/admin/laporan"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${
            isReportsActive
              ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
              : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
          }`}
        >
          <BarChart3
            className={`h-4 w-4 shrink-0 ${
              isReportsActive ? "text-purple-300" : "text-purple-300/70"
            }`}
          />
          <span>Laporan</span>
        </Link>

        <Link
          href="/admin/petugas"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${isPetugasActive
            ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
            : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
            }`}
        >
          <Users
            className={`h-4 w-4 shrink-0 ${isPetugasActive ? "text-purple-300" : "text-purple-300/70"
              }`}
          />
          <span>Kelola Petugas</span>
        </Link>

        <Link
          href="/admin/monitoring-petugas"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-all ${
            isMonitoringPetugasActive
              ? "bg-purple-600/35 text-white font-bold shadow-xs border-l-4 border-[#7C3AED]"
              : "text-purple-200/75 hover:bg-white/10 hover:text-white border-l-4 border-transparent"
          }`}
        >
          <Activity
            className={`h-4 w-4 shrink-0 ${
              isMonitoringPetugasActive
                ? "text-purple-300"
                : "text-purple-300/70"
            }`}
          />
          <span>Monitoring Petugas</span>
        </Link>

        <div className="my-4 border-t border-purple-800/40" />

        <Link
          href="/home"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-purple-200/75 hover:bg-white/10 hover:text-white transition-all border-l-4 border-transparent"
        >
          <Globe className="h-4 w-4 shrink-0 text-purple-300/70" />
          <span>Lihat Situs</span>
        </Link>
      </nav>

      {/* Footer Logout (selalu menempel di bawah viewport sidebar) */}
      <div className="shrink-0 p-4 border-t border-purple-800/40">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-all cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8F5FC] text-slate-900">
      {/* Sidebar Desktop Tetap di Viewport */}
      <aside className="hidden lg:flex h-screen w-64 shrink-0 flex-col bg-[#2D1065] text-white border-r border-purple-950/40">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer & Backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi Admin"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col bg-[#2D1065] text-white shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Kolom Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Topbar Mobile & Tablet */}
        <header className="shrink-0 z-30 flex items-center justify-between gap-3 border-b border-purple-100 bg-white px-4 py-3 shadow-2xs lg:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-200 bg-[#F8F5FC] text-[#7C3AED] hover:bg-purple-100 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-[#2D1065]">
                CuanTix <span className="text-[#E91E8C]">Admin</span>
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500">
                {activePageTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </header>

        {/* Area Scroll Konten Independen */}
        <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
