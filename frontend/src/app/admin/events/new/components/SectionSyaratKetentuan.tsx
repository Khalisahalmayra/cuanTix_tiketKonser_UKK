
"use client";

import React from "react";
import { ClipboardList } from "lucide-react";

interface SectionSyaratKetentuanProps {
  requirements: string[];
  setRequirements: (value: string[]) => void;
  conditions: string[];
  setConditions: (value: string[]) => void;
}

export function SectionSyaratKetentuan({
  requirements,
  setRequirements,
  conditions,
  setConditions,
}: SectionSyaratKetentuanProps) {
  const updateItem = (
    items: string[],
    setItems: (value: string[]) => void,
    index: number,
    value: string
  ) => {
    setItems(items.map((item, i) => (i === index ? value : item)));
  };

  const addItem = (
    items: string[],
    setItems: (value: string[]) => void
  ) => {
    if (items.length < 15) setItems([...items, ""]);
  };

  const removeItem = (
    items: string[],
    setItems: (value: string[]) => void,
    index: number
  ) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const renderList = (
    title: string,
    description: string,
    placeholder: string,
    items: string[],
    setItems: (value: string[]) => void
  ) => (
    <div>
      <div className="mb-3">
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        <p className="mt-1 text-xs text-gray-500">{description}</p>
      </div>

      <div className="space-y-3">
        {items.map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-xs font-bold text-[#7C3AED]">
              {index + 1}
            </span>
            <input
              type="text"
              maxLength={500}
              value={item}
              onChange={(e) =>
                updateItem(items, setItems, index, e.target.value)
              }
              placeholder={placeholder}
              className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20"
            />
            <button
              type="button"
              onClick={() => removeItem(items, setItems, index)}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-red-500 transition hover:bg-red-50"
            >
              Hapus
            </button>
          </div>
        ))}

        {items.length < 15 && (
          <button
            type="button"
            onClick={() => addItem(items, setItems)}
            className="rounded-lg border border-dashed border-[#7C3AED]/40 px-4 py-2 text-xs font-bold text-[#7C3AED] transition hover:bg-purple-50"
          >
            + Tambah {title}
          </button>
        )}

        {items.length === 0 && (
          <p className="text-xs text-gray-400">
            Belum ada {title.toLowerCase()} yang ditambahkan.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <section
      id="syarat-ketentuan"
      className="scroll-mt-24 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="mb-6 flex items-center gap-3 border-b border-gray-100 pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
          <ClipboardList className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Syarat & Ketentuan Event
          </h2>
          <p className="text-xs text-gray-500">
            Atur persyaratan penonton dan aturan yang berlaku selama acara.
          </p>
        </div>
      </div>

      <div className="space-y-8">
        {renderList(
          "Syarat",
          "Persyaratan yang harus dipenuhi penonton untuk mengikuti event.",
          "Contoh: Penonton wajib menunjukkan tiket resmi.",
          requirements,
          setRequirements
        )}

        <div className="border-t border-gray-100" />

        {renderList(
          "Ketentuan",
          "Aturan dan kebijakan yang berlaku untuk tiket maupun acara.",
          "Contoh: Satu tiket hanya berlaku untuk satu orang.",
          conditions,
          setConditions
        )}
      </div>
    </section>
  );
}
