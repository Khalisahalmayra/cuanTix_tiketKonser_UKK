
// Validasi dan perapian syarat & ketentuan event.
// Bentuk data baru:
// {
//   syarat: ["Penonton wajib memiliki tiket resmi."],
//   ketentuan: ["Tiket tidak dapat dikembalikan."]
//
// Bentuk array lama tetap didukung untuk kompatibilitas.

const MAX_TERMS = 30; // maksimal total poin syarat + ketentuan
const MAX_TERM_LENGTH = 500; // maksimal karakter per poin
const MIN_TERMS = 0;

function sanitizeTermList(input, label) {
  if (input === undefined || input === null) {
    return { terms: [] };
  }

  if (!Array.isArray(input)) {
    return {
      error: `Bagian ${label} harus berupa daftar teks`,
    };
  }

  const terms = [];

  for (const item of input) {
    if (typeof item !== "string") {
      return {
        error: `Setiap poin ${label} harus berupa teks`,
      };
    }

    // Rapikan spasi dan buang poin kosong.
    const text = item.trim().replace(/\s+/g, " ");

    if (!text) continue;

    if (text.length > MAX_TERM_LENGTH) {
      return {
        error: `Satu poin ${label} maksimal ${MAX_TERM_LENGTH} karakter`,
      };
    }

    terms.push(text);
  }

  return { terms };
}

function sanitizeTerms(input) {
  // Tidak dikirim sama sekali dianggap kosong.
  if (input === undefined || input === null) {
    return MIN_TERMS > 0
      ? { error: `Minimal ${MIN_TERMS} poin syarat & ketentuan wajib diisi` }
      : { terms: { syarat: [], ketentuan: [] } };
  }

  let syaratInput;
  let ketentuanInput;

  // Kompatibilitas dengan format lama berupa array.
  if (Array.isArray(input)) {
    syaratInput = [];
    ketentuanInput = input;
  } else if (typeof input === "object") {
    syaratInput = input.syarat ?? [];
    ketentuanInput = input.ketentuan ?? [];
  } else {
    return {
      error: "Syarat & ketentuan harus berupa object atau daftar teks",
    };
  }

  const syaratResult = sanitizeTermList(syaratInput, "syarat");

  if (syaratResult.error) {
    return { error: syaratResult.error };
  }

  const ketentuanResult = sanitizeTermList(
    ketentuanInput,
    "ketentuan"
  );

  if (ketentuanResult.error) {
    return { error: ketentuanResult.error };
  }

  const syarat = syaratResult.terms;
  const ketentuan = ketentuanResult.terms;

  const totalTerms = syarat.length + ketentuan.length;

  if (totalTerms > MAX_TERMS) {
    return {
      error: `Total syarat dan ketentuan maksimal ${MAX_TERMS} poin`,
    };
  }

  if (totalTerms < MIN_TERMS) {
    return {
      error: `Minimal ${MIN_TERMS} poin syarat & ketentuan wajib diisi`,
    };
  }

  return {
    terms: {
      syarat,
      ketentuan,
    },
  };
}

module.exports = {
  sanitizeTerms,
  MAX_TERMS,
  MAX_TERM_LENGTH,
};
