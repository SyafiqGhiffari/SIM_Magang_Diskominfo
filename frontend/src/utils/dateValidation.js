import { formatTanggalIndonesia } from "./formatTime";

export const MIN_USIA_PENDAFTAR = 15;
export const MIN_DURASI_MAGANG_HARI = 30;
export const MIN_JEDA_MULAI_MAGANG_HARI = 7;

const pad2 = (n) => String(n).padStart(2, "0");

const parseDateStr = (str) => {
  if (!str || typeof str !== "string") return null;
  const clean = str.trim().split("T")[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d, utcMs: dt.getTime(), str: clean };
};

export const getTodayLocalStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
};

export const getMaxBirthDateStr = (minUsia = MIN_USIA_PENDAFTAR) => {
  const now = new Date();
  const targetYear = now.getFullYear() - minUsia;
  const month = now.getMonth();
  const day = now.getDate();
  const candidate = new Date(targetYear, month, day);
  // Tangani 29 Feb pada tahun non-kabisat -> mundur ke 28 Feb
  if (candidate.getMonth() !== month) {
    const lastDay = new Date(targetYear, month + 1, 0);
    return `${lastDay.getFullYear()}-${pad2(lastDay.getMonth() + 1)}-${pad2(lastDay.getDate())}`;
  }
  return `${candidate.getFullYear()}-${pad2(candidate.getMonth() + 1)}-${pad2(candidate.getDate())}`;
};

export const addDaysStr = (dateStr, days) => {
  const parsed = parseDateStr(dateStr);
  if (!parsed) return "";
  const dt = new Date(parsed.utcMs + days * 24 * 60 * 60 * 1000);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};

export const getNextWeekdayStr = (fromStr = getTodayLocalStr()) => {
  for (let offset = 1; offset <= 14; offset += 1) {
    const candidate = addDaysStr(fromStr, offset);
    const parsed = parseDateStr(candidate);
    if (!parsed) continue;
    const dow = new Date(parsed.utcMs).getUTCDay();
    if (dow !== 0 && dow !== 6) return candidate;
  }
  return addDaysStr(fromStr, 1);
};

export const hitungDurasiMagangHari = (mulaiStr, selesaiStr) => {
  const mulai = parseDateStr(mulaiStr);
  const selesai = parseDateStr(selesaiStr);
  if (!mulai || !selesai) return null;
  return Math.round((selesai.utcMs - mulai.utcMs) / (1000 * 60 * 60 * 24)) + 1;
};

export const validateTanggalLahir = (dateStr) => {
  const parsed = parseDateStr(dateStr);
  if (!parsed) {
    return { valid: false, message: "Tanggal lahir tidak valid." };
  }

  const today = parseDateStr(getTodayLocalStr());
  if (parsed.utcMs > today.utcMs) {
    return { valid: false, message: "Tanggal lahir tidak boleh di masa depan." };
  }

  let usia = today.y - parsed.y;
  if (today.m < parsed.m || (today.m === parsed.m && today.d < parsed.d)) {
    usia -= 1;
  }
  if (usia < MIN_USIA_PENDAFTAR) {
    return {
      valid: false,
      message: `Usia minimal pendaftar adalah ${MIN_USIA_PENDAFTAR} tahun.`,
    };
  }

  return { valid: true, message: "" };
};

export const validatePeriodeMagang = (
  mulaiStr,
  selesaiStr,
  { checkMinToday = true, minStartDays = null } = {},
) => {
  if (!mulaiStr && !selesaiStr) {
    return { valid: false, durasiHari: null, message: "" };
  }

  const todayStr = getTodayLocalStr();
  const effectiveMinDays =
    minStartDays !== null ? minStartDays : checkMinToday ? 0 : null;

  if (mulaiStr) {
    const mulai = parseDateStr(mulaiStr);
    if (!mulai) {
      return {
        valid: false,
        durasiHari: null,
        message: "Format tanggal mulai magang tidak valid.",
      };
    }
    if (effectiveMinDays !== null) {
      const minMulaiStr = addDaysStr(todayStr, effectiveMinDays);
      const minMulai = parseDateStr(minMulaiStr);
      if (minMulai && mulai.utcMs < minMulai.utcMs) {
        return {
          valid: false,
          durasiHari: null,
          message:
            effectiveMinDays > 0
              ? `Tanggal mulai magang minimal ${effectiveMinDays} hari setelah mendaftar (paling cepat ${formatTanggalIndonesia(minMulaiStr, true)}) agar tersedia waktu verifikasi admin.`
              : "Tanggal mulai magang minimal hari ini dan tidak boleh hari yang sudah lewat.",
        };
      }
    }
  }

  if (!mulaiStr || !selesaiStr) {
    return { valid: false, durasiHari: null, message: "" };
  }

  const mulai = parseDateStr(mulaiStr);
  const selesai = parseDateStr(selesaiStr);
  if (!mulai || !selesai) {
    return {
      valid: false,
      durasiHari: null,
      message: "Format tanggal periode magang tidak valid.",
    };
  }

  if (selesai.utcMs <= mulai.utcMs) {
    return {
      valid: false,
      durasiHari: null,
      message: "Tanggal selesai magang harus setelah tanggal mulai.",
    };
  }

  const durasiHari =
    Math.round((selesai.utcMs - mulai.utcMs) / (1000 * 60 * 60 * 24)) + 1;

  if (durasiHari < MIN_DURASI_MAGANG_HARI) {
    return {
      valid: false,
      durasiHari,
      message: `Masa magang minimal 1 bulan (${MIN_DURASI_MAGANG_HARI} hari kalender). Durasi pilihan saat ini baru ${durasiHari} hari.`,
    };
  }

  return { valid: true, durasiHari, message: "" };
};
