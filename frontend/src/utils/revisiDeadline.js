const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Mengurai batas_revisi_pada (ISO timestamp) menjadi informasi countdown & label WIB.
 */
export function getRevisiDeadlineInfo(batasRevisiIso) {
  if (!batasRevisiIso) return null;
  const deadline = new Date(batasRevisiIso);
  if (Number.isNaN(deadline.getTime())) return null;

  const now = new Date();
  const wibDeadline = new Date(deadline.getTime() + WIB_OFFSET_MS);
  const wibNow = new Date(now.getTime() + WIB_OFFSET_MS);

  const deadlineDay = Date.UTC(
    wibDeadline.getUTCFullYear(),
    wibDeadline.getUTCMonth(),
    wibDeadline.getUTCDate()
  );
  const todayDay = Date.UTC(
    wibNow.getUTCFullYear(),
    wibNow.getUTCMonth(),
    wibNow.getUTCDate()
  );
  const sisaHari = Math.round((deadlineDay - todayDay) / (24 * 60 * 60 * 1000));
  const isExpired = now.getTime() > deadline.getTime();

  const day = wibDeadline.getUTCDate();
  const monthName = MONTHS_ID[wibDeadline.getUTCMonth()] || "";
  const year = wibDeadline.getUTCFullYear();
  const hh = String(wibDeadline.getUTCHours()).padStart(2, "0");
  const mm = String(wibDeadline.getUTCMinutes()).padStart(2, "0");

  const tanggalText = `${day} ${monthName} ${year}`;
  const tanggalWaktuText = `${tanggalText}, pukul ${hh}:${mm} WIB`;

  let badgeLabel;
  if (isExpired) {
    badgeLabel = "Tenggat Terlewati";
  } else if (sisaHari <= 0) {
    badgeLabel = "Hari Terakhir";
  } else {
    badgeLabel = `Sisa ${sisaHari} Hari`;
  }

  return {
    deadline,
    sisaHari,
    isExpired,
    isUrgent: isExpired || sisaHari <= 3,
    isCritical: isExpired || sisaHari <= 1,
    tanggalText,
    tanggalWaktuText,
    badgeLabel,
  };
}
