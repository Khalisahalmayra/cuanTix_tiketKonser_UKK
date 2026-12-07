// Event dianggap selesai jika end_at sudah lewat.
// Jika end_at kosong, pakai start_at sebagai batas.
function isEventEnded(event) {
  const limit = event?.end_at || event?.start_at;
  if (!limit) return false;

  const time = new Date(limit).getTime();
  if (Number.isNaN(time)) return false;

  return time < Date.now();
}

module.exports = { isEventEnded };