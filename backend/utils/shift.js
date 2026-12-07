function toMinutes(value) {
  const [h, m] = String(value).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function nowMinutesJakarta() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

function isWithinShift(start, end) {
  if (!start || !end) return false;
  const s = toMinutes(start);
  const e = toMinutes(end);
  const n = nowMinutesJakarta();
  return s <= e ? n >= s && n < e : n >= s || n < e;
}

// Mengembalikan pesan error, atau null kalau boleh masuk.
function checkShift(user) {
  if (!user?.shift_start || !user?.shift_end) {
    return "Jadwal shift belum diatur. Hubungi admin.";
  }
  if (!isWithinShift(user.shift_start, user.shift_end)) {
    const s = String(user.shift_start).slice(0, 5);
    const e = String(user.shift_end).slice(0, 5);
    return `Di luar jam operasional. Shift Anda ${s}–${e} WIB.`;
  }
  return null;
}

module.exports = { isWithinShift, checkShift };