import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  X, Sparkles, Award,
  Briefcase, Heart, Users, FileCheck, CheckCircle2, TrendingUp,
  Clock, Download, Info, BookOpen, BookOpenCheck, FileText, MessageSquareQuote,
  ChevronDown, Calculator, ExternalLink
} from "lucide-react";
import { getFileUrl } from "../../../../utils/fileUrl";

const HitungIndeks = (nilai) => {
  const n = Number(nilai || 0);
  if (n >= 85) return "A";
  if (n >= 70) return "B";
  if (n >= 60) return "C";
  if (n >= 40) return "D";
  return "E";
};

const getPredikatRingkas = (indeks) => {
  switch (indeks) {
    case "A": return "Sangat Baik";
    case "B": return "Baik";
    case "C": return "Cukup";
    case "D": return "Kurang";
    default: return "Kurang";
  }
};

const getIndeksBadgeClass = (indeks) => {
  switch (indeks) {
    case "A": return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800";
    case "B": return "bg-blue-50 text-[#004F9F] border-blue-200 dark:bg-blue-950/40 dark:text-sky-300 dark:border-blue-800";
    case "C": return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800";
    case "D": return "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800";
    default: return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800";
  }
};

/* Inisial nama (fallback bila foto tidak ada) */
const getInisial = (nama) => {
  if (!nama) return "?";
  const parts = String(nama).trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
};

/* Avatar peserta modal */
const PesertaAvatarModal = ({ nama, foto }) => {
  const [prevFoto, setPrevFoto] = useState(foto);
  const [error, setError] = useState(false);

  if (prevFoto !== foto) {
    setPrevFoto(foto);
    setError(false);
  }

  const url = foto ? getFileUrl(foto) : null;

  return (
    <span className="relative shrink-0">
      {url && !error ? (
        <img
          src={url}
          alt={nama || "Peserta"}
          onError={() => setError(true)}
          className="h-8 w-8 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl object-cover border border-white/20 shadow-md"
        />
      ) : (
        <span className="flex h-8 w-8 sm:h-12 sm:w-12 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-[10px] sm:text-[14px] font-black text-white border border-white/20 shadow-md">
          {getInisial(nama)}
        </span>
      )}
      <span className="absolute -inset-0.5 sm:-inset-1 rounded-xl sm:rounded-2xl border sm:border-2 border-[#00A5EC]/30 animate-pulse pointer-events-none" />
    </span>
  );
};

/* Judul seksi dengan garis pemisah */
const SectionTitle = ({ children, isDark }) => (
  <div className="mb-1 sm:mb-2 flex items-center gap-1.5 sm:gap-2">
    <span className="h-2 sm:h-3 w-1 rounded-full bg-gradient-to-b from-[#00A5EC] to-[#004F9F]" />
    <p className={`text-[7.5px] sm:text-[9.5px] font-bold uppercase tracking-[0.12em] ${isDark ? "text-slate-400" : "text-slate-400"}`}>
      {children}
    </p>
    <span className={`h-px flex-1 bg-gradient-to-r ${isDark ? "from-white/10 to-transparent" : "from-slate-200 to-transparent"}`} />
  </div>
);

