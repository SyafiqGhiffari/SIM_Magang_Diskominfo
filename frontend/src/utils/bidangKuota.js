// Helper terpusat untuk menghitung ketersediaan kuota bidang magang.
// Bidang publik memakai `terisi` (diterima aktif + antrean menunggu/revisi);
// bidang admin memakai `jumlah_terpesan` (atau fallback `jumlah_peserta`).
export const getBidangTerpesan = (bidang) => {
  if (!bidang) return 0;
  if (typeof bidang.terisi === "number") return bidang.terisi;
  if (typeof bidang.jumlah_terpesan === "number") return bidang.jumlah_terpesan;
  return bidang.jumlah_peserta || 0;
};

export const getBidangKuotaMeta = (bidang, requiredSeats = 1, dk = false) => {
  const kuota = Number(bidang?.kuota || 0);
  const terpesan = getBidangTerpesan(bidang);
  const antrean = Number(bidang?.antrean ?? bidang?.jumlah_antrean ?? 0);
  const aktif = Number(bidang?.terisi_aktif ?? bidang?.jumlah_peserta ?? Math.max(0, terpesan - antrean));

  if (!kuota || kuota <= 0) {
    return {
      kuota: 0,
      terpesan,
      aktif,
      antrean,
      sisa: Infinity,
      isFull: false,
      isInsufficient: false,
      label: "Kuota tidak dibatasi",
      color: dk ? "text-emerald-400" : "text-emerald-600",
      dot: "bg-emerald-500",
    };
  }

  const sisa = Math.max(0, kuota - terpesan);
  const isFull = sisa <= 0;
  const isInsufficient = sisa < requiredSeats;
  const pct = (terpesan / kuota) * 100;

  let label = `Sisa ${sisa} kuota (${terpesan}/${kuota})`;
  let color = dk ? "text-emerald-400" : "text-emerald-600";
  let dot = "bg-emerald-500";

  if (isFull) {
    label = `Kuota penuh (${terpesan}/${kuota})`;
    color = dk ? "text-red-400" : "text-red-600";
    dot = "bg-red-500";
  } else if (isInsufficient) {
    label = `Sisa ${sisa} kuota — tidak cukup untuk ${requiredSeats} orang`;
    color = dk ? "text-red-400" : "text-red-600";
    dot = "bg-red-500";
  } else if (pct >= 70) {
    label = `Sisa ${sisa} kuota (${terpesan}/${kuota}) — hampir penuh`;
    color = dk ? "text-amber-400" : "text-amber-600";
    dot = "bg-amber-500";
  }

  return {
    kuota,
    terpesan,
    aktif,
    antrean,
    sisa,
    isFull,
    isInsufficient,
    label,
    color,
    dot,
  };
};
