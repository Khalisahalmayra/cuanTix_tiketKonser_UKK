"use client";

import React from "react";
import { AlertTriangle, Armchair, Check, Footprints, Plus, Trash2 } from "lucide-react";
import { SeatingZone, ZoneShape } from "@/types/seating";

export type ZoneTicketOption = {
  id: string;
  name: string;
  quota: number;
};

export type ZoneColorOption = {
  label: string;
  hex: string;
};

interface SeatingZoneEditorPanelProps {
  zones: SeatingZone[];
  selectedZoneId: string | null;
  setSelectedZoneId: (id: string | null) => void;
  tickets: ZoneTicketOption[];
  zoneColors: ZoneColorOption[];
  addZone: () => void;
  updateZone: (id: string, patch: Partial<SeatingZone>) => void;
  setZoneToDelete: (z: SeatingZone | null) => void;
}

const SHAPE_OPTIONS: Array<{ value: ZoneShape; label: string }> = [
  { value: "rect", label: "Persegi / Blok" },
  { value: "balcony", label: "Balkon (Melengkung Halus)" },
  { value: "fan_tier", label: "Kipas Melebar (Fan)" },
  { value: "amphitheater_arc", label: "Busur Amfiteater (Setengah Lingkaran)" },
  { value: "curved_bottom", label: "Tribun Lengkung Bawah" },
  { value: "curved_top", label: "Tribun Lengkung Atas" },
  { value: "curved_left", label: "Tribun Lengkung Kiri" },
  { value: "curved_right", label: "Tribun Lengkung Kanan" },
];