/* Kartu statistik nilai 4 pilar */
const PillarStatCard = ({ icon: Icon, label, bobot, value, tone = "netral", delay = 0, isDark = false }) => {
  const tones = {
    prof: {
      ring: isDark ? "ring-blue-500/30" : "ring-blue-200/70",
      bg: isDark ? "bg-blue-500/[0.07]" : "bg-gradient-to-br from-blue-50 to-blue-50/30",
      chip: isDark ? "bg-blue-500/20 text-blue-300" : "bg-blue-500/10 text-blue-600",
      text: isDark ? "text-blue-300" : "text-blue-700",
    },
    pers: {
      ring: isDark ? "ring-emerald-500/30" : "ring-emerald-200/70",
      bg: isDark ? "bg-emerald-500/[0.07]" : "bg-gradient-to-br from-emerald-50 to-emerald-50/30",
      chip: isDark ? "bg-emerald-500/20 text-emerald-300" : "bg-emerald-500/10 text-emerald-600",
      text: isDark ? "text-emerald-300" : "text-emerald-700",
    },
    sos: {
      ring: isDark ? "ring-amber-500/30" : "ring-amber-200/70",
      bg: isDark ? "bg-amber-500/[0.07]" : "bg-gradient-to-br from-amber-50 to-amber-50/30",
      chip: isDark ? "bg-amber-500/20 text-amber-300" : "bg-amber-500/10 text-amber-600",
      text: isDark ? "text-amber-300" : "text-amber-700",
    },
    adm: {
      ring: isDark ? "ring-purple-500/30" : "ring-purple-200/70",
      bg: isDark ? "bg-purple-500/[0.07]" : "bg-gradient-to-br from-purple-50 to-purple-50/30",
      chip: isDark ? "bg-purple-500/20 text-purple-300" : "bg-purple-500/10 text-purple-600",
      text: isDark ? "text-purple-300" : "text-purple-700",
    },
    netral: {
      ring: isDark ? "ring-white/10" : "ring-slate-200",
      bg: isDark ? "bg-white/5" : "bg-slate-50/70",
      chip: isDark ? "bg-white/10 text-slate-400" : "bg-slate-200/60 text-slate-400",
      text: isDark ? "text-slate-300" : "text-slate-500",
    },
  };
  const t = tones[tone] || tones.netral;

  return (
    <div
      className={`group relative overflow-hidden rounded-lg sm:rounded-2xl ring-1 ${t.ring} ${t.bg} px-2 py-2 sm:px-3.5 sm:py-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md animate-[fadeslide_0.3s_ease-out]`}
      style={{ animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
    >
      <div className="flex items-center justify-between gap-1">
        <span className={`text-xs sm:text-[18px] font-black leading-none tabular-nums ${t.text}`}>
          {value != null ? Number(value).toFixed(1) : "-"}
        </span>
        <span className={`flex h-4.5 w-4.5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md sm:rounded-xl ${t.chip} transition-transform duration-300 group-hover:scale-110`}>
          <Icon className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
        </span>
      </div>
      <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1">
        <p className="text-[7px] sm:text-[9.5px] font-bold uppercase tracking-[0.04em] sm:tracking-[0.1em] text-slate-400 truncate">
          {label}
        </p>
        <span className="text-[7.5px] sm:text-[9px] font-extrabold text-slate-400">
          {bobot}%
        </span>
      </div>
    </div>
  );
};

export const RekapNilaiDetailModal = ({
  show,
  onClose,
  loading,
  detailData,
  isDark = false,
  onDownloadPdf,
  downloadingPdf,
  showSertifikatButton,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [expandedCards, setExpandedCards] = useState({});

  const toggleCard = (cardKey) => {
    setExpandedCards((prev) => ({
      ...prev,
      [cardKey]: !prev[cardKey],
    }));
  };

  const canManageSertifikat =
    showSertifikatButton !== undefined
      ? showSertifikatButton
      : location.pathname.startsWith("/admin");

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (show) {
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }
  }, [show, onClose]);

  if (!show) return null;

  const peserta = detailData?.peserta || {};
  const penilaian = detailData?.penilaian || {};
  const autoAdmin = detailData?.auto_administratif || {};
  const setting = detailData?.setting || {};

  const detailKalkulasi = autoAdmin?.detail_kalkulasi || {};
  const detailPresensi = detailKalkulasi.presensi || {};
  const detailLogbook = detailKalkulasi.logbook || {};
  const detailTugas = detailKalkulasi.tugas || {};
  const detailLaporan = detailKalkulasi.laporan || {};

  // Parse butir indikator riil yang terkunci jika sudah ada penilaian
  let detailItems = [];
  try {
    if (typeof penilaian.detail_nilai === "string") {
      detailItems = JSON.parse(penilaian.detail_nilai || "[]");
    } else if (Array.isArray(penilaian.detail_nilai)) {
      detailItems = penilaian.detail_nilai;
    }
  } catch {
    detailItems = [];
  }

  // Filter khusus pilar administratif agar tidak tertukar dengan pilar profesional/personal/sosial
  const admItems = detailItems.filter(
    (x) =>
      x.kategori?.toLowerCase() === "administratif" ||
      x.kategori?.toLowerCase() === "administrasi" ||
      x.id?.startsWith("adm_") ||
      x.id?.startsWith("administratif_")
  );
  const itemsToSearch = admItems.length > 0 ? admItems : detailItems;

  const adm1 = itemsToSearch.find((x) => x.id === "adm_1") || itemsToSearch.find((x) => x.teks?.toLowerCase().includes("absensi") || x.teks?.toLowerCase().includes("kehadiran"));
  const adm2 = itemsToSearch.find((x) => x.id === "adm_2") || itemsToSearch.find((x) => x.teks?.toLowerCase().includes("logbook"));
  const adm3 = itemsToSearch.find((x) => x.id === "adm_3") || itemsToSearch.find((x) => x.teks?.toLowerCase().includes("tugas"));
  const adm4 = itemsToSearch.find((x) => x.id === "adm_4") || itemsToSearch.find((x) => x.teks?.toLowerCase().includes("laporan"));

  const skorPresensi = adm1?.nilai != null
    ? Number(adm1.nilai)
    : (autoAdmin.skor_absensi != null ? Number(autoAdmin.skor_absensi) : (detailPresensi.skor != null ? Number(detailPresensi.skor) : 0));
  const skorLogbook = adm2?.nilai != null
    ? Number(adm2.nilai)
    : (autoAdmin.skor_logbook != null ? Number(autoAdmin.skor_logbook) : (detailLogbook.skor != null ? Number(detailLogbook.skor) : 0));
  const skorTugas = adm3?.nilai != null
    ? Number(adm3.nilai)
    : (autoAdmin.skor_tugas != null ? Number(autoAdmin.skor_tugas) : (detailTugas.skor != null ? Number(detailTugas.skor) : 0));
  const skorLaporan = adm4?.nilai != null
    ? Number(adm4.nilai)
    : (autoAdmin.skor_laporan != null ? Number(autoAdmin.skor_laporan) : (detailLaporan.skor != null ? Number(detailLaporan.skor) : (penilaian.laporan_akhir_disetujui ? 100 : 0)));
  const isLaporanAcc = Boolean(penilaian.laporan_akhir_disetujui || detailLaporan.disetujui || skorLaporan >= 100);

  const isFinal = penilaian.status_penilaian === "final";
  const isDraf = penilaian.status_penilaian === "draf";
  const isBelumDinilai = !isFinal && !isDraf;

  const hasScore = !isBelumDinilai && penilaian.nilai_akhir_angka != null;
  const nilaiAkhir = hasScore ? Number(penilaian.nilai_akhir_angka) : null;
  const indeks = hasScore ? (penilaian.indeks_nilai_akhir || "-") : "-";
  const predikat = hasScore ? (penilaian.predikat_akhir || (isDraf ? "Draf Mentor" : "Telah Dinilai")) : "Belum Dinilai";

  const bobotProf = setting.bobot_profesional || penilaian.bobot_profesional || 35;
  const bobotPers = setting.bobot_personal || penilaian.bobot_personal || 25;
  const bobotSos = setting.bobot_sosial || penilaian.bobot_sosial || 20;
  const bobotAdm = setting.bobot_administratif || penilaian.bobot_administratif || 20;

  const nilaiProf = hasScore || isDraf ? penilaian.nilai_profesional : null;
  const nilaiPers = hasScore || isDraf ? penilaian.nilai_personal : null;
  const nilaiSos = hasScore || isDraf ? penilaian.nilai_sosial : null;
  const skorAdmFinal = (hasScore || isDraf) && penilaian.nilai_administratif != null
    ? penilaian.nilai_administratif
    : (autoAdmin.rata_rata != null && (autoAdmin.skor_absensi > 0 || autoAdmin.skor_logbook > 0 || autoAdmin.skor_tugas > 0 || autoAdmin.skor_laporan > 0) ? autoAdmin.rata_rata : null);

  const warnaBar =
    nilaiAkhir >= 85 ? "from-emerald-400 to-emerald-500"
      : nilaiAkhir >= 70 ? "from-[#00A5EC] to-[#004F9F]"
        : "from-amber-400 to-rose-500";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-md p-3 sm:p-5 md:p-6 animate-[backdropFade_0.25s_ease-out]"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-5xl rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden animate-[modalFadeUp_0.3s_ease-out] max-h-[92vh] flex flex-col border-0 ${
          isDark ? "bg-[#161b22]" : "bg-white"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1442] via-[#101F5C] to-[#1E3A8A] px-4 py-3.5 sm:px-7 sm:py-5 shrink-0">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#00A5EC]/20 blur-3xl pointer-events-none" />
          <Award
            className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 w-20 h-20 sm:w-28 sm:h-28 opacity-[0.06] text-sky-300 pointer-events-none rotate-6"
            strokeWidth={1}
          />

          <div className="relative flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <PesertaAvatarModal
                nama={peserta.nama}
                foto={peserta.foto_profil || peserta.file_pas_foto || peserta.foto}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                  <div className="inline-flex items-center gap-1 sm:gap-1.5 text-[7.5px] sm:text-[9.5px] font-bold uppercase tracking-widest text-[#00A5EC] bg-white/5 border border-white/10 rounded-full px-2 py-0.5">
                    <Sparkles className="w-2 h-2 sm:w-2.5 sm:h-2.5 animate-pulse" />
                    Pratinjau Transkrip Nilai
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[8px] sm:text-[9.5px] font-black text-[#0B1442] shadow-2xs">
                    <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    {nilaiAkhir != null ? `${nilaiAkhir.toFixed(2)} (${indeks})` : "Belum Dinilai"}
                  </span>
                  {isFinal ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[8px] sm:text-[9.5px] font-bold text-emerald-200 ring-1 ring-emerald-300/30 backdrop-blur-sm">
                      <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Diterbitkan
                    </span>
                  ) : isDraf ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[8px] sm:text-[9.5px] font-bold text-amber-200 ring-1 ring-amber-300/30 backdrop-blur-sm">
                      <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Draf Mentor
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-400/20 px-2 py-0.5 text-[8px] sm:text-[9.5px] font-bold text-slate-200 ring-1 ring-white/10 backdrop-blur-sm">
                      <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Belum Dinilai
                    </span>
                  )}
                </div>
                <h3 className="text-xs sm:text-base font-black text-white leading-tight truncate">
                  {peserta.nama || "Memuat Peserta..."}
                </h3>
                <p className="flex items-center gap-1 text-[8.5px] sm:text-[11px] text-white/60 mt-0.5 truncate">
                  <span className="truncate">{peserta.institusi || "-"}</span>
                  {peserta.jurusan && <span className="opacity-75">• {peserta.jurusan}</span>}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex h-6 w-6 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 hover:rotate-90 transition-all duration-300 cursor-pointer"
              aria-label="Tutup pratinjau transkrip"
            >
              <X className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Body Modal */}
        <div className={`flex-1 overflow-y-auto p-3.5 sm:p-7 space-y-3.5 sm:space-y-5.5 ${
          isDark ? "bg-[#11161d]" : "bg-slate-50/40"
        }`}>
          {loading ? (
            <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border py-12 sm:py-16 text-[11px] sm:text-sm text-slate-400 ${
              isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200/80 bg-white"
            }`}>
              <div className="h-6 w-6 rounded-full border-2 border-[#00A5EC] border-t-transparent animate-spin" />
              <span>Memuat rincian transkrip nilai resmi...</span>
            </div>
          ) : !detailData ? (
            <div className={`flex flex-col items-center justify-center rounded-2xl border py-8 text-center ${
              isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200/80 bg-white"
            }`}>
              <p className="text-xs sm:text-sm font-bold text-slate-400">Gagal memuat rincian transkrip nilai.</p>
            </div>
          ) : (
            <>
              {/* 1. Ringkasan Nilai Akhir & Akumulasi */}
              <div>
                <SectionTitle isDark={isDark}>Akumulasi Nilai Akhir</SectionTitle>

                <div
                  className={`rounded-xl sm:rounded-2xl px-3 py-2.5 sm:px-4 sm:py-4 ring-1 animate-[fadeslide_0.3s_ease-out] ${
                    isDark ? "bg-[#161b22] ring-white/10" : "bg-white ring-slate-200/80"
                  }`}
                >
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[7.5px] sm:text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
                        Skor Akhir &amp; Indeks Mutu
                      </p>
                      <p className="mt-0.5 flex items-baseline gap-1.5 sm:gap-2">
                        <span className={`text-xl sm:text-3xl font-black leading-none tracking-tight tabular-nums ${
                          isDark ? "text-slate-100" : "text-[#0B1442]"
                        }`}>
                          {nilaiAkhir != null ? nilaiAkhir.toFixed(2) : "-"}
                        </span>
                        <span className="inline-flex items-center justify-center font-black px-2 py-0.5 rounded-md text-[11px] sm:text-xs bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 shadow-xs">
                          {indeks}
                        </span>
                        <span className="text-[9.5px] sm:text-xs font-bold text-slate-400">
                          ({predikat})
                        </span>
                      </p>
                    </div>
                    <span className={`hidden shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10.5px] font-bold sm:inline-flex ${
                      hasScore
                        ? nilaiAkhir >= 85
                          ? isDark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-600"
                          : nilaiAkhir >= 70
                            ? isDark ? "bg-sky-500/15 text-sky-300" : "bg-sky-50 text-sky-600"
                            : isDark ? "bg-amber-500/15 text-amber-300" : "bg-amber-50 text-amber-600"
                        : isDark ? "bg-white/5 text-slate-400" : "bg-slate-100 text-slate-500"
                    }`}>
                      {hasScore && nilaiAkhir >= 70 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <TrendingUp className="w-3.5 h-3.5" />}
                      {predikat}
                    </span>
                  </div>

                  <div className={`mt-2 sm:mt-3 h-1.5 sm:h-2 w-full overflow-hidden rounded-full ${isDark ? "bg-white/10" : "bg-slate-100"}`}>
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${warnaBar} transition-all duration-700`}
                      style={{ width: `${Math.min(100, nilaiAkhir || 0)}%` }}
                    />
                  </div>
                </div>

                {/* 4 Pilar Card Grid */}
                <div className="mt-2 sm:mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2.5">
                  <PillarStatCard
                    icon={Briefcase}
                    label="1. Profesional"
                    bobot={bobotProf}
                    value={nilaiProf}
                    tone="prof"
                    delay={60}
                    isDark={isDark}
                  />
                  <PillarStatCard
                    icon={Heart}
                    label="2. Personal"
                    bobot={bobotPers}
                    value={nilaiPers}
                    tone="pers"
                    delay={100}
                    isDark={isDark}
                  />
                  <PillarStatCard
                    icon={Users}
                    label="3. Sosial"
                    bobot={bobotSos}
                    value={nilaiSos}
                    tone="sos"
                    delay={140}
                    isDark={isDark}
                  />
                  <PillarStatCard
                    icon={FileCheck}
                    label="4. Administratif"
                    bobot={bobotAdm}
                    value={skorAdmFinal}
                    tone="adm"
                    delay={180}
                    isDark={isDark}
                  />
                </div>
              </div>

              {/* 2. Rincian Otomatis Administratif */}
              <div>
                <SectionTitle isDark={isDark}>Rincian Skor &amp; Transparansi Audit Administratif</SectionTitle>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-start">
                  {/* 1. Presensi */}
                  <div className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all flex flex-col h-fit ${
                    isDark ? "border-white/10 bg-[#161d2b]/90" : "border-slate-200/90 bg-white shadow-2xs"
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-extrabold">
                        <span className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                          <Clock className="w-4 h-4" />
                        </span>
                        <span>1. Ketertiban Absensi</span>
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-blue-50 text-[#004F9F] border border-blue-200 dark:bg-blue-950/40 dark:text-[#00A5EC] dark:border-blue-800/60">
                        Otomatis Sistem
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                          {skorPresensi % 1 !== 0 ? skorPresensi.toFixed(2) : skorPresensi.toFixed(0)}
                        </span>
                        <span className="text-sm font-bold text-slate-400">%</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${getIndeksBadgeClass(HitungIndeks(skorPresensi))}`}>
                        Indeks {HitungIndeks(skorPresensi)} • {getPredikatRingkas(HitungIndeks(skorPresensi))}
                      </span>
                    </div>

                    {/* Progress Bar Meter */}
                    <div className="mt-2 w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-[#004F9F] rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, skorPresensi))}%` }}
                      />
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-white/5">
                      <p className="text-[10.5px] text-slate-400 dark:text-slate-500 leading-relaxed">
                        Akumulasi poin kehadiran: Tepat waktu (100 poin), Terlambat (75 poin), Izin/Sakit (50 poin), Alfa (0 poin).
                      </p>

                      <button
                        type="button"
                        onClick={() => toggleCard("presensi")}
                        className="mt-2 w-full py-1.5 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 flex items-center justify-between text-[11px] font-bold text-[#004F9F] dark:text-[#00A5EC] transition-all cursor-pointer shadow-2xs hover:scale-100.5 active:scale-99"
                      >
                        <span className="flex items-center gap-1.5">
                          <Calculator className="w-3.5 h-3.5" />
                          <span>{expandedCards.presensi ? "Sembunyikan Rincian Presensi" : "Lihat Rincian & Rumus Presensi"}</span>
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ease-in-out ${expandedCards.presensi ? "rotate-180" : ""}`} />
                      </button>

                      {/* Smooth Accordion Content */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateRows: expandedCards.presensi ? "1fr" : "0fr",
                          transition: "grid-template-rows 320ms cubic-bezier(0.4, 0, 0.2, 1)",
                        }}
                        className="grid overflow-hidden transition-[grid-template-rows] duration-320 ease-in-out"
                      >
                        <div className="overflow-hidden min-h-0">
                          <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 dark:border-white/10 space-y-2 text-[11px]">
                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 text-[10.5px]">
                              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                                Rumus Perhitungan:
                              </span>
                              <code className="text-slate-600 dark:text-slate-300 font-mono text-[10px] block">
                                Skor = (Total Poin Presensi ÷ Total Hari Presensi) × 100%
                              </code>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                              <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/30 text-center">
                                <span className="text-emerald-800 dark:text-emerald-200 font-bold block text-[10.5px] leading-tight">Tepat Waktu</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[9.5px] block mt-0.5 leading-tight">100 Poin</span>
                                <span className="font-black text-emerald-950 dark:text-emerald-100 font-mono text-xs block mt-1.5">
                                  {detailPresensi.hadir ?? 0} Hari
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/30 text-center">
                                <span className="text-amber-800 dark:text-amber-200 font-bold block text-[10.5px] leading-tight">Terlambat</span>
                                <span className="text-amber-600 dark:text-amber-400 font-semibold text-[9.5px] block mt-0.5 leading-tight">75 Poin</span>
                                <span className="font-black text-amber-950 dark:text-amber-100 font-mono text-xs block mt-1.5">
                                  {detailPresensi.terlambat ?? 0} Hari
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/30 text-center">
                                <span className="text-[#004F9F] dark:text-[#00A5EC] font-bold block text-[10.5px] leading-tight">Izin / Sakit</span>
                                <span className="text-blue-600 dark:text-sky-300 font-semibold text-[9.5px] block mt-0.5 leading-tight">50 Poin</span>
                                <span className="font-black text-blue-900 dark:text-blue-100 font-mono text-xs block mt-1.5">
                                  {detailPresensi.izin_sakit ?? 0} Hari
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/30 text-center">
                                <span className="text-rose-800 dark:text-rose-200 font-bold block text-[10.5px] leading-tight">Alfa</span>
                                <span className="text-rose-600 dark:text-rose-400 font-semibold text-[9.5px] block mt-0.5 leading-tight">0 Poin</span>
                                <span className="font-black text-rose-900 dark:text-rose-100 font-mono text-xs block mt-1.5">
                                  {detailPresensi.alfa ?? 0} Hari
                                </span>
                              </div>
                            </div>

                            <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/90 text-[10.5px] font-mono text-slate-700 dark:text-slate-300 flex items-center justify-between">
                              <span>Poin: {detailPresensi.total_poin ?? 0} ÷ {detailPresensi.total_hari ?? 0} hari</span>
                              <strong className="text-[#004F9F] dark:text-[#00A5EC]">= {skorPresensi.toFixed(2)}%</strong>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. Logbook */}
                  <div className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all flex flex-col h-fit ${
                    isDark ? "border-white/10 bg-[#161d2b]/90" : "border-slate-200/90 bg-white shadow-2xs"
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-extrabold">
                        <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <BookOpen className="w-4 h-4" />
                        </span>
                        <span>2. Kelengkapan Logbook</span>
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-blue-50 text-[#004F9F] border border-blue-200 dark:bg-blue-950/40 dark:text-[#00A5EC] dark:border-blue-800/60">
                        Otomatis Sistem
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                          {skorLogbook % 1 !== 0 ? skorLogbook.toFixed(2) : skorLogbook.toFixed(0)}
                        </span>
                        <span className="text-sm font-bold text-slate-400">%</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${getIndeksBadgeClass(HitungIndeks(skorLogbook))}`}>
                        Indeks {HitungIndeks(skorLogbook)} • {getPredikatRingkas(HitungIndeks(skorLogbook))}
                      </span>
                    </div>

                    {/* Progress Bar Meter */}
                    <div className="mt-2 w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-[#004F9F] rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, skorLogbook))}%` }}
                      />
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-white/5">
                      <p className="text-[10.5px] text-slate-400 dark:text-slate-500 leading-relaxed">
                        Rasio kelengkapan pengisian jurnal harian aktivitas kerja peserta selama masa magang.
                      </p>

                      <button
                        type="button"
                        onClick={() => toggleCard("logbook")}
                        className="mt-2 w-full py-1.5 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 flex items-center justify-between text-[11px] font-bold text-[#004F9F] dark:text-[#00A5EC] transition-all cursor-pointer shadow-2xs hover:scale-100.5 active:scale-99"
                      >
                        <span className="flex items-center gap-1.5">
                          <Calculator className="w-3.5 h-3.5" />
                          <span>{expandedCards.logbook ? "Sembunyikan Rincian Logbook" : "Lihat Rincian & Rumus Logbook"}</span>
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ease-in-out ${expandedCards.logbook ? "rotate-180" : ""}`} />
                      </button>

                      {/* Smooth Accordion Content */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateRows: expandedCards.logbook ? "1fr" : "0fr",
                          transition: "grid-template-rows 350ms cubic-bezier(0.4, 0, 0.2, 1), opacity 250ms ease-in-out",
                        }}
                        className={`grid transition-all duration-300 ease-in-out ${
                          expandedCards.logbook
                            ? "grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0 pointer-events-none"
                        }`}
                      >
                        <div className="overflow-hidden min-h-0">
                          <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 dark:border-white/10 space-y-2 text-[11px]">
                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 text-[10.5px]">
                              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                                Rumus Perhitungan:
                              </span>
                              <code className="text-slate-600 dark:text-slate-300 font-mono text-[10px] block">
                                Skor = (Hari Mengisi Logbook ÷ Total Hari Presensi) × 100%
                              </code>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                              <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/30">
                                <span className="text-emerald-700 dark:text-emerald-300 font-medium block">Logbook Terisi Valid</span>
                                <span className="font-black text-emerald-900 dark:text-emerald-100 font-mono text-xs">
                                  {detailLogbook.terisi ?? 0} Hari
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200 dark:border-white/10">
                                <span className="text-slate-600 dark:text-slate-400 font-medium block">Total Hari Presensi</span>
                                <span className="font-black text-slate-800 dark:text-slate-200 font-mono text-xs">
                                  {detailLogbook.total_hari ?? 0} Hari
                                </span>
                              </div>
                            </div>

                            <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/90 text-[10.5px] font-mono text-slate-700 dark:text-slate-300 flex items-center justify-between">
                              <span>Rasio: ({detailLogbook.terisi ?? 0} ÷ {detailLogbook.total_hari ?? 0}) × 100%</span>
                              <strong className="text-[#004F9F] dark:text-[#00A5EC]">= {skorLogbook.toFixed(2)}%</strong>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Ketepatan Pengumpulan Tugas */}
                  <div className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all flex flex-col h-fit ${
                    isDark ? "border-white/10 bg-[#161d2b]/90" : "border-slate-200/90 bg-white shadow-2xs"
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-extrabold">
                        <span className="w-7 h-7 rounded-lg bg-[#004F9F]/10 text-[#004F9F] dark:bg-[#00A5EC]/15 dark:text-[#00A5EC] flex items-center justify-center">
                          <BookOpenCheck className="w-4 h-4" />
                        </span>
                        <span>3. Ketepatan Pengumpulan Tugas</span>
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-blue-50 text-[#004F9F] border border-blue-200 dark:bg-blue-950/40 dark:text-[#00A5EC] dark:border-blue-800/60">
                        Otomatis Sistem
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                          {skorTugas % 1 !== 0 ? skorTugas.toFixed(1) : skorTugas.toFixed(0)}
                        </span>
                        <span className="text-sm font-bold text-slate-400">%</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${getIndeksBadgeClass(HitungIndeks(skorTugas))}`}>
                        Indeks {HitungIndeks(skorTugas)} • {getPredikatRingkas(HitungIndeks(skorTugas))}
                      </span>
                    </div>

                    {/* Progress Bar Meter */}
                    <div className="mt-2 w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#004F9F] to-[#00A5EC] rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, skorTugas))}%` }}
                      />
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-white/5">
                      <p className="text-[10.5px] text-slate-400 dark:text-slate-500 leading-relaxed">
                        Dihitung dari ketepatan waktu pengumpulan dan rata-rata skor tugas atau kuis yang telah di-ACC mentor.
                      </p>

                      <button
                        type="button"
                        onClick={() => toggleCard("tugas")}
                        className="mt-2 w-full py-1.5 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 flex items-center justify-between text-[11px] font-bold text-[#004F9F] dark:text-[#00A5EC] transition-all cursor-pointer shadow-2xs hover:scale-100.5 active:scale-99"
                      >
                        <span className="flex items-center gap-1.5">
                          <Calculator className="w-3.5 h-3.5" />
                          <span>{expandedCards.tugas ? "Sembunyikan Rincian Tugas" : `Lihat Rincian Tugas (${detailTugas.daftar?.length || 0})`}</span>
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ease-in-out ${expandedCards.tugas ? "rotate-180" : ""}`} />
                      </button>

                      {/* Smooth Accordion Content */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateRows: expandedCards.tugas ? "1fr" : "0fr",
                          transition: "grid-template-rows 350ms cubic-bezier(0.4, 0, 0.2, 1), opacity 250ms ease-in-out",
                        }}
                        className={`grid transition-all duration-300 ease-in-out ${
                          expandedCards.tugas
                            ? "grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0 pointer-events-none"
                        }`}
                      >
                        <div className="overflow-hidden min-h-0">
                          <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 dark:border-white/10 space-y-2 text-[11px]">
                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 text-[10.5px]">
                              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                                Rumus Perhitungan:
                              </span>
                              <code className="text-slate-600 dark:text-slate-300 font-mono text-[10px] block">
                                Skor = Total Nilai Efektif ({detailTugas.total_nilai ?? 0}) ÷ Jumlah Tugas ({detailTugas.total_tugas ?? (detailTugas.daftar?.length || 0)})
                              </code>
                            </div>

                            {detailTugas.daftar && detailTugas.daftar.length > 0 ? (
                              <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden max-h-52 overflow-y-auto">
                                <table className="w-full text-left border-collapse text-[10px]">
                                  <thead>
                                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-white/10">
                                      <th className="py-1.5 px-2">No</th>
                                      <th className="py-1.5 px-2">Judul Tugas</th>
                                      <th className="py-1.5 px-2">Status</th>
                                      <th className="py-1.5 px-2 text-right">Nilai</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                                    {detailTugas.daftar.map((item, idx) => (
                                      <tr key={item.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                                        <td className="py-1.5 px-2 text-slate-400">{idx + 1}</td>
                                        <td className="py-1.5 px-2 font-medium text-slate-800 dark:text-slate-200">
                                          <div className="flex items-center gap-1.5">
                                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                              item.tipe === "kuis"
                                                ? "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                                                : "bg-blue-100 text-[#004F9F] dark:bg-blue-950/50 dark:text-sky-300"
                                            }`}>
                                              {item.tipe === "kuis" ? "Kuis" : "Tugas"}
                                            </span>
                                            <span className="truncate max-w-[110px] sm:max-w-[150px]" title={item.judul}>
                                              {item.judul}
                                            </span>
                                          </div>
                                        </td>
                                        <td className="py-1.5 px-2">
                                          <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                                            item.status_pengumpulan === "dinilai"
                                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                              : item.status_pengumpulan === "menunggu"
                                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                              : item.status_pengumpulan === "revisi"
                                              ? "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                          }`}>
                                            {item.status_pengumpulan === "dinilai" ? "Dinilai" : item.status_pengumpulan === "menunggu" ? "Menunggu" : item.status_pengumpulan === "revisi" ? "Revisi" : "Belum Kumpul"}
                                          </span>
                                        </td>
                                        <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                                          {item.nilai_efektif != null ? item.nilai_efektif : (item.nilai != null ? item.nilai : 0)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="p-3 text-center text-slate-400 text-[10.5px] italic rounded-xl bg-slate-50 dark:bg-slate-800/40">
                                Tidak ada penugasan aktif selama periode magang (skor default 100%).
                              </div>
                            )}

                            <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/90 text-[10.5px] font-mono text-slate-700 dark:text-slate-300 flex items-center justify-between">
                              <span>Rata-rata: {detailTugas.total_nilai ?? 0} ÷ {detailTugas.total_tugas ?? 0} tugas</span>
                              <strong className="text-[#004F9F] dark:text-[#00A5EC]">= {skorTugas % 1 !== 0 ? skorTugas.toFixed(1) : skorTugas.toFixed(0)}%</strong>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4. Laporan Akhir */}
                  <div className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all flex flex-col h-fit ${
                    isDark ? "border-white/10 bg-[#161d2b]/90" : "border-slate-200/90 bg-white shadow-2xs"
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-extrabold">
                        <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <FileText className="w-4 h-4" />
                        </span>
                        <span>4. Laporan Akhir Magang</span>
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                        Verifikasi Mentor
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                          {skorLaporan}
                        </span>
                        <span className="text-sm font-bold text-slate-400">%</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${isLaporanAcc ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"}`}>
                        {isLaporanAcc ? "Indeks A • Disetujui" : "Indeks E • Belum Disetujui"}
                      </span>
                    </div>

                    {/* Progress Bar Meter */}
                    <div className="mt-2 w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${isLaporanAcc ? "bg-emerald-500 w-full" : "bg-slate-300 dark:bg-slate-700 w-0"}`}
                      />
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-white/5 space-y-2">
                      <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                        isLaporanAcc
                          ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40"
                          : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-white/10"
                      }`}>
                        <div>
                          <span className={`text-xs font-bold block ${isLaporanAcc ? "text-emerald-900 dark:text-emerald-200" : "text-slate-700 dark:text-slate-300"}`}>
                            {isLaporanAcc ? "Laporan Akhir Di-ACC Mentor" : "Status Persetujuan Laporan"}
                          </span>
                          <span className={`text-[10px] mt-0.5 block ${isLaporanAcc ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}`}>
                            {isLaporanAcc ? "Nilai 100% penuh diperhitungkan" : "Menunggu verifikasi ACC mentor pembimbing"}
                          </span>
                        </div>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
                          isLaporanAcc
                            ? "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/60 dark:text-emerald-200 dark:border-emerald-700"
                            : "bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600"
                        }`}>
                          {isLaporanAcc ? "ACC (100%)" : "Belum (0%)"}
                        </span>
                      </div>

                      {/* Accordion Detail Naskah Laporan */}
                      <button
                        type="button"
                        onClick={() => toggleCard("laporan")}
                        className="w-full py-1.5 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-400 transition-all cursor-pointer shadow-2xs hover:scale-100.5 active:scale-99"
                      >
                        <span className="flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{expandedCards.laporan ? "Sembunyikan Naskah Laporan" : "Lihat Berkas Naskah Laporan"}</span>
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ease-in-out ${expandedCards.laporan ? "rotate-180" : ""}`} />
                      </button>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateRows: expandedCards.laporan ? "1fr" : "0fr",
                          transition: "grid-template-rows 350ms cubic-bezier(0.4, 0, 0.2, 1), opacity 250ms ease-in-out",
                        }}
                        className={`grid transition-all duration-300 ease-in-out ${
                          expandedCards.laporan
                            ? "grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0 pointer-events-none"
                        }`}
                      >
                        <div className="overflow-hidden min-h-0">
                          <div className="mt-2 pt-2 border-t border-dashed border-slate-200 dark:border-white/10 text-[11px]">
                            {detailLaporan.file_laporan ? (
                              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]" title={detailLaporan.file_laporan}>
                                    {detailLaporan.file_laporan.split("/").pop()}
                                  </span>
                                  <a
                                    href={getFileUrl(detailLaporan.file_laporan)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-[#004F9F] text-white hover:bg-[#003B77] transition-colors shrink-0 shadow-xs"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Buka PDF</span>
                                  </a>
                                </div>
                              </div>
                            ) : (
                              <div className="p-3 text-center text-slate-400 text-[10.5px] italic rounded-xl bg-slate-50 dark:bg-slate-800/40">
                                Peserta belum mengunggah naskah laporan akhir magang ke sistem.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Catatan Evaluasi Mentor */}
              <div>
                <SectionTitle isDark={isDark}>Catatan Evaluasi Mentor</SectionTitle>
                <div className={`rounded-xl sm:rounded-2xl border p-2.5 sm:p-4 ${
                  isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200/80 bg-white"
                }`}>
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    <span className={`flex h-6 w-6 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg sm:rounded-xl ${
                      isDark ? "bg-[#00A5EC]/15 text-[#00A5EC]" : "bg-[#004F9F]/10 text-[#004F9F]"
                    }`}>
                      <MessageSquareQuote className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold text-[#0B1442] dark:text-slate-100">
                        <span>Catatan Mentor Pembimbing:</span>
                      </div>
                      {penilaian.catatan_mentor ? (
                        <p className="mt-1 text-[10px] sm:text-xs leading-relaxed italic text-slate-600 dark:text-slate-300">
                          "{penilaian.catatan_mentor}"
                        </p>
                      ) : (
                        <p className="mt-1 text-[10px] sm:text-xs italic text-slate-400">
                          Belum ada catatan evaluasi khusus dari mentor pembimbing.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Banner Catatan Informasi */}
              <div className={`flex items-center gap-2 sm:gap-2.5 rounded-lg sm:rounded-2xl border px-2.5 py-2 sm:px-3.5 sm:py-3 ${
                isDark
                  ? "border-[#00A5EC]/20 bg-[#00A5EC]/[0.05]"
                  : "border-[#004F9F]/15 bg-[#004F9F]/[0.04]"
              }`}>
                <span className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md sm:rounded-lg ${
                  isDark ? "bg-[#00A5EC]/20 text-[#00A5EC]" : "bg-[#004F9F]/10 text-[#004F9F]"
                }`}>
                  <Info className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </span>
                <p className={`text-[8.5px] sm:text-[11px] font-medium leading-relaxed ${
                  isDark ? "text-slate-300" : "text-slate-500"
                }`}>
                  Transkrip ini memuat rekapitulasi evaluasi nilai akhir magang peserta. Dokumen format PDF dapat diunduh untuk kebutuhan arsip dan administrasi.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer Modal */}
        <div className={`flex items-center justify-between gap-2 border-t px-3.5 py-2.5 sm:px-7 sm:py-4 shrink-0 ${
          isDark ? "border-white/10 bg-[#161b22]" : "border-slate-100 bg-white"
        }`}>
          <p className="hidden items-center gap-1.5 text-[10.5px] font-semibold text-slate-400 sm:flex">
            Tekan
            <kbd className={`rounded-md border px-1.5 py-0.5 font-sans text-[9.5px] font-bold ${
              isDark ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200 bg-slate-50 text-slate-500"
            }`}>
              Esc
            </kbd>
            untuk menutup
          </p>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 sm:px-4 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl border text-[10px] sm:text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer shadow-2xs hover:shadow-xs ${
                isDark
                  ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:border-white/20 hover:text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:border-slate-400 hover:text-slate-800"
              }`}
            >
              Tutup
            </button>

            {canManageSertifikat && isFinal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/admin/sertifikat?cari=${encodeURIComponent(peserta.nama || "")}`);
                }}
                className="group inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl border border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-300 text-[10px] sm:text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer shadow-2xs hover:shadow-xs"
                title="Buka halaman Kelola Sertifikat untuk peserta ini"
              >
                <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 dark:text-emerald-400 transition-transform duration-300 ease-out group-hover:scale-120 group-hover:rotate-12" />
                <span className="hidden sm:inline">Kelola Sertifikat</span>
                <span className="inline sm:hidden">Sertifikat</span>
              </button>
            )}

            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={downloadingPdf || !hasScore}
              className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl bg-gradient-to-r from-[#0B1442] via-[#101F5C] to-[#1E3A8A] px-3.5 py-1.5 sm:px-5 sm:py-2.5 text-[10px] sm:text-xs font-bold text-white shadow-md transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-300 ease-out group-hover:-translate-y-1 ${downloadingPdf ? "animate-bounce" : ""}`} />
              <span>
                {downloadingPdf ? (
                  "Menyiapkan PDF..."
                ) : (
                  <>
                    <span className="hidden sm:inline">Unduh Transkrip Nilai (PDF)</span>
                    <span className="inline sm:hidden">Unduh PDF</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RekapNilaiDetailModal;
