import { SessionExpiredError } from "@/lib/petugas";
import {
  CheckInResult,
  TicketApiResponse,
  TicketCheckResult,
  TicketStatus,
  mapTicketApiResponse,
} from "@/types/ticket";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000";

async function request(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API_BASE_URL}/api/tickets${path}`, {
    ...init,
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);

  if (res.status === 401) throw new SessionExpiredError();
  if (!json || res.status === 403 || res.status >= 500) {
    throw new Error(json?.message ?? "Gagal menghubungi server.");
  }
  return json;
}

function toResult(json: {
  status: TicketStatus;
  message: string;
  data?: TicketApiResponse;
}): TicketCheckResult {
  return {
    status: json.status,
    message: json.message,
    ticket: json.data ? mapTicketApiResponse(json.data) : undefined,
  };
}

export function extractTicketCode(raw: string): string {
  return raw.trim();
}

export function isWrongGate(ticketGate?: string, officerGate?: string): boolean {
  if (!ticketGate || !officerGate) return false;
  return ticketGate.trim().toLowerCase() !== officerGate.trim().toLowerCase();
}

export async function validateTicket(code: string): Promise<TicketCheckResult> {
  const json = await request("/validate", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  return toResult(json);
}

export async function checkInTicket(code: string): Promise<CheckInResult> {
  const json = await request("/check-in", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  return { ...toResult(json), success: Boolean(json.success) };
}

export interface ScanHistoryItem {
  id?: number;
  code: string;
  status: TicketStatus;
  checkedIn: boolean;
  time: string;
}

export async function getScanHistory(): Promise<ScanHistoryItem[]> {
  const json = await request("/history");
  return Array.isArray(json?.data) ? json.data : [];
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return `${date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  })} WIB`;
}