"use client";

import React, { useState } from "react";
import { TrendingUp } from "lucide-react";

import { formatCurrencyRupiah, formatDateIndonesian } from "../../utils";

export interface DailyReportPoint {
  date: string;
  revenue: number;
  transactions: number;
  tickets_sold: number;
}

function formatCompactRupiah(amount: number): string {
  if (amount <= 0) return "Rp 0";
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} rb`;
  }
  return `Rp ${amount}`;
}

function formatShortDate(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  const date = new Date(`${dateKey}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export function DailyRevenueChart({ data }: { data: DailyReportPoint[] }) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return null;
  }

  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);
  const activePoint =
    selectedIndex !== null && data[selectedIndex]
      ? data[selectedIndex]
      : data[data.length - 1];

  const chartHeight = 200;
  const minBarSlotWidth = 52;
  const svgWidth = Math.max(560, data.length * minBarSlotWidth + 24);
  const barWidth = Math.min(34, Math.max(16, Math.floor((svgWidth - 24) / data.length) - 14));

  const ticks = [1, 0.66, 0.33, 0];

  return (
    <section className="rounded-2xl border border-[#EEE7F4] bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
              <TrendingUp className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Grafik Pendapatan Harian
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Berdasarkan tanggal transaksi berhasil (WIB / Asia/Jakarta)
          </p>
        </div>

        {/* Sorotan tanggal aktif */}
        <div className="rounded-xl border border-[#EEE7F4] bg-[#F8F5FC] px-3.5 py-2 text-xs">
          <p className="font-semibold text-[#7C3AED]">
            {formatDateIndonesian(`${activePoint.date}T00:00:00+07:00`)}
          </p>
          <p className="mt-0.5 font-extrabold text-slate-900">
            {formatCurrencyRupiah(activePoint.revenue)}{" "}
            <span className="font-medium text-slate-500">
              · {activePoint.transactions} transaksi · {activePoint.tickets_sold} tiket
            </span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex gap-3">
        {/* Skala Sumbu Y */}
        <div
          className="hidden shrink-0 flex-col justify-between pb-8 text-right text-[11px] font-medium text-slate-400 sm:flex"
          style={{ height: `${chartHeight + 32}px` }}
        >
          {ticks.map((ratio) => (
            <span key={ratio}>{formatCompactRupiah(maxRevenue * ratio)}</span>
          ))}
        </div>

        {/* Area SVG responsif dengan scroll horizontal jika hari banyak */}
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <svg
            viewBox={`0 0 ${svgWidth} ${chartHeight + 36}`}
            className="w-full min-w-[520px]"
            style={{ height: `${chartHeight + 36}px` }}
            role="img"
            aria-label="Grafik batang pendapatan harian"
          >
            <defs>
              <linearGradient
                id="cuantixRevenueBar"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#E91E8C" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
              <linearGradient
                id="cuantixRevenueBarActive"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#5B21B6" />
              </linearGradient>
            </defs>

            {/* Garis grid horizontal */}
            {ticks.map((ratio) => {
              const y = Math.round((1 - ratio) * (chartHeight - 12)) + 8;
              return (
                <line
                  key={ratio}
                  x1={0}
                  x2={svgWidth}
                  y1={y}
                  y2={y}
                  stroke="#EEE7F4"
                  strokeDasharray={ratio === 0 ? undefined : "4 4"}
                  strokeWidth={1}
                />
              );
            })}

            {/* Batang per hari */}
            {data.map((point, index) => {
              const slotWidth = (svgWidth - 24) / data.length;
              const centerX = 12 + slotWidth * index + slotWidth / 2;
              const usableHeight = chartHeight - 16;
              const rawHeight = (point.revenue / maxRevenue) * usableHeight;
              const barHeight = point.revenue > 0 ? Math.max(6, rawHeight) : 2;
              const y = chartHeight - 4 - barHeight;
              const x = centerX - barWidth / 2;
              const isSelected =
                selectedIndex === index ||
                (selectedIndex === null && index === data.length - 1);

              return (
                <g
                  key={point.date}
                  className="cursor-pointer"
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => setSelectedIndex(index)}
                >
                  <rect
                    x={centerX - slotWidth / 2}
                    y={0}
                    width={slotWidth}
                    height={chartHeight + 30}
                    fill="transparent"
                  />
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={6}
                    fill={
                      isSelected
                        ? "url(#cuantixRevenueBarActive)"
                        : "url(#cuantixRevenueBar)"
                    }
                    opacity={isSelected ? 1 : 0.82}
                  />
                  <text
                    x={centerX}
                    y={chartHeight + 20}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={isSelected ? 700 : 500}
                    fill={isSelected ? "#7C3AED" : "#64748B"}
                  >
                    {formatShortDate(point.date)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
