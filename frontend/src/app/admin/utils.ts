export function formatDateIndonesian(dateString: string | null | undefined): string {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return "-";
  }
}

export function formatDateTimeIndonesian(dateString: string | null | undefined): string {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "-";
  }
}

export function formatCurrencyRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export const SUBMISSION_STATUS_CONFIG: Record<
  string,
  { label: string; badgeClass: string; dotClass: string }
> = {
  pending_review: {
    label: "Menunggu Review",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
    dotClass: "bg-amber-500",
  },
  needs_revision: {
    label: "Perlu Revisi",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200/80",
    dotClass: "bg-orange-500",
  },
  approved: {
    label: "Disetujui",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dotClass: "bg-emerald-500",
  },
  rejected: {
    label: "Ditolak",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
    dotClass: "bg-rose-500",
  },
  draft: {
    label: "Draft",
    badgeClass: "bg-slate-50 text-slate-600 border-slate-200/80",
    dotClass: "bg-slate-400",
  },
};

export const EVENT_STATUS_CONFIG: Record<
  string,
  { label: string; badgeClass: string; dotClass: string }
> = {
  published: {
    label: "Aktif",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dotClass: "bg-emerald-500",
  },
  draft: {
    label: "Draft",
    badgeClass: "bg-slate-50 text-slate-600 border-slate-200/80",
    dotClass: "bg-slate-400",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
    dotClass: "bg-rose-500",
  },
  finished: {
    label: "Selesai",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    dotClass: "bg-indigo-500",
  },
};

export const ORDER_STATUS_CONFIG: Record<
  string,
  { label: string; badgeClass: string; dotClass: string }
> = {
  paid: {
    label: "Paid",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dotClass: "bg-emerald-500",
  },
  pending: {
    label: "Pending",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
    dotClass: "bg-amber-500",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
    dotClass: "bg-rose-500",
  },
  expired: {
    label: "Expired",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
    dotClass: "bg-slate-400",
  },
};

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  qris: "QRIS",
  gopay: "GoPay",
  shopeepay: "ShopeePay",
  bank_transfer: "Transfer Bank / VA",
  echannel: "Mandiri Bill",
  permata: "Permata VA",
  bca_va: "BCA Virtual Account",
  bni_va: "BNI Virtual Account",
  bri_va: "BRI Virtual Account",
  cimb_va: "CIMB Virtual Account",
  credit_card: "Kartu Kredit",
  cstore: "Gerai Retail",
  akulaku: "Akulaku",
  kredivo: "Kredivo",
  midtrans: "Midtrans",
};

export function formatPaymentType(paymentType: string | null | undefined): string {
  if (!paymentType) return "-";
  const key = paymentType.trim().toLowerCase();
  return PAYMENT_TYPE_LABELS[key] ?? paymentType.replace(/_/g, " ").toUpperCase();
}