export default function SeatingZoneEditorPanel({
  zones,
  selectedZoneId,
  setSelectedZoneId,
  tickets,
  zoneColors,
  addZone,
  updateZone,
  setZoneToDelete,
}: SeatingZoneEditorPanelProps) {
  return (
    <div className="space-y-4 lg:col-span-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-700">
          Daftar Zona Penonton ({zones.length})
        </span>
        <button
          type="button"
          onClick={addZone}
          className="flex items-center gap-1 rounded-xl bg-purple-50 px-3 py-1.5 text-xs font-bold text-[#7C3AED] hover:bg-purple-100 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Zona
        </button>
      </div>

      <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
        {zones.map((zone) => {
          const isSelected = selectedZoneId === zone.id;
          const linkedTicket = tickets.find((t) => t.name === zone.ticketName);
          const isCapacityMatch =
            linkedTicket && Number(linkedTicket.quota) === Number(zone.capacity);
          const isSeated = zone.type === "seated";

          return (
            <div
              key={zone.id}
              onClick={() => setSelectedZoneId(zone.id)}
              className={`cursor-pointer rounded-xl border p-3.5 transition ${
                isSelected
                  ? "border-[#7C3AED] bg-purple-50/30 shadow-sm ring-1 ring-[#7C3AED]/30"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: zone.color }}
                  />
                  <span className="truncate text-xs font-bold text-gray-900">
                    {zone.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      isSeated
                        ? "bg-blue-50 text-blue-700"
                        : "bg-pink-50 text-pink-700"
                    }`}
                  >
                    {isSeated ? "Seated" : "Standing"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoneToDelete(zone);
                  }}
                  className="shrink-0 text-gray-400 hover:text-red-600 cursor-pointer"
                  title="Hapus Zona"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {isSelected ? (
                <div
                  className="mt-3 space-y-3 border-t border-purple-100 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Nama Zona */}
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold text-gray-600">
                      Nama Zona
                    </label>
                    <input
                      type="text"
                      value={zone.name}
                      onChange={(e) => updateZone(zone.id, { name: e.target.value })}
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  {/* Tipe Area: Standing vs Seated */}
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-gray-600">
                      Tipe Penonton Zona
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateZone(zone.id, {
                            type: "standing",
                            isNumbered: false,
                          })
                        }
                        className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          !isSeated
                            ? "border-[#E91E8C] bg-pink-50 text-[#E91E8C]"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <Footprints className="h-3.5 w-3.5" />
                        Standing (Berdiri)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const rows = zone.rows || 5;
                          const cols = zone.cols || 10;
                          updateZone(zone.id, {
                            type: "seated",
                            rows,
                            cols,
                            rowPrefix: zone.rowPrefix || "A",
                            isNumbered: zone.isNumbered !== false,
                            capacity: zone.capacity || rows * cols,
                          });
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          isSeated
                            ? "border-[#7C3AED] bg-purple-50 text-[#7C3AED]"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <Armchair className="h-3.5 w-3.5" />
                        Seated (Kursi)
                      </button>
                    </div>
                  </div>

                  {/* Konfigurasi Baris & Kolom Kursi untuk Zona Seated */}
                  {isSeated && (
                    <div className="rounded-xl border border-purple-100 bg-white p-2.5 space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-gray-600">
                            Jml Baris
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={zone.rows || 4}
                            onChange={(e) => {
                              const rows = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                              const cols = zone.cols || 10;
                              updateZone(zone.id, {
                                rows,
                                capacity: rows * cols,
                              });
                            }}
                            className="w-full rounded-lg border border-gray-300 px-2 py-1 text-xs font-bold text-gray-800 outline-none focus:border-[#7C3AED]"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-gray-600">
                            Kursi / Baris
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={40}
                            value={zone.cols || 10}
                            onChange={(e) => {
                              const cols = Math.max(1, Math.min(40, Number(e.target.value) || 1));
                              const rows = zone.rows || 4;
                              updateZone(zone.id, {
                                cols,
                                capacity: rows * cols,
                              });
                            }}
                            className="w-full rounded-lg border border-gray-300 px-2 py-1 text-xs font-bold text-gray-800 outline-none focus:border-[#7C3AED]"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-gray-600">
                            Kode Baris
                          </label>
                          <input
                            type="text"
                            maxLength={4}
                            value={zone.rowPrefix || "A"}
                            onChange={(e) =>
                              updateZone(zone.id, {
                                rowPrefix: e.target.value.toUpperCase(),
                              })
                            }
                            placeholder="A / W / B"
                            className="w-full rounded-lg border border-gray-300 px-2 py-1 text-xs font-bold uppercase text-gray-800 outline-none focus:border-[#7C3AED]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
                        <label className="flex cursor-pointer items-center gap-1 font-semibold text-gray-700">
                          <input
                            type="checkbox"
                            checked={zone.isNumbered !== false}
                            onChange={(e) =>
                              updateZone(zone.id, { isNumbered: e.target.checked })
                            }
                            className="accent-[#7C3AED]"
                          />
                          <span>Kursi Bernomor (Pembeli pilih kursi)</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-1 font-semibold text-gray-700">
                          <input
                            type="checkbox"
                            checked={Boolean(zone.isBalcony)}
                            onChange={(e) =>
                              updateZone(zone.id, {
                                isBalcony: e.target.checked,
                              })
                            }
                            className="accent-[#7C3AED]"
                          />
                          <span>Balkon</span>
                        </label>
                      </div>
                      <p className="text-[10px] text-gray-500">
                        Mengubah baris/kolom otomatis memperbarui jumlah kursi zona ini. Anda tetap dapat menyesuaikan kapasitas di bawah.
                      </p>
                    </div>
                  )}

                  {/* Kategori Tiket & Kapasitas */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-0.5 block text-[10px] font-bold text-gray-600">
                        Terhubung ke Tiket
                      </label>
                      <select
                        value={zone.ticketName}
                        onChange={(e) =>
                          updateZone(zone.id, { ticketName: e.target.value })
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-gray-800 outline-none focus:border-[#7C3AED]"
                      >
                        <option value="">-- Pilih Tiket --</option>
                        {tickets.map((t) => (
                          <option key={t.id} value={t.name}>
                            {t.name} (Kuota: {t.quota})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-0.5 block text-[10px] font-bold text-gray-600">
                        Kapasitas Zona (Acara Ini)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={zone.capacity}
                        onChange={(e) =>
                          updateZone(zone.id, {
                            capacity: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>

                  {/* Warning kesesuaian kuota tiket */}
                  {linkedTicket && (
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      {isCapacityMatch ? (
                        <span className="flex items-center gap-1 font-bold text-emerald-600">
                          <Check className="h-3 w-3" />
                          Kapasitas sesuai kuota tiket ({linkedTicket.quota})
                        </span>
                      ) : (
                        <>
                          <span className="flex items-center gap-1 font-bold text-amber-600">
                            <AlertTriangle className="h-3 w-3" />
                            Zona ({zone.capacity}) vs Tiket ({linkedTicket.quota})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateZone(zone.id, { capacity: linkedTicket.quota })
                            }
                            className="font-bold text-[#7C3AED] underline cursor-pointer"
                          >
                            Samakan
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Posisi, Ukuran & Bentuk Area */}
                  <div className="rounded-xl border border-gray-200 bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-gray-600">
                        Posisi & Ukuran Area (Kanvas 800×500)
                      </span>
                      <select
                        value={zone.shape || "rect"}
                        onChange={(e) =>
                          updateZone(zone.id, {
                            shape: e.target.value as ZoneShape,
                          })
                        }
                        className="rounded border border-gray-200 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 outline-none"
                      >
                        {SHAPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      <div>
                        <label className="block text-[9px] font-bold text-gray-500">X</label>
                        <input
                          type="number"
                          min={20}
                          max={740}
                          value={Math.round(zone.x)}
                          onChange={(e) =>
                            updateZone(zone.id, {
                              x: Math.max(10, Math.min(760, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full rounded border border-gray-300 px-1.5 py-1 text-[11px] font-semibold text-gray-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-500">Y</label>
                        <input
                          type="number"
                          min={20}
                          max={460}
                          value={Math.round(zone.y)}
                          onChange={(e) =>
                            updateZone(zone.id, {
                              y: Math.max(10, Math.min(470, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full rounded border border-gray-300 px-1.5 py-1 text-[11px] font-semibold text-gray-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-500">Lebar</label>
                        <input
                          type="number"
                          min={60}
                          max={740}
                          value={Math.round(zone.width)}
                          onChange={(e) =>
                            updateZone(zone.id, {
                              width: Math.max(60, Math.min(740, Number(e.target.value) || 60)),
                            })
                          }
                          className="w-full rounded border border-gray-300 px-1.5 py-1 text-[11px] font-semibold text-gray-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-500">Tinggi</label>
                        <input
                          type="number"
                          min={45}
                          max={420}
                          value={Math.round(zone.height)}
                          onChange={(e) =>
                            updateZone(zone.id, {
                              height: Math.max(45, Math.min(420, Number(e.target.value) || 45)),
                            })
                          }
                          className="w-full rounded border border-gray-300 px-1.5 py-1 text-[11px] font-semibold text-gray-800"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Warna Zona */}
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-gray-600">
                        Warna Zona
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {zoneColors.map((zc) => (
                          <button
                            key={zc.hex}
                            type="button"
                            onClick={() => updateZone(zone.id, { color: zc.hex })}
                            style={{ backgroundColor: zc.hex }}
                            title={zc.label}
                            className={`h-4 w-4 rounded-full border cursor-pointer ${
                              zone.color === zc.hex
                                ? "border-black scale-125"
                                : "border-white"
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={zone.color || "#7C3AED"}
                          onChange={(e) => updateZone(zone.id, { color: e.target.value })}
                          title="Pilih warna kustom"
                          className="h-5 w-6 cursor-pointer rounded border border-gray-300 bg-white p-0"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-1 flex items-center justify-between text-[11px] text-gray-500">
                  <span>
                    Tiket: <strong>{zone.ticketName || "Belum dipilih"}</strong>
                  </span>
                  <span>
                    {isSeated && zone.rows && zone.cols
                      ? `${zone.rows}×${zone.cols} (${zone.capacity} kursi)`
                      : `Kapasitas: ${zone.capacity}`}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
