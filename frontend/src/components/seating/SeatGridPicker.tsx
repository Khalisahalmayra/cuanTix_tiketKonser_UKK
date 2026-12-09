"use client";

import React from "react";
import { Armchair, Check, X } from "lucide-react";
import {
  BookedSeatRecord,
  SelectedSeatItem,
  SeatingZone,
} from "@/types/seating";
import { getZoneSeatMatrix, isSeatBooked } from "@/utils/seating";

interface SeatGridPickerProps {
  zone: SeatingZone;
  bookedSeats?: BookedSeatRecord[];
  selectedSeats?: SelectedSeatItem[];
  maxSelectable?: number;
  readOnly?: boolean;
  onToggleSeat?: (seat: SelectedSeatItem) => void;
  onClose?: () => void;
}

export default function SeatGridPicker({
  zone,
  bookedSeats = [],
  selectedSeats = [],
  maxSelectable = 4,
  readOnly = false,
  onToggleSeat,
  onClose,
}: SeatGridPickerProps) {
  if (zone.type !== "seated") {
    return (
      <div className="rounded-2xl border border-purple-100 bg-purple-50/50 p-4 text-xs text-purple-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-bold text-gray-900">{zone.name} — Area Standing</p>
            <p className="mt-0.5 text-gray-600">
              Zona ini merupakan area berdiri bebas tanpa nomor kursi. Kapasitas zona:{" "}
              <strong>{zone.capacity} orang</strong>.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-gray-400 hover:bg-white hover:text-gray-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const matrix = getZoneSeatMatrix(zone);
  const zoneColor = zone.color || "#7C3AED";
  const selectedInZone = selectedSeats.filter((s) => s.zoneId === zone.id);

  return (
    <div className="rounded-2xl border border-purple-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Header Zona */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
            style={{ backgroundColor: zoneColor }}
          >
            <Armchair className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-extrabold text-gray-900">{zone.name}</h4>
              {zone.isBalcony && (
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                  Balkon
                </span>
              )}
              {zone.isTribune && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                  Tribun
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500">
              {zone.ticketName ? `Kategori ${zone.ticketName} · ` : ""}
              {matrix.length} Baris × {matrix[0]?.seats.length || 0} Kolom (
              {zone.isNumbered !== false ? "Kursi Bernomor" : "Free Seating"})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!readOnly && (
            <span className="rounded-full bg-purple-50 px-3 py-1 text-[11px] font-bold text-purple-800">
              Dipilih: {selectedSeats.length}/{maxSelectable}
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-gray-200 p-1 text-gray-500 hover:bg-gray-100 cursor-pointer"
              title="Tutup Tampilan Kursi"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Indikator Arah Panggung */}
      <div className="my-3 flex justify-center">
        <div className="w-full max-w-xs rounded-full bg-slate-900 py-1 text-center text-[10px] font-extrabold tracking-widest text-purple-200 shadow-xs">
          ▲ ARAH PANGGUNG / STAGE ▲
        </div>
      </div>

      {/* Grid Kursi */}
      <div className="overflow-x-auto pb-2">
        <div className="mx-auto flex w-max flex-col gap-1.5 px-1">
          {matrix.map((row) => (
            <div key={row.rowLabel} className="flex items-center gap-1.5">
              <span className="w-6 shrink-0 text-center text-[10px] font-extrabold text-gray-400">
                {row.rowLabel}
              </span>
              <div className="flex items-center gap-1">
                {row.seats.map((seat) => {
                  const booked = isSeatBooked(bookedSeats, zone.name, seat.seatCode);
                  const isSelected = selectedInZone.some(
                    (s) => s.seat.toUpperCase() === seat.seatCode.toUpperCase()
                  );
                  const reachedMax = !isSelected && selectedSeats.length >= maxSelectable;
                  const disabled = booked || readOnly || (reachedMax && !isSelected);

                  return (
                    <button
                      key={seat.seatCode}
                      type="button"
                      disabled={booked || readOnly}
                      title={
                        booked
                          ? `Kursi ${seat.seatCode} (Sudah Dipesan)`
                          : isSelected
                          ? `Kursi ${seat.seatCode} (Dipilih)`
                          : `Kursi ${seat.seatCode} (Tersedia)`
                      }
                      onClick={() => {
                        if (readOnly || booked) return;
                        onToggleSeat?.({
                          zoneId: zone.id,
                          section: zone.name,
                          seat: seat.seatCode,
                        });
                      }}
                      className={`flex h-7 min-w-[30px] items-center justify-center rounded-md border px-1 text-[10px] font-bold transition ${
                        booked
                          ? "cursor-not-allowed border-gray-200 bg-gray-200 text-gray-400 line-through"
                          : isSelected
                          ? "border-transparent text-white shadow-xs cursor-pointer"
                          : readOnly
                          ? "cursor-default border-gray-200 bg-white text-gray-700"
                          : reachedMax
                          ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400"
                          : "cursor-pointer bg-white text-gray-800 hover:scale-105 hover:shadow-xs"
                      }`}
                      style={
                        isSelected
                          ? {
                              background:
                                "linear-gradient(135deg, #7C3AED 0%, #E91E8C 100%)",
                            }
                          : !booked && !disabled
                          ? { borderColor: `${zoneColor}88` }
                          : undefined
                      }
                    >
                      {isSelected ? (
                        <span className="flex items-center gap-0.5">
                          <Check className="h-2.5 w-2.5" />
                          {seat.seatCode}
                        </span>
                      ) : (
                        seat.seatCode
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="w-6 shrink-0 text-center text-[10px] font-extrabold text-gray-400">
                {row.rowLabel}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Legend Status Kursi */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-[11px] text-gray-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-3.5 w-3.5 rounded border bg-white"
              style={{ borderColor: zoneColor }}
            />
            Tersedia
          </span>
          {!readOnly && (
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block h-3.5 w-3.5 rounded"
                style={{
                  background: "linear-gradient(135deg, #7C3AED 0%, #E91E8C 100%)",
                }}
              />
              Dipilih
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-3.5 rounded border border-gray-200 bg-gray-200" />
            Sudah Dipesan
          </span>
        </div>

        {selectedInZone.length > 0 && (
          <p className="font-bold text-purple-800">
            Kursi dipilih: {selectedInZone.map((s) => s.seat).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}
