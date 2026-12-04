
"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  Category,
  TicketTypeInput,
  SubmissionSuccess,
  StepNumber,
  SummaryMetrics,
} from "../types";
import { API_BASE, FALLBACK_CATEGORIES } from "../constants";

const getDateInput = (value: string | null | undefined): string => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getTimeInput = (value: string | null | undefined): string => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "19:00";
  }

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
};

type ExistingSubmissionTicket = {
  id: number | string;
  name?: string | null;
  price?: number | string | null;
  quota?: number | string | null;
  sale_start?: string | null;
  sale_end?: string | null;
  description?: string | null;
};

export function useBuatEvent() {
  // MULTI STEP
  const [currentStep, setCurrentStep] = useState<StepNumber>(1);

  // AUTHENTICATION
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // EDIT MODE
  const [editSubmissionId, setEditSubmissionId] = useState<number | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);

  // CATEGORIES
  const [categories, setCategories] =
    useState<Category[]>(FALLBACK_CATEGORIES);

  // STEP 1: INFORMASI EVENT
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);

  const [posterUrl, setPosterUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");

  const [posterPreview, setPosterPreview] = useState("");
  const [bannerPreview, setBannerPreview] = useState("");

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);

  // STEP 2: JADWAL DAN LOKASI
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("19:00");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("23:00");

  const [city, setCity] = useState("Jakarta");
  const [venue, setVenue] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [locationInfo, setLocationInfo] = useState("");

  const [seatingPreset, setSeatingPreset] = useState("festival_standing");
  const [customSeatingNotes, setCustomSeatingNotes] = useState("");

  // STEP 3: JENIS TIKET
  const [ticketTypes, setTicketTypes] = useState<TicketTypeInput[]>([
    {
      id: "ticket-1",
      name: "Festival",
      price: 150000,
      quota: 100,
      sale_start: "",
      sale_end: "",
      description: "Akses area standing utama",
    },
  ]);

  // VALIDATION DAN SUBMISSION
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [submissionSuccess, setSubmissionSuccess] =
    useState<SubmissionSuccess | null>(null);

  // IMAGE REFS
  const posterInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // CHECK LOGIN
  useEffect(() => {
    let isMounted = true;

    async function checkSession() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          credentials: "include",
        });

        if (!res.ok) {
          if (isMounted) setIsAuthenticated(false);
          return;
        }

        const data = await res.json();

        if (isMounted) {
          setIsAuthenticated(Boolean(data.user));
        }
      } catch {
        if (isMounted) setIsAuthenticated(false);
      }
    }

    checkSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // LOAD CATEGORIES
  useEffect(() => {
    let isMounted = true;

    async function loadCategories() {
      try {
        const res = await fetch(`${API_BASE}/api/categories`);

        if (res.ok && isMounted) {
          const data = await res.json();

          if (Array.isArray(data) && data.length > 0) {
            setCategories(data);
          }
        }
      } catch {
        // Menggunakan fallback categories
      }
    }

    loadCategories();

    return () => {
      isMounted = false;
    };
  }, []);

  // LOAD DATA PENGAJUAN UNTUK MODE EDIT
  useEffect(() => {
    let isMounted = true;

    async function loadSubmissionForEdit() {
      const params = new URLSearchParams(window.location.search);
      const submissionId = params.get("edit");

      if (!submissionId) return;

      const parsedId = Number(submissionId);

      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        setSubmitError("ID pengajuan tidak valid.");
        return;
      }

      setIsEditMode(true);
      setIsLoadingEdit(true);
      setEditSubmissionId(parsedId);

      try {
        const response = await fetch(
          `${API_BASE}/api/event-submissions/my`,
          {
            method: "GET",
            credentials: "include",
          }
        );

        if (response.status === 401) {
          setShowAuthModal(true);
          throw new Error("Sesi login berakhir. Silakan login kembali.");
        }

        if (!response.ok) {
          throw new Error("Gagal mengambil data pengajuan.");
        }

        const data = await response.json();

        const submission = Array.isArray(data)
          ? data.find(
              (item: { id: number | string }) =>
                String(item.id) === String(submissionId)
            )
          : null;

        if (!submission) {
          throw new Error("Pengajuan event tidak ditemukan.");
        }

        if (submission.status !== "needs_revision") {
          throw new Error(
            "Pengajuan ini tidak sedang membutuhkan revisi."
          );
        }

        if (!isMounted) return;

        // STEP 1
        setTitle(submission.title || "");

        setCategoryId(
          submission.category_id
            ? Number(submission.category_id)
            : ""
        );

        setDescription(submission.description || "");

        setPosterUrl(submission.poster_url || "");
        setBannerUrl(submission.banner_url || "");

        setPosterPreview(submission.poster_url || "");
        setBannerPreview(submission.banner_url || "");

        // STEP 2
        setStartDate(getDateInput(submission.start_at));
        setStartTime(getTimeInput(submission.start_at));

        setEndDate(getDateInput(submission.end_at));

        setEndTime(
          submission.end_at
            ? getTimeInput(submission.end_at)
            : "23:00"
        );

        setCity(submission.city || "Jakarta");
        setVenue(submission.venue || "");
        setVenueAddress(submission.venue_address || "");
        setLocationInfo(submission.location_info || "");

        // SEATING LAYOUT
        const seating = submission.seating_layout || {};

        setSeatingPreset(seating.preset || "none");
        setCustomSeatingNotes(seating.notes || "");

        // STEP 3
        const existingTickets: ExistingSubmissionTicket[] =
          Array.isArray(submission.event_submission_ticket_types)
            ? submission.event_submission_ticket_types
            : [];

        if (existingTickets.length > 0) {
          setTicketTypes(
            existingTickets.map(
              (ticket: ExistingSubmissionTicket, index: number) => ({
                id: String(ticket.id || `ticket-${index + 1}`),
                name: ticket.name || "",
                price: Number(ticket.price ?? 0),
                quota: Number(ticket.quota ?? 0),

                // Sale start tidak ditampilkan pada komponen.
                sale_start: ticket.sale_start || "",

                // Sale end menggunakan input type date.
                sale_end: getDateInput(ticket.sale_end),

                description: ticket.description || "",
              })
            )
          );
        } else {
          setTicketTypes([
            {
              id: "ticket-1",
              name: "",
              price: "",
              quota: "",
              sale_start: "",
              sale_end: "",
              description: "",
            },
          ]);
        }

        // SYARAT DAN KETENTUAN
        const terms = submission.syarat_ketentuan || {};

        setRequirements(
          Array.isArray(terms.syarat) ? terms.syarat : []
        );

        setConditions(
          Array.isArray(terms.ketentuan) ? terms.ketentuan : []
        );

        setCurrentStep(1);
      } catch (error) {
        if (isMounted) {
          setSubmitError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data pengajuan."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingEdit(false);
        }
      }
    }

    loadSubmissionForEdit();

    return () => {
      isMounted = false;
    };
  }, []);

  // SUMMARY METRICS
  const summaryMetrics: SummaryMetrics = useMemo(() => {
    const totalQuota = ticketTypes.reduce(
      (acc, ticket) =>
        acc + (typeof ticket.quota === "number" ? ticket.quota : 0),
      0
    );

    const potentialRevenue = ticketTypes.reduce(
      (acc, ticket) =>
        acc +
        (typeof ticket.price === "number" &&
        typeof ticket.quota === "number"
          ? ticket.price * ticket.quota
          : 0),
      0
    );

    return { totalQuota, potentialRevenue };
  }, [ticketTypes]);

  // POSTER FILE
  const handlePosterFileChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        poster: "Format poster harus berupa JPG, PNG, atau WEBP",
      }));

      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        poster: "Ukuran file poster maksimal 5 MB",
      }));

      e.target.value = "";
      return;
    }

    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.poster;
      return copy;
    });

    setPosterFile(file);
    setPosterUrl("");
    setPosterPreview(URL.createObjectURL(file));
  };

  // BANNER FILE
  const handleBannerFileChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        banner: "Format banner harus berupa JPG, PNG, atau WEBP",
      }));

      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        banner: "Ukuran file banner maksimal 5 MB",
      }));

      e.target.value = "";
      return;
    }

    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.banner;
      return copy;
    });

    setBannerFile(file);
    setBannerUrl("");
    setBannerPreview(URL.createObjectURL(file));
  };

  // UPLOAD IMAGE
  const uploadEventImage = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch(
      `${API_BASE}/api/event-submissions/upload-image`,
      {
        method: "POST",
        credentials: "include",
        body: formData,
      }
    );

    const result = await response.json();

    if (!response.ok || !result.url) {
      throw new Error(result.message || "Gagal mengunggah gambar");
    }

    return result.url;
  };

  // VALIDATE STEP 1
  const validateStep1 = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = "Nama event wajib diisi.";
    }

    if (!categoryId) {
      newErrors.category_id = "Pilih salah satu kategori event.";
    }

    if (!description.trim()) {
      newErrors.description = "Deskripsi event wajib diisi.";
    } else if (description.trim().length < 20) {
      newErrors.description =
        "Deskripsi event minimal 20 karakter agar jelas bagi calon penonton.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // VALIDATE STEP 2
  const validateStep2 = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!startDate) {
      newErrors.start_date = "Tanggal mulai event wajib diisi.";
    }

    if (!startTime) {
      newErrors.start_time = "Waktu mulai event wajib diisi.";
    }

    if (!city.trim()) {
      newErrors.city = "Kota penyelenggaraan wajib dipilih.";
    }

    if (!venue.trim()) {
      newErrors.venue = "Nama venue / lokasi acara wajib diisi.";
    }

    if (startDate && endDate) {
      const startDateTime = new Date(
        `${startDate}T${startTime || "00:00"}`
      );

      const endDateTime = new Date(
        `${endDate}T${endTime || "23:59"}`
      );

      if (endDateTime.getTime() < startDateTime.getTime()) {
        newErrors.end_date =
          "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.";
      }
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // VALIDATE STEP 3
  const validateStep3 = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!ticketTypes || ticketTypes.length === 0) {
      newErrors.tickets = "Minimal satu jenis tiket harus tersedia.";
      setErrors(newErrors);
      return false;
    }

    ticketTypes.forEach((ticket, index) => {
      if (!ticket.name.trim()) {
        newErrors[`ticket_name_${index}`] =
          "Nama jenis tiket wajib diisi.";
      }

      if (ticket.price === "" || Number(ticket.price) < 0) {
        newErrors[`ticket_price_${index}`] =
          "Harga tiket tidak boleh kosong atau negatif.";
      } else if (!Number.isInteger(Number(ticket.price))) {
        newErrors[`ticket_price_${index}`] =
          "Harga harus berupa bilangan bulat.";
      }

      if (ticket.quota === "" || Number(ticket.quota) <= 0) {
        newErrors[`ticket_quota_${index}`] =
          "Kuota tiket harus lebih dari 0.";
      } else if (!Number.isInteger(Number(ticket.quota))) {
        newErrors[`ticket_quota_${index}`] =
          "Kuota tiket harus berupa bilangan bulat.";
      }
    });

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // NEXT STEP
  const handleNextStep = () => {
    setSubmitError(null);

    if (currentStep === 1) {
      if (validateStep1()) setCurrentStep(2);
    } else if (currentStep === 2) {
      if (validateStep2()) setCurrentStep(3);
    } else if (currentStep === 3) {
      if (validateStep3()) setCurrentStep(4);
    }
  };

  // PREVIOUS STEP
  const handlePrevStep = () => {
    setSubmitError(null);

    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as StepNumber);
    }
  };

  // CLICK STEPPER
  const handleStepClick = (targetStep: StepNumber) => {
    if (targetStep < currentStep) {
      setCurrentStep(targetStep);
    } else if (targetStep === currentStep + 1) {
      handleNextStep();
    }
  };

  // ADD TICKET
  const handleAddTicket = () => {
    setTicketTypes((prev) => [
      ...prev,
      {
        id: `ticket-${Date.now()}`,
        name: "",
        price: 100000,
        quota: 100,
        sale_start: "",
        sale_end: "",
        description: "",
      },
    ]);
  };

  // REMOVE TICKET
  const handleRemoveTicket = (indexToRemove: number) => {
    if (ticketTypes.length <= 1) return;

    setTicketTypes((prev) =>
      prev.filter((_, index) => index !== indexToRemove)
    );
  };

  // CHANGE TICKET
  const handleTicketChange = (
    index: number,
    field: keyof TicketTypeInput,
    value: string | number
  ) => {
    setTicketTypes((prev) => {
      const updated = [...prev];

      updated[index] = {
        ...updated[index],
        [field]: value,
      };

      return updated;
    });

    setErrors((prev) => {
      const copy = { ...prev };
      delete copy[`ticket_${field}_${index}`];
      return copy;
    });
  };

  // APPLY TICKET PRESET
  const applyTicketPreset = (
    presetName: string,
    defaultPrice: number,
    defaultQuota: number
  ) => {
    setTicketTypes((prev) => [
      ...prev,
      {
        id: `ticket-preset-${Date.now()}`,
        name: presetName,
        price: defaultPrice,
        quota: defaultQuota,
        sale_start: "",
        sale_end: "",
        description: `Kategori tiket ${presetName}`,
      },
    ]);
  };

  // SUBMIT / EDIT / RESUBMIT
  const handleSubmitProposal = async () => {
    setSubmitError(null);

    if (isLoadingEdit) {
      setSubmitError("Data pengajuan masih dimuat. Tunggu sebentar.");
      return;
    }

    if (isEditMode && !editSubmissionId) {
      setSubmitError("ID pengajuan tidak ditemukan.");
      return;
    }

    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }

    if (!validateStep2()) {
      setCurrentStep(2);
      return;
    }

    if (!validateStep3()) {
      setCurrentStep(3);
      return;
    }

    const startIso = new Date(
      `${startDate}T${startTime}:00`
    ).toISOString();

    const endIso = endDate
      ? new Date(
          `${endDate}T${endTime || "23:59"}:00`
        ).toISOString()
      : null;

    const seatingPayload =
      seatingPreset !== "none" || customSeatingNotes.trim()
        ? {
            preset: seatingPreset,
            notes: customSeatingNotes.trim() || null,
          }
        : null;

    setIsSubmitting(true);

    try {
      const uploadedPosterUrl = posterFile
        ? await uploadEventImage(posterFile)
        : posterUrl.trim();

      const uploadedBannerUrl = bannerFile
        ? await uploadEventImage(bannerFile)
        : bannerUrl.trim();

      const payload = {
        title: title.trim(),
        description: description.trim() || null,

        syarat_ketentuan: {
          syarat: requirements.map((item) => item.trim()).filter(Boolean),
          ketentuan: conditions.map((item) => item.trim()).filter(Boolean),
        },

        poster_url: uploadedPosterUrl || null,
        banner_url: uploadedBannerUrl || null,

        category_id: categoryId ? Number(categoryId) : null,
        city: city.trim(),
        venue: venue.trim(),
        venue_address: venueAddress.trim() || null,
        location_info: locationInfo.trim() || null,

        start_at: startIso,
        end_at: endIso,
        seating_layout: seatingPayload,

        ticket_types: ticketTypes.map((ticket) => ({
          name: ticket.name.trim(),
          price: Number(ticket.price),
          quota: Number(ticket.quota),

          sale_start: ticket.sale_start
            ? new Date(ticket.sale_start).toISOString()
            : null,

          sale_end: ticket.sale_end
            ? new Date(ticket.sale_end).toISOString()
            : null,

          description: ticket.description.trim() || null,
        })),
      };

      // MODE EDIT
      if (isEditMode && editSubmissionId) {
        const editResponse = await fetch(
          `${API_BASE}/api/event-submissions/${editSubmissionId}/edit`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(payload),
          }
        );

        const editResult = await editResponse.json();

        if (!editResponse.ok) {
          if (editResponse.status === 401) {
            setShowAuthModal(true);
          }

          throw new Error(
            editResult.message || "Gagal menyimpan perubahan pengajuan."
          );
        }

        // Kirim ulang hanya jika perubahan berhasil disimpan.
        const resubmitResponse = await fetch(
          `${API_BASE}/api/event-submissions/${editSubmissionId}/resubmit`,
          {
            method: "PATCH",
            credentials: "include",
          }
        );

        const resubmitResult = await resubmitResponse.json();

        if (!resubmitResponse.ok) {
          if (resubmitResponse.status === 401) {
            setShowAuthModal(true);
          }

          throw new Error(
            resubmitResult.message ||
              "Perubahan tersimpan, tetapi pengajuan gagal dikirim ulang."
          );
        }

        setSubmissionSuccess({
          id: editSubmissionId,
          title: title.trim(),
          status: resubmitResult.data?.status || "pending_review",
        });

        return;
      }

      // MODE PENGAJUAN BARU
      const response = await fetch(
        `${API_BASE}/api/event-submissions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (response.status === 201) {
        setSubmissionSuccess({
          id: result.data?.id || 1,
          title: title.trim(),
          status: result.data?.status || "pending_review",
        });
      } else if (response.status === 401) {
        setShowAuthModal(true);
        throw new Error(
          "Sesi login Anda telah berakhir. Silakan login kembali."
        );
      } else if (response.status === 403) {
        throw new Error(
          result.message ||
            "Hanya customer terdaftar yang dapat mengajukan event."
        );
      } else if (response.status === 400) {
        throw new Error(
          result.message || "Data pengajuan belum lengkap atau tidak valid."
        );
      } else {
        throw new Error(
          result.message || "Terjadi kendala pada server."
        );
      }
    } catch (error) {
      console.error("Submit event error:", error);

      setSubmitError(
        error instanceof Error
          ? error.message
          : "Gagal mengirim pengajuan event."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // RESET FORM
  const handleResetForm = () => {
    setTitle("");
    setCategoryId("");
    setDescription("");

    setPosterUrl("");
    setBannerUrl("");

    setPosterPreview("");
    setBannerPreview("");

    setPosterFile(null);
    setBannerFile(null);

    if (posterInputRef.current) {
      posterInputRef.current.value = "";
    }

    if (bannerInputRef.current) {
      bannerInputRef.current.value = "";
    }

    setStartDate("");
    setStartTime("19:00");
    setEndDate("");
    setEndTime("23:00");

    setCity("Jakarta");
    setVenue("");
    setVenueAddress("");
    setLocationInfo("");

    setSeatingPreset("festival_standing");
    setCustomSeatingNotes("");

    setTicketTypes([
      {
        id: "ticket-1",
        name: "Festival",
        price: 150000,
        quota: 100,
        sale_start: "",
        sale_end: "",
        description: "Akses area standing utama",
      },
    ]);

    setSubmissionSuccess(null);
    setCurrentStep(1);
    setErrors({});
    setRequirements([]);
    setConditions([]);
    setSubmitError(null);

    setEditSubmissionId(null);
    setIsEditMode(false);
  };

  const selectedCategoryObj = categories.find(
    (category) => category.id === categoryId
  );

  return {
    // STEPPER
    currentStep,
    setCurrentStep,
    handleNextStep,
    handlePrevStep,
    handleStepClick,

    // AUTH
    token: isAuthenticated,
    showAuthModal,
    setShowAuthModal,

    // EDIT MODE
    isEditMode,
    isLoadingEdit,

    // STEP 1
    title,
    setTitle,
    categoryId,
    setCategoryId,
    categories,
    selectedCategoryObj,
    description,
    setDescription,
    posterUrl,
    setPosterUrl,
    bannerUrl,
    setBannerUrl,
    posterPreview,
    setPosterPreview,
    bannerPreview,
    setBannerPreview,
    posterInputRef,
    bannerInputRef,
    handlePosterFileChange,
    handleBannerFileChange,
    requirements,
    setRequirements,
    conditions,
    setConditions,

    // STEP 2
    startDate,
    setStartDate,
    startTime,
    setStartTime,
    endDate,
    setEndDate,
    endTime,
    setEndTime,
    city,
    setCity,
    venue,
    setVenue,
    venueAddress,
    setVenueAddress,
    locationInfo,
    setLocationInfo,
    seatingPreset,
    setSeatingPreset,
    customSeatingNotes,
    setCustomSeatingNotes,

    // STEP 3
    ticketTypes,
    setTicketTypes,
    handleAddTicket,
    handleRemoveTicket,
    handleTicketChange,
    applyTicketPreset,
    summaryMetrics,

    // SUBMISSION
    errors,
    isSubmitting,
    submitError,
    setSubmitError,
    submissionSuccess,
    handleSubmitProposal,
    handleResetForm,
  };
}
