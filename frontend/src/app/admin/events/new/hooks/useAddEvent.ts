"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  KOTA_LIST,
  filterCities,
  groupByLetter,
} from "@/data/cities";
import {
  TicketItem,
  SeatingZone,
  SeatingPreset,
  VenueType,
  StagePosition,
  VenueMeta,
  VenuePresetDefinition,
} from "../types";
import {
  API_BASE,
  TICKET_PRESETS,
  ZONE_COLORS,
} from "../constants";
import {
  calculateDuration,
} from "../utils";
import {
  buildVenueSeatingLayout,
  buildZonesFromSpecs,
  getTemplateZonesForVenueType,
  getVenueById,
} from "@/data/venues";
import {
  generateVenueSvgString,
  transformZonesForStageChange,
} from "@/utils/seating";

export function useAddEvent() {
  const router = useRouter();

  // Navigation Steps
  const [activeStep, setActiveStep] = useState<number>(1);

  // Section A: Form Info
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState<number>(2); // Default Pop
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  // Section B: Jadwal & Lokasi
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [city, setCityRaw] = useState("Jakarta");
  const [venue, setVenue] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [locationInfo, setLocationInfo] = useState("");
  const [citySearch, setCitySearch] = useState("");
  const [isCityOpen, setIsCityOpen] = useState(false);
  const cityDropdownRef = useRef<HTMLDivElement>(null);
  const emptyTicketZoneIdsRef = useRef<Record<string, string[]>>({});

  // Section C: Pengaturan Tiket (Auto initialized with VIP and Regular)
  const [tickets, setTickets] = useState<TicketItem[]>([
    {
      id: "ticket-1",
      name: "VIP",
      price: 750000,
      quota: 250,
      description: "Akses barisan depan, soundcheck pass, exclusive merchandise & lanyard.",
      sale_start: "",
      sale_end: "",
      is_active: true,
      color: "#7C3AED",
      gate: ""
    },
    {
      id: "ticket-2",
      name: "Regular",
      price: 350000,
      quota: 750,
      description: "Akses area festival berdiri utama, free official event wristband.",
      sale_start: "",
      sale_end: "",
      is_active: true,
      color: "#059669",
      gate: ""
    },
  ]);
  const [ticketPresetMenuOpen, setTicketPresetMenuOpen] = useState(false);

  // Section D: Pengaturan Denah Venue
  const [venueId, setVenueId] = useState<string | undefined>(undefined);
  const [venueType, setVenueType] = useState<VenueType>("indoor_arena");
  const [stagePosition, setStagePosition] = useState<StagePosition>("top");
  const [stageLabel, setStageLabel] = useState<string>("PANGGUNG UTAMA / MAIN STAGE");
  const [hasCatwalk, setHasCatwalk] = useState<boolean>(false);
  const [venueMeta, setVenueMeta] = useState<VenueMeta | undefined>(undefined);
  const [layoutPreset, setLayoutPreset] = useState<SeatingPreset>("indoor_arena");
  const defaultInitZones = buildZonesFromSpecs(
    getTemplateZonesForVenueType("indoor_arena"),
    [{ name: "VIP" }, { name: "Regular" }]
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(
    defaultInitZones[0]?.id || null
  );
  const [zones, setZones] = useState<SeatingZone[]>(defaultInitZones);
  const [customLayoutImage, setCustomLayoutImage] = useState<string | null>(null);
  const [customImageFile, setCustomImageFile] = useState<File | null>(null);

  // Section E & State
  const [saving, setSaving] = useState(false);
  const [saveAction, setSaveAction] = useState<"draft" | "publish" | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [ticketToDelete, setTicketToDelete] = useState<TicketItem | null>(null);
  const [zoneToDelete, setZoneToDelete] = useState<SeatingZone | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Close city dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        cityDropdownRef.current &&
        !cityDropdownRef.current.contains(e.target as Node)
      ) {
        setIsCityOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtered cities list
  const filteredCities = useMemo(() => {
    return filterCities(KOTA_LIST, citySearch);
  }, [citySearch]);

  const groupedCities = useMemo(() => {
    return groupByLetter(filteredCities);
  }, [filteredCities]);

  // Duration live auto-calculation
  const durationInfo = useMemo(() => {
    return calculateDuration(startAt, endAt);
  }, [startAt, endAt]);

  // Total Quota & Estimated Gross Revenue
  const totalQuota = useMemo(() => {
    return tickets.reduce((sum, t) => sum + (Number(t.quota) || 0), 0);
  }, [tickets]);

  const totalRevenue = useMemo(() => {
    return tickets.reduce(
      (sum, t) => sum + (Number(t.price) || 0) * (Number(t.quota) || 0),
      0
    );
  }, [tickets]);

  // Seating Capacity Stats
  const totalZoneCapacity = useMemo(() => {
    return zones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0);
  }, [zones]);

  // Image Upload Handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
      setErrorMessage("Format gambar poster harus JPG, PNG, atau WEBP.");
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      setErrorMessage("Ukuran file poster maksimal 2 MB.");
      return;
    }
    setErrorMessage("");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const removePoster = () => {
    setFile(null);
    setPreview("");
  };

  // Custom Denah Image Upload Handler
  const handleCustomImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
      setErrorMessage("Format file denah harus JPG, PNG, atau WEBP.");
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      setErrorMessage("Ukuran denah maksimal 2 MB.");
      return;
    }
    setErrorMessage("");
    setCustomImageFile(f);
    setCustomLayoutImage(URL.createObjectURL(f));
  };

  // Ticket Operations
  const addEmptyTicket = () => {
    const newId = `ticket-${Date.now()}`;
    const newTicket: TicketItem = {
      id: newId,
      name: `Kategori ${tickets.length + 1}`,
      price: 300000,
      quota: 100,
      description: "Akses tempat duduk standar.",
      sale_start: "",
      sale_end: "",
      is_active: true,
      color: ZONE_COLORS[tickets.length % ZONE_COLORS.length].hex,
      gate: "",
    };
    setTickets((prev) => [...prev, newTicket]);
  };

  const addPresetTicket = (preset: (typeof TICKET_PRESETS)[0]) => {
    const newId = `ticket-${Date.now()}`;
    const newTicket: TicketItem = {
      id: newId,
      name: preset.name,
      price: preset.price,
      quota: preset.quota,
      description: preset.description,
      sale_start: "",
      sale_end: "",
      is_active: true,
      color: preset.color,
      gate: "",
    };
    setTickets((prev) => [...prev, newTicket]);
    setTicketPresetMenuOpen(false);
  };

  const updateTicket = (id: string, patch: Partial<TicketItem>) => {
    const currentTicket = tickets.find((t) => t.id === id);
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );

    if (
      currentTicket &&
      patch.name !== undefined &&
      patch.name !== currentTicket.name
    ) {
      const ticketKey = String(id);
      const oldName = currentTicket.name;
      const nextName = patch.name;

      if (oldName.trim() !== "") {
        const matchedZoneIds = zones
          .filter((z) => z.ticketName === oldName)
          .map((z) => z.id);
        if (nextName.trim() === "") {
          if (matchedZoneIds.length > 0) {
            emptyTicketZoneIdsRef.current[ticketKey] = matchedZoneIds;
          }
        } else {
          delete emptyTicketZoneIdsRef.current[ticketKey];
        }
        if (matchedZoneIds.length > 0) {
          setZones((prev) =>
            prev.map((z) =>
              z.ticketName === oldName ? { ...z, ticketName: nextName } : z
            )
          );
        }
      } else if (nextName.trim() !== "") {
        const trackedIds = emptyTicketZoneIdsRef.current[ticketKey];
        if (trackedIds && trackedIds.length > 0) {
          setZones((prev) =>
            prev.map((z) =>
              trackedIds.includes(z.id) && z.ticketName === ""
                ? { ...z, ticketName: nextName }
                : z
            )
          );
          delete emptyTicketZoneIdsRef.current[ticketKey];
        }
      }
    }
  };

  const confirmDeleteTicket = () => {
    if (!ticketToDelete) return;
    delete emptyTicketZoneIdsRef.current[String(ticketToDelete.id)];
    setTickets((prev) => prev.filter((t) => t.id !== ticketToDelete.id));
    setZones((prev) =>
      prev.map((z) =>
        z.ticketName === ticketToDelete.name ? { ...z, ticketName: "" } : z
      )
    );
    setTicketToDelete(null);
  };

  const findTicketByKeywords = (
    availableTickets: TicketItem[],
    keywords: string[],
    fallbackIdx: number,
    defaultName: string
  ): string => {
    for (const kw of keywords) {
      const target = kw.toLowerCase();
      const found = availableTickets.find((t) =>
        t.name.trim().toLowerCase().includes(target)
      );
      if (found && found.name.trim()) {
        return found.name.trim();
      }
    }
    return availableTickets[fallbackIdx]?.name?.trim() || defaultName;
  };

  const setCity = (nextCity: string) => {
    setCityRaw(nextCity);
    const nextCityNorm = nextCity.trim().toLowerCase();
    const matchedVenue = getVenueById(venueId);
    const metaCityNorm = venueMeta?.city?.trim().toLowerCase();
    const mismatchVenue =
      Boolean(matchedVenue) &&
      matchedVenue!.city.trim().toLowerCase() !== nextCityNorm;
    const mismatchMeta =
      Boolean(metaCityNorm) && metaCityNorm !== nextCityNorm;

    if (mismatchVenue || mismatchMeta) {
      setVenueId(undefined);
      setVenueMeta(undefined);
      setHasCatwalk(false);
      if (matchedVenue && venue.trim() === matchedVenue.name) {
        setVenue("");
      }
      if (matchedVenue && venueAddress.trim() === matchedVenue.address) {
        setVenueAddress("");
      }
    }
  };

  // Venue & Seating Preset Handlers
  const handleSelectVerifiedVenue = (selected: VenuePresetDefinition) => {
    emptyTicketZoneIdsRef.current = {};
    const built = buildVenueSeatingLayout(selected, tickets);
    setVenueId(selected.id);
    setVenue(selected.name);
    setVenueAddress(selected.address);
    setVenueType(selected.venueType);
    setStagePosition(selected.defaultStagePosition);
    setHasCatwalk(Boolean(selected.hasCatwalk));
    setVenueMeta(built.venueMeta);
    setLayoutPreset(selected.venueType);
    const nextZones = built.zones || [];
    setZones(nextZones);
    setSelectedZoneId(nextZones[0]?.id || null);
  };

  const handleSelectCustomVenue = (targetType: VenueType) => {
    emptyTicketZoneIdsRef.current = {};
    setVenueId("custom");
    setVenueMeta(undefined);
    setHasCatwalk(false);
    const resolvedType = targetType === "custom" ? "convention_hall" : targetType;
    setVenueType(resolvedType);
    setLayoutPreset(resolvedType);
    const specs = getTemplateZonesForVenueType(resolvedType);
    const nextZones = buildZonesFromSpecs(specs, tickets);
    setZones(nextZones);
    setSelectedZoneId(nextZones[0]?.id || null);
  };

  const handleChangeVenueType = (targetType: VenueType) => {
    emptyTicketZoneIdsRef.current = {};
    setVenueId("custom");
    setVenueMeta(undefined);
    setHasCatwalk(false);
    setVenueType(targetType);
    setLayoutPreset(targetType);
    const specs = getTemplateZonesForVenueType(targetType);
    const nextZones = buildZonesFromSpecs(specs, tickets);
    setZones(nextZones);
    setSelectedZoneId(nextZones[0]?.id || null);
  };

  const handleChangeStagePosition = (nextPos: StagePosition) => {
    setZones((prev) => transformZonesForStageChange(prev, stagePosition, nextPos));
    setStagePosition(nextPos);
  };

  // Seating Preset Changes
  const applyPresetLayout = (
    preset: SeatingPreset,
    ticketsList: TicketItem[] = tickets
  ) => {
    emptyTicketZoneIdsRef.current = {};
    setVenueId("custom");
    setVenueMeta(undefined);
    setHasCatwalk(false);
    setLayoutPreset(preset);
    if (
      preset === "stadium" ||
      preset === "indoor_arena" ||
      preset === "convention_hall" ||
      preset === "auditorium" ||
      preset === "outdoor_festival"
    ) {
      setVenueType(preset);
      const specs = getTemplateZonesForVenueType(preset);
      const nextZones = buildZonesFromSpecs(specs, ticketsList);
      setZones(nextZones);
      setSelectedZoneId(nextZones[0]?.id || null);
      return;
    }
    if (preset === "standing_seated") {
      setZones([
        {
          id: "zone-1",
          name: "VIP Front Row",
          ticketName: findTicketByKeywords(ticketsList, ["vip"], 0, "VIP"),
          capacity: 250,
          color: "#7C3AED",
          x: 230,
          y: 110,
          width: 340,
          height: 90,
          type: "standing",
        },
        {
          id: "zone-2",
          name: "Festival A (Kiri)",
          ticketName: findTicketByKeywords(
            ticketsList,
            ["regular", "festival", "reguler", "general"],
            1,
            "Regular"
          ),
          capacity: 400,
          color: "#EC4899",
          x: 120,
          y: 220,
          width: 260,
          height: 120,
          type: "standing",
        },
        {
          id: "zone-3",
          name: "Festival B (Kanan)",
          ticketName: findTicketByKeywords(
            ticketsList,
            ["regular", "festival", "reguler", "general"],
            1,
            "Regular"
          ),
          capacity: 350,
          color: "#059669",
          x: 420,
          y: 220,
          width: 260,
          height: 120,
          type: "standing",
        },
        {
          id: "zone-4",
          name: "Tribune Belakang",
          ticketName: findTicketByKeywords(
            ticketsList,
            ["tribune", "tribun", "cat 2", "cat 3", "seated"],
            2,
            ""
          ),
          capacity: 300,
          color: "#2563EB",
          x: 120,
          y: 360,
          width: 560,
          height: 70,
          type: "seated",
        },
      ]);
    } else if (preset === "all_seated") {
      setZones([
        {
          id: "zone-1",
          name: "VIP Center Seated",
          ticketName: findTicketByKeywords(ticketsList, ["vip"], 0, "VIP"),
          capacity: 200,
          color: "#7C3AED",
          x: 240,
          y: 110,
          width: 320,
          height: 85,
          type: "seated",
        },
        {
          id: "zone-2",
          name: "CAT 1 (Tengah)",
          ticketName: findTicketByKeywords(
            ticketsList,
            ["cat 1", "cat-1", "regular", "festival"],
            1,
            "Regular"
          ),
          capacity: 400,
          color: "#2563EB",
          x: 160,
          y: 215,
          width: 480,
          height: 100,
          type: "seated",
        },
        {
          id: "zone-3",
          name: "CAT 2 (Belakang)",
          ticketName: findTicketByKeywords(
            ticketsList,
            ["cat 2", "cat-2", "tribune", "tribun"],
            2,
            ""
          ),
          capacity: 400,
          color: "#059669",
          x: 100,
          y: 335,
          width: 600,
          height: 100,
          type: "seated",
        },
      ]);
    } else if (preset === "festival_ground") {
      setZones([
        {
          id: "zone-1",
          name: "VIP Front Ground",
          ticketName: findTicketByKeywords(ticketsList, ["vip"], 0, "VIP"),
          capacity: 300,
          color: "#7C3AED",
          x: 180,
          y: 110,
          width: 440,
          height: 140,
          type: "standing",
        },
        {
          id: "zone-2",
          name: "General Festival Ground",
          ticketName: findTicketByKeywords(
            ticketsList,
            ["general", "festival", "regular", "reguler"],
            1,
            "Regular"
          ),
          capacity: 700,
          color: "#059669",
          x: 130,
          y: 270,
          width: 540,
          height: 170,
          type: "standing",
        },
      ]);
    }
  };

  // Zone CRUD
  const addZone = () => {
    const newId = `zone-${Date.now()}`;
    const newZone: SeatingZone = {
      id: newId,
      name: `Zona Baru ${zones.length + 1}`,
      ticketName: tickets[0]?.name || "",
      capacity: 100,
      color: ZONE_COLORS[zones.length % ZONE_COLORS.length].hex,
      x: 150 + ((zones.length * 30) % 200),
      y: 200 + ((zones.length * 25) % 150),
      width: 200,
      height: 90,
      type: "standing",
    };
    setZones((prev) => [...prev, newZone]);
    setSelectedZoneId(newId);
  };

  const updateZone = (id: string, patch: Partial<SeatingZone>) => {
    if (patch.ticketName !== undefined) {
      for (const key of Object.keys(emptyTicketZoneIdsRef.current)) {
        emptyTicketZoneIdsRef.current[key] = emptyTicketZoneIdsRef.current[
          key
        ].filter((zid) => zid !== id);
      }
    }
    setZones((prev) =>
      prev.map((z) => (z.id === id ? { ...z, ...patch } : z))
    );
  };

  const confirmDeleteZone = () => {
    if (!zoneToDelete) return;
    setZones((prev) => prev.filter((z) => z.id !== zoneToDelete.id));
    if (selectedZoneId === zoneToDelete.id) {
      setSelectedZoneId(null);
    }
    setZoneToDelete(null);
  };

  // Validation Check
  const validateForm = () => {
    const errors: string[] = [];
    if (!title.trim()) errors.push("Judul event wajib diisi.");
    if (!city.trim()) errors.push("Kota event wajib dipilih.");
    if (!venue.trim()) errors.push("Nama venue / lokasi wajib diisi.");
    if (!startAt) errors.push("Tanggal & waktu mulai wajib diisi.");
    if (endAt && durationInfo && !durationInfo.isValid) {
      errors.push("Waktu selesai harus setelah waktu mulai.");
    }
    const validTickets = tickets.filter(
      (t) => t.name.trim() && Number(t.price) >= 0 && Number(t.quota) > 0
    );
    if (validTickets.length === 0) {
      errors.push("Isi minimal 1 jenis tiket yang valid (nama, harga, kuota > 0).");
    }
    return errors;
  };

  // Submit Handler
  const handleTriggerSave = (action: "draft" | "publish") => {
    const errs = validateForm();
    if (errs.length > 0) {
      setErrorMessage(errs[0]);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setErrorMessage("");
    setSaveAction(action);
    setShowConfirmModal(true);
  };

  const handleFinalSubmit = async () => {
    setShowConfirmModal(false);
    setSaving(true);
    setErrorMessage("");

    try {

      // 1. Upload Banner Image if exists
      let bannerUrl: string | undefined;
      if (file) {
        const fd = new FormData();
        fd.append("image", file);
        const upRes = await fetch(`${API_BASE}/api/admin/upload`, {
          method: "POST",
          credentials: "include",
          body: fd,
        });
        const upData = await upRes.json();
        if (!upRes.ok) {
          throw new Error(upData.message || "Gagal mengunggah gambar poster");
        }
        bannerUrl = upData.url;
      }

      // 2. Upload Custom Denah Image if exists
      let denahImageUrl: string | undefined;
      if (customImageFile) {
        const fd = new FormData();
        fd.append("image", customImageFile);
        const denahUp = await fetch(`${API_BASE}/api/admin/upload`, {
          method: "POST",
          credentials: "include",
          body: fd,
        });
        const denahData = await denahUp.json().catch(() => ({}));
        if (!denahUp.ok || !denahData?.url) {
          throw new Error(
            denahData?.message || "Gagal mengunggah gambar denah"
          );
        }
        denahImageUrl = denahData.url;
      }

      const safeDenahImageUrl =
        denahImageUrl && !denahImageUrl.startsWith("blob:")
          ? denahImageUrl
          : customLayoutImage && !customLayoutImage.startsWith("blob:")
          ? customLayoutImage
          : null;

      // 3. Prepare Seating Layout Data
      const svgString = generateVenueSvgString(zones, {
        venueId,
        stagePosition,
        stageLabel,
        venueType,
        hasCatwalk,
      });
      const seatingLayoutData = {
        preset: layoutPreset,
        venueId,
        venueName: venue.trim() || undefined,
        venueType,
        stagePosition,
        stageLabel,
        hasCatwalk,
        venueMeta,
        zones: zones.map((z) => ({
          id: z.id,
          name: z.name,
          ticketName: z.ticketName,
          capacity: Number(z.capacity) || 0,
          color: z.color,
          x: z.x,
          y: z.y,
          width: z.width,
          height: z.height,
          type: z.type,
          shape: z.shape,
          rows: z.rows,
          cols: z.cols,
          rowPrefix: z.rowPrefix,
          isNumbered: z.isNumbered,
          isBalcony: z.isBalcony,
          isTribune: z.isTribune,
          sectionLabel: z.sectionLabel,
        })),
        total_capacity: totalZoneCapacity,
        svg_string: svgString,
        image_url: safeDenahImageUrl,
      };

      // 4. Prepare Tickets Data
      const validTickets = tickets
        .filter((t) => t.name.trim() && Number(t.quota) > 0)
        .map((t) => ({
          name: t.name.trim(),
          price: Number(t.price) || 0,
          quota: Number(t.quota) || 0,
          description: t.description.trim(),
          is_active: t.is_active,
          sale_start: t.sale_start
            ? new Date(t.sale_start).toISOString()
            : null,
          sale_end: t.sale_end
            ? new Date(t.sale_end).toISOString()
            : null,
          gate: t.gate.trim() || null,
        }));

      // 5. Submit Event to Backend
      const payload = {
        title: title.trim(),
        category_id: Number(categoryId),
        description: description.trim(),
        syarat_ketentuan: {
        syarat: requirements.map((item) => item.trim()).filter(Boolean),
        ketentuan: conditions.map((item) => item.trim()).filter(Boolean),
        },
        banner_url: bannerUrl || "/image/snada-event.png",
        poster_url: bannerUrl || "/image/snada-event.png",
        city: city.trim(),
        venue: venue.trim(),
        venue_address: venueAddress.trim(),
        location_info: locationInfo.trim(),
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        status: saveAction === "draft" ? "draft" : "published",
        tickets: validTickets,
        seating_layout: seatingLayoutData,
      };

      const res = await fetch(`${API_BASE}/api/admin/events`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Gagal menyimpan event ke database.");
      }

      setSuccessToast(
        saveAction === "draft"
          ? "Event berhasil disimpan sebagai DRAFT!"
          : "Event berhasil DIPUBLIKASIKAN ke publik!"
      );

      setTimeout(() => {
        router.push("/admin/events");
      }, 1200);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Terjadi kesalahan saat menyimpan event.");
      }
    } finally {
      setSaving(false);
    }
  };

  return {
    activeStep,
    setActiveStep,

    // Section A
    title,
    setTitle,
    categoryId,
    setCategoryId,
    description,
    setDescription,
    file,
    preview,
    handleFileChange,
    removePoster,
    requirements,
    setRequirements,
    conditions,
    setConditions,

    // Section B
    startAt,
    setStartAt,
    endAt,
    setEndAt,
    city,
    setCity,
    venue,
    setVenue,
    venueAddress,
    setVenueAddress,
    locationInfo,
    setLocationInfo,
    citySearch,
    setCitySearch,
    isCityOpen,
    setIsCityOpen,
    cityDropdownRef,
    filteredCities,
    groupedCities,
    durationInfo,

    // Section C
    tickets,
    ticketPresetMenuOpen,
    setTicketPresetMenuOpen,
    addEmptyTicket,
    addPresetTicket,
    updateTicket,
    confirmDeleteTicket,
    ticketToDelete,
    setTicketToDelete,
    totalQuota,
    totalRevenue,

    // Section D
    venueId,
    venueType,
    stagePosition,
    setStagePosition,
    stageLabel,
    setStageLabel,
    hasCatwalk,
    setHasCatwalk,
    handleSelectVerifiedVenue,
    handleSelectCustomVenue,
    handleChangeVenueType,
    handleChangeStagePosition,
    layoutPreset,
    selectedZoneId,
    setSelectedZoneId,
    zones,
    customLayoutImage,
    applyPresetLayout,
    addZone,
    updateZone,
    confirmDeleteZone,
    zoneToDelete,
    setZoneToDelete,
    handleCustomImageChange,
    setCustomLayoutImage,
    setCustomImageFile,
    totalZoneCapacity,

    // Section E & Actions
    saving,
    saveAction,
    showConfirmModal,
    setShowConfirmModal,
    errorMessage,
    setErrorMessage,
    successToast,
    handleTriggerSave,
    handleFinalSubmit,
  };
}
