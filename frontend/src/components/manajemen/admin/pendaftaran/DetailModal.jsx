import { useState, useEffect, useRef } from "react";
import {
  X, CheckCircle2, XCircle, ShieldCheck, Loader2, Calendar, Briefcase,
  Info, BadgeCheck, ChevronDown, Landmark, Sparkles, Check, AlertTriangle,
  ArrowLeft, Users,
} from "lucide-react";
import { getFileUrl } from "../../../../utils/fileUrl";
import { getTeamMembersSorted, isAllDocsApproved } from "../../../../utils/checkAllDocsApproved";
import { getNextWeekdayStr, hitungDurasiMagangHari, addDaysStr } from "../../../../utils/dateValidation";
import { formatTanggalIndonesia } from "../../../../utils/formatTime";
import { confirmDialog, toastSuccess, toastError } from "../../../../utils/swal";
import { updateStatusPendaftaran, getAllBidang, getDetailPendaftaran } from "../../../../services/adminService";

const getInitials = (nama) => (nama || "?").split(" ").slice(0, 2).map((s) => s[0]).join("").toUpperCase();

const toDateInputValue = (isoStr) => {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatTanggalIndo = (isoStr) => {
  if (!isoStr) return "-";
  const match = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    const months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const monthName = months[parseInt(m, 10) - 1];
    if (monthName) {
      return `${parseInt(d, 10)} ${monthName} ${y}`;
    }
  }
  const d = new Date(isoStr);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  }
  return isoStr;
};

const rejectReasons = [
  { key: "kualifikasi", label: "Kualifikasi tidak sesuai" },
  { key: "kuota", label: "Kuota penuh" },
  { key: "dokumen", label: "Dokumen tidak valid" },
  { key: "lainnya", label: "Lainnya" },
];

const RadioCard = ({ checked, label, onSelect, isDark }) => (
  <button
    type="button"
    onClick={onSelect}
    className={`group flex items-center gap-2 rounded-lg sm:rounded-xl border px-3 py-2 text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5 active:scale-95 ${
      checked
        ? isDark
          ? "border-red-500/40 bg-red-500/[0.07] shadow-sm text-slate-100"
          : "border-red-300 bg-red-50/70 shadow-sm"
        : isDark
          ? "border-white/10 bg-white/5 text-slate-300 hover:border-red-500/20 hover:bg-red-500/[0.03] hover:shadow-sm"
          : "border-slate-200 bg-slate-50/70 hover:border-red-300/50 hover:bg-white hover:shadow-sm"
    }`}
  >
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
        checked
          ? "border-red-500 scale-110"
          : isDark
            ? "border-white/20 group-hover:border-red-500/50"
            : "border-slate-300 group-hover:border-red-300"
      }`}
    >
      <span className={`h-2 w-2 rounded-full bg-red-500 transition-transform duration-200 ${checked ? "scale-100" : "scale-0"}`} />
    </span>
    <span className={`text-xs font-bold ${isDark ? "text-slate-300" : "text-slate-700"}`}>{label}</span>
  </button>
);

// Dropdown kustom beranimasi untuk pilihan bidang
const BidangSelect = ({ value, onChange, options, isDark }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const activeOption = options.find((o) => o.value === value);
  const activeLabel = activeOption?.label || "Pilih Bidang";
  const activeIsUsulan = activeOption?.isUsulan || false;
  const activeIsPilihanPeserta = activeOption?.isPilihanPeserta || false;
  const activeIsPenuh = activeOption?.isPenuh || false;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex w-full items-center justify-between gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl border px-3 py-1.5 sm:py-2 text-xs font-semibold outline-none transition-all duration-200 cursor-pointer ${
          open
            ? isDark
              ? "border-[#00A5EC] bg-white/[0.07] ring-4 ring-[#00A5EC]/20 shadow-sm"
              : "border-[#004F9F] bg-white ring-4 ring-[#00A5EC]/15 shadow-sm"
            : activeIsPenuh
              ? isDark
                ? "border-red-500/40 bg-red-500/[0.07] text-slate-200 hover:border-red-400"
                : "border-red-300 bg-red-50/50 text-slate-700 hover:border-red-400"
              : activeIsUsulan
                ? isDark
                  ? "border-amber-500/40 bg-amber-500/[0.07] text-slate-200 hover:border-amber-400"
                  : "border-amber-300 bg-amber-50/50 text-slate-700 hover:border-amber-400"
                : isDark
                  ? "border-white/10 bg-white/5 text-slate-300 hover:border-white/20"
                  : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className={`truncate ${value ? (isDark ? "text-slate-100" : "text-slate-700") : "text-slate-400"}`}>{activeLabel}</span>
          {activeOption && activeOption.kuota > 0 && (
            <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
              activeIsPenuh
                ? "bg-red-100 text-red-700"
                : "bg-emerald-100 text-emerald-700"
            }`}>
              {activeIsPenuh ? `Penuh (${activeOption.jumlahPeserta}/${activeOption.kuota})` : `${activeOption.jumlahPeserta}/${activeOption.kuota}`}
            </span>
          )}
          {activeIsUsulan && (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-amber-700 animate-pulse">
              Usulan Peserta
            </span>
          )}
          {!activeIsUsulan && activeIsPilihanPeserta && (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-blue-700">
              Pilihan Peserta
            </span>
          )}
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-300 ${open ? "rotate-180 text-[#004F9F]" : ""}`} />
      </button>

      <div
        className={`absolute left-0 right-0 top-full mt-2 z-30 origin-top rounded-xl border overflow-hidden transition-all duration-200 ${
          open ? "opacity-100 scale-y-100 translate-y-0 pointer-events-auto" : "opacity-0 scale-y-95 -translate-y-1 pointer-events-none"
        } ${isDark ? "border-white/10 bg-[#161b22] shadow-2xl" : "border-slate-200 bg-white shadow-xl"}`}
      >
        <div className="max-h-56 overflow-y-auto py-1">
          {options.map((opt, i) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-xs font-semibold text-left transition-colors duration-150 cursor-pointer ${
                value === opt.value
                  ? isDark
                    ? "bg-white/[0.07] text-[#00A5EC]"
                    : "bg-blue-50 text-[#004F9F]"
                  : isDark
                    ? "text-slate-400 hover:bg-white/5"
                    : "text-slate-600 hover:bg-slate-50"
              }`}
              style={{ transitionDelay: open ? `${i * 25}ms` : "0ms" }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="truncate">{opt.label}</span>
                {opt.kuota > 0 && (
                  <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    opt.isPenuh
                      ? "bg-red-100 text-red-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}>
                    {opt.isPenuh ? `Penuh (${opt.jumlahPeserta}/${opt.kuota})` : `${opt.jumlahPeserta}/${opt.kuota}`}
                  </span>
                )}
                {opt.kuota === 0 && opt.jumlahPeserta > 0 && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[9px]">
                    {opt.jumlahPeserta} aktif
                  </span>
                )}
                {opt.isUsulan && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-amber-700 animate-pulse">
                    Usulan Peserta
                  </span>
                )}
                {!opt.isUsulan && opt.isPilihanPeserta && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-blue-700">
                    Pilihan Peserta
                  </span>
                )}
              </span>
              {value === opt.value && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const DetailModal = ({ pendaftaran, onClose, onUpdated, onReview, onTerimaSuccess, isDark }) => {
  const [detailData, setDetailData] = useState(pendaftaran);
  const teamMembers = getTeamMembersSorted(detailData);
  const isKelompok = teamMembers.length > 1;
  const seatNeeded = isKelompok ? teamMembers.length : 1;

  const docsAllApproved = isAllDocsApproved(detailData);
  const mode = pendaftaran?._initialTab === "tolak"
    ? "tolak"
    : pendaftaran?._initialTab === "terima"
      ? "terima"
      : docsAllApproved
        ? "terima"
        : "tolak";
  const isTolakMode = mode === "tolak";
  const [loading, setLoading] = useState(false);

  const [bidangOptions, setBidangOptions] = useState([]);
  const [selectedBidang, setSelectedBidang] = useState(pendaftaran.posisi_bidang || "");
  const originalMulai = toDateInputValue(pendaftaran.tanggal_mulai);
  const originalSelesai = toDateInputValue(pendaftaran.tanggal_selesai);
  const initialMinMulai = toDateInputValue(pendaftaran.min_tanggal_mulai_efektif) || getNextWeekdayStr();
  const [minMulaiAcc, setMinMulaiAcc] = useState(initialMinMulai);
  const [tanggalMulai, setTanggalMulai] = useState(() =>
    originalMulai && originalMulai >= initialMinMulai ? originalMulai : initialMinMulai
  );
  const [tanggalSelesai, setTanggalSelesai] = useState(originalSelesai);
  const [catatanAdmin, setCatatanAdmin] = useState("");

  const [alasanKey, setAlasanKey] = useState("");
  const [alasanLainnyaText, setAlasanLainnyaText] = useState("");
  const [catatanTambahan, setCatatanTambahan] = useState("");

  const isMahasiswa = detailData.kategori_pendaftar === "mahasiswa";
  const fotoUrl = getFileUrl(detailData.file_pas_foto);

  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      const [bidangRes, detailRes] = await Promise.allSettled([
        getAllBidang(),
        getDetailPendaftaran(pendaftaran.id),
      ]);

      if (bidangRes.status === "fulfilled") {
        const options = bidangRes.value?.data?.data || [];
        setBidangOptions(options);

        const normalize = (str) => (str || "").trim().toLowerCase();
        const match = options.find((b) => normalize(b.nama) === normalize(pendaftaran.posisi_bidang));
        if (match) {
          setSelectedBidang((prev) => (prev === pendaftaran.posisi_bidang ? match.nama : prev));
        }
      } else {
        setBidangOptions([]);
      }

      if (detailRes.status === "fulfilled") {
        const freshDetail = detailRes.value?.data?.data;
        if (freshDetail) {
          setDetailData(freshDetail);
        }
        const freshMinMulai = toDateInputValue(freshDetail?.min_tanggal_mulai_efektif);
        if (freshMinMulai) {
          setMinMulaiAcc(freshMinMulai);
          setTanggalMulai((prev) => {
            if (!prev || prev < freshMinMulai) return freshMinMulai;
            if (originalMulai >= freshMinMulai && prev === initialMinMulai) return originalMulai;
            return prev;
          });
        }
      }
    }, 0);
    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Normalisasi teks (trim + lowercase) supaya perbedaan spasi/huruf besar-kecil
  // tidak dianggap sebagai bidang yang berbeda saat membandingkan dengan daftar resmi.
  const normalize = (str) => (str || "").trim().toLowerCase();

  const isPengajuanSudahResmi = bidangOptions.some(
    (b) => normalize(b.nama) === normalize(pendaftaran.posisi_bidang)
  );

  const selectedBidangObj = bidangOptions.find((b) => normalize(b.nama) === normalize(selectedBidang));
  const computeBidangAvailability = (b) => {
    const terpesanTotal = Number(b.jumlah_terpesan ?? b.jumlah_peserta ?? 0);
    const isOriginWithQueuedSeats =
      ["menunggu", "revisi", "diterima"].includes(detailData.status_pendaftaran) &&
      normalize(b.nama) === normalize(detailData.posisi_bidang);
    const terpesanLain = isOriginWithQueuedSeats
      ? Math.max(0, terpesanTotal - seatNeeded)
      : terpesanTotal;
    const isPenuh =
      b.kuota > 0 &&
      terpesanLain + seatNeeded > b.kuota &&
      !(detailData.status_pendaftaran === "diterima" && normalize(b.nama) === normalize(detailData.posisi_bidang));
    return { terpesanTotal, terpesanLain, sisaLain: b.kuota > 0 ? Math.max(0, b.kuota - terpesanLain) : Infinity, isPenuh };
  };

  const selectedBidangAvail = selectedBidangObj ? computeBidangAvailability(selectedBidangObj) : null;
  const isSelectedBidangFull = Boolean(selectedBidangAvail?.isPenuh);

  const bidangSelectOptions = [
    ...(!isPengajuanSudahResmi && pendaftaran.posisi_bidang
      ? [{ value: pendaftaran.posisi_bidang, label: pendaftaran.posisi_bidang, kuota: 0, jumlahPeserta: 0, isPenuh: false, isUsulan: true, isPilihanPeserta: true }]
      : []),
    ...bidangOptions.map((b) => {
      const avail = computeBidangAvailability(b);
      return {
        value: b.nama,
        label: b.nama,
        kuota: b.kuota,
        jumlahPeserta: avail.terpesanTotal,
        isPenuh: avail.isPenuh,
        isUsulan: false,
        isPilihanPeserta: normalize(b.nama) === normalize(pendaftaran.posisi_bidang),
      };
    }),
  ];

  const wasMulaiAutoShifted = Boolean(originalMulai && minMulaiAcc && originalMulai < minMulaiAcc);
  const durasiAwal = hitungDurasiMagangHari(originalMulai, originalSelesai);
  const durasiEfektif = hitungDurasiMagangHari(tanggalMulai, tanggalSelesai);
  const isTanggalMulaiValid = Boolean(tanggalMulai && tanggalMulai >= minMulaiAcc);
  const isTanggalSelesaiValid = Boolean(tanggalSelesai && tanggalMulai && tanggalSelesai > tanggalMulai);
  const isPeriodeValid = isTanggalMulaiValid && isTanggalSelesaiValid;

  const handleTerima = async () => {
    if (!docsAllApproved) {
      toastError("Setujui seluruh berkas pendaftaran terlebih dahulu melalui Tinjau Berkas sebelum menerima pendaftar.");
      return;
    }
    if (!selectedBidang) {
      toastError("Pilih bidang penempatan terlebih dahulu.");
      return;
    }
    if (!isTanggalMulaiValid) {
      toastError(`Tanggal mulai masuk paling cepat pada hari kerja berikutnya (${formatTanggalIndonesia(minMulaiAcc, true)}).`);
      return;
    }
    if (!isTanggalSelesaiValid) {
      toastError("Tanggal selesai magang harus setelah tanggal mulai. Perpanjang tanggal selesai atau tolak pendaftaran bila periode telah habis.");
      return;
    }

    if (isSelectedBidangFull) {
      toastError(
        isKelompok
          ? `Kuota bidang ${selectedBidang} tidak mencukupi untuk tim berisi ${seatNeeded} orang (sisa kursi lain: ${selectedBidangAvail?.sisaLain ?? 0}).`
          : `Kuota bidang ${selectedBidang} sudah penuh (${selectedBidangAvail?.terpesanTotal ?? 0}/${selectedBidangObj?.kuota || 0} terpesan). Anda tidak dapat menerima pendaftaran ke bidang ini.`
      );
      return;
    }

    const result = await confirmDialog({
      title: isKelompok ? `Terima seluruh tim (${seatNeeded} orang)?` : "Terima pendaftaran ini?",
      text: isKelompok
        ? `Tim ${detailData?.kelompok?.kode_tim || ""} (${seatNeeded} orang, Ketua: ${pendaftaran.nama_lengkap}) akan ditempatkan di bidang ${selectedBidang} periode ${formatTanggalIndonesia(tanggalMulai, true)} s.d. ${formatTanggalIndonesia(tanggalSelesai, true)}. Akun tiap anggota diaktifkan otomatis dengan kata sandi ke email masing-masing.`
        : `${pendaftaran.nama_lengkap} akan ditempatkan di bidang ${selectedBidang} dengan periode ${formatTanggalIndonesia(tanggalMulai, true)} s.d. ${formatTanggalIndonesia(tanggalSelesai, true)}. Akun peserta akan aktif dan notifikasi dikirim ke email peserta.`,
      confirmText: isKelompok ? "Ya, Terima Tim" : "Ya, Terima",
      icon: "question",
    });
    if (!result.isConfirmed) return;

    setLoading(true);
    try {
      const res = await updateStatusPendaftaran(pendaftaran.id, {
        status_pendaftaran: "diterima",
        catatan_admin: catatanAdmin,
        posisi_bidang: selectedBidang,
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: tanggalSelesai,
      });
      const freshData = res?.data?.data || {
        ...detailData,
        status_pendaftaran: "diterima",
        catatan_admin: catatanAdmin,
        posisi_bidang: selectedBidang,
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: tanggalSelesai,
      };
      toastSuccess(
        isKelompok
          ? `Seluruh tim (${seatNeeded} peserta) berhasil diterima & akun masing-masing diaktifkan`
          : "Pendaftaran berhasil diterima & akun peserta otomatis aktif"
      );
      onUpdated();
      onClose();
      if (onTerimaSuccess) {
        onTerimaSuccess(freshData);
      }
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal memperbarui status.");
    } finally {
      setLoading(false);
    }
  };

  const handleTolak = async () => {
    if (!alasanKey) {
      toastError("Pilih alasan penolakan terlebih dahulu.");
      return;
    }
    if (alasanKey === "lainnya" && !alasanLainnyaText.trim()) {
      toastError("Isi alasan penolakan secara manual terlebih dahulu.");
      return;
    }

    const alasanLabel = alasanKey === "lainnya" ? alasanLainnyaText.trim() : rejectReasons.find((r) => r.key === alasanKey)?.label || "";
    const composedNote = catatanTambahan.trim() ? `${alasanLabel}: ${catatanTambahan.trim()}` : alasanLabel;

    const result = await confirmDialog({
      title: "Tolak pendaftaran ini?",
      text: `Peserta akan menerima notifikasi alasan penolakan. Tindakan ini tidak dapat dibatalkan.`,
      confirmText: "Ya, Tolak",
      icon: "warning",
      danger: true,
    });
    if (!result.isConfirmed) return;

    setLoading(true);
    try {
      await updateStatusPendaftaran(pendaftaran.id, {
        status_pendaftaran: "ditolak",
        catatan_admin: composedNote,
      });
      toastSuccess("Pendaftaran berhasil ditolak");
      onUpdated();
      onClose();
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal memperbarui status.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-md p-4" onClick={onClose}>
      <div
        className={`w-full max-w-3xl max-h-[92vh] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-[modalFadeUp_0.3s_ease-out] ${
          isDark ? "bg-[#161b22] border border-white/10" : "bg-white"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`relative overflow-hidden px-4 sm:px-6 py-3.5 sm:py-4.5 shrink-0 ${
            isTolakMode
              ? "bg-gradient-to-br from-rose-950 via-red-900 to-red-700"
              : "bg-gradient-to-br from-[#0B1442] via-[#101F5C] to-[#1E3A8A]"
          }`}
        >
          <div
            className={`absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl pointer-events-none ${
              isTolakMode ? "bg-rose-400/20" : "bg-[#00A5EC]/20"
            }`}
          />
          <div className="absolute left-1/3 -bottom-16 h-32 w-32 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          {isTolakMode ? (
            <XCircle className="absolute right-20 top-1/2 -translate-y-1/2 w-28 h-28 opacity-[0.09] text-rose-200 pointer-events-none rotate-6" strokeWidth={1} />
          ) : (
            <ShieldCheck className="absolute right-20 top-1/2 -translate-y-1/2 w-28 h-28 opacity-[0.08] text-sky-300 pointer-events-none rotate-6" strokeWidth={1} />
          )}

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/15 backdrop-blur-md shadow-lg">
                {isTolakMode ? (
                  <XCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white" />
                ) : (
                  <ShieldCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white" />
                )}
              </span>
              <div>
                <div
                  className={`inline-flex items-center gap-1.5 text-[7.5px] sm:text-[8.5px] font-bold uppercase tracking-widest mb-0.5 bg-white/5 border border-white/10 rounded-full px-2 py-0.5 ${
                    isTolakMode ? "text-rose-200" : "text-[#00A5EC]"
                  }`}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  {isTolakMode ? "Konfirmasi Penolakan" : "Konfirmasi Penerimaan"}
                </div>
                <h3 className="text-sm sm:text-base font-black text-white leading-tight">
                  {isTolakMode ? "Tolak Pendaftaran Magang" : "Terima Pendaftar Magang"}
                </h3>
                <p className="text-[9.5px] sm:text-[11px] text-white/70 mt-0.5">
                  {isTolakMode
                    ? "Pilih alasan penolakan yang akan dikirimkan kepada pendaftar"
                    : "Tentukan penempatan bidang dan konfirmasi penerimaan pendaftar"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={onClose} className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 hover:rotate-90 transition-all duration-300 cursor-pointer shrink-0">
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3.5 sm:py-5 space-y-3 sm:space-y-4">
          {/* Applicant card */}
          <div className={`flex items-center gap-2.5 sm:gap-3.5 rounded-xl border p-2.5 sm:p-3 shadow-sm ${
            isDark ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-gradient-to-r from-slate-50 to-white"
          }`}>
            <div className="relative shrink-0">
              {fotoUrl ? (
                <img src={fotoUrl} alt={pendaftaran.nama_lengkap} className="h-9 w-9 sm:h-11 sm:w-11 rounded-full object-cover border-2 border-white shadow-md ring-2 ring-slate-200" />
              ) : (
                <span className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-white text-xs font-black shadow-md">
                  {getInitials(pendaftaran.nama_lengkap)}
                </span>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-full bg-[#004F9F] text-white ring-2 ring-white">
                <BadgeCheck className="w-2 h-2 sm:w-2.5 sm:h-2.5" />
              </span>
            </div>
            <div className="min-w-0 flex-1 text-left">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className={`text-xs sm:text-sm font-black truncate ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>{pendaftaran.nama_lengkap}</p>
                {isKelompok && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 dark:bg-sky-500/20 text-[#004F9F] dark:text-sky-300 px-2 py-0.5 text-[9px] font-black uppercase">
                    <Users className="w-2.5 h-2.5" />
                    Tim · {seatNeeded} Orang
                  </span>
                )}
              </div>
              <p className={`text-[9.5px] sm:text-[11px] truncate flex items-center gap-1 mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                <Landmark className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                {isMahasiswa ? pendaftaran.asal_kampus : pendaftaran.asal_sekolah}
                {(isMahasiswa ? pendaftaran.program_studi : pendaftaran.jurusan_sekolah) && (
                  <> &middot; {isMahasiswa ? pendaftaran.program_studi : pendaftaran.jurusan_sekolah}</>
                )}
              </p>
            </div>
            <div className="shrink-0 flex flex-col items-end gap-1">
              <span className={`inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-bold ${
                isDark ? "bg-white/5 text-slate-300 border border-white/10" : "bg-blue-50 text-blue-700"
              }`}>
                <Briefcase className="w-2.5 h-2.5" />
                {pendaftaran.posisi_bidang || "Belum diisi"}
              </span>
              {pendaftaran.posisi_bidang && !isPengajuanSudahResmi && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[7.5px] sm:text-[8.5px] font-black uppercase tracking-wide text-amber-700 animate-pulse">
                  Usulan Peserta
                </span>
              )}
            </div>
          </div>

          {isKelompok && (
            <div className={`rounded-xl border p-3 text-left ${isDark ? "border-white/10 bg-white/[0.02]" : "border-slate-200/80 bg-slate-50/70"}`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-[10px] font-black uppercase tracking-wider ${isDark ? "text-sky-400" : "text-[#004F9F]"}`}>
                  Anggota Tim {detailData?.kelompok?.kode_tim || ""}
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  {isTolakMode ? "Ditolak bersama" : "Diterima bersama & aktif via email masing-masing"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {teamMembers.map((m) => {
                  const isKetua = m.peran_kelompok === "ketua" || m.urutan_anggota === 1;
                  return (
                    <span
                      key={m.id}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-bold ${
                        isDark ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span className="text-[9px] font-black uppercase text-[#004F9F] dark:text-[#00A5EC]">
                        {isKetua ? "Ketua" : `A${m.urutan_anggota}`}
                      </span>
                      <span>· {m.nama_lengkap}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== MODE: TERIMA (tanpa tab switching agar tidak rancu) ===== */}
          {!isTolakMode && (
            <div key="terima" className="space-y-3 sm:space-y-3.5">
              {!docsAllApproved && (
                <div className={`flex items-start gap-2.5 rounded-xl border p-2.5 sm:p-3 text-left ${
                  isDark
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}>
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                  <div className="text-[10.5px] sm:text-[11.5px] leading-relaxed">
                    <p className="font-bold">Semua berkas wajib disetujui untuk menerima pendaftaran.</p>
                    <p className="opacity-85 mt-0.5">
                      Klik tombol <b>Kembali ke Tinjau</b> untuk memeriksa dan menyetujui dokumen terlebih dahulu.
                    </p>
                  </div>
                </div>
              )}
              <div className="animate-[fadeslide_0.3s_ease-out] text-left" style={{ animationDelay: "0ms", animationFillMode: "backwards" }}>
                <label className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  <Briefcase className="w-3 h-3" />
                  Penempatan Bidang
                </label>
                <BidangSelect value={selectedBidang} onChange={setSelectedBidang} options={bidangSelectOptions} isDark={isDark} />
                {isSelectedBidangFull && (
                  <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50/90 p-2 text-[10.5px] text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                    <AlertTriangle className="w-3 h-3 shrink-0 text-red-600 mt-0.5" />
                    <div className="leading-tight">
                      <span className="font-bold">Kuota Bidang Tidak Cukup:</span>{" "}
                      {isKelompok
                        ? `Tim butuh ${seatNeeded} kursi, sisa tersedia ${selectedBidangAvail?.sisaLain ?? 0} kursi (${selectedBidangAvail?.terpesanTotal ?? 0}/${selectedBidangObj?.kuota || 0} terpesan).`
                        : `(${selectedBidangAvail?.terpesanTotal ?? 0}/${selectedBidangObj?.kuota || 0} terpesan).`}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="animate-[fadeslide_0.3s_ease-out] text-left" style={{ animationDelay: "40ms", animationFillMode: "backwards" }}>
                  <label className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1 leading-tight">
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span>Tanggal Mulai Efektif</span>
                  </label>
                  <input
                    type="date"
                    min={minMulaiAcc}
                    value={tanggalMulai}
                    onChange={(e) => setTanggalMulai(e.target.value)}
                    className={`w-full rounded-lg sm:rounded-xl border px-3 py-1.5 sm:py-2 text-xs font-semibold outline-none transition-all duration-200 ${
                      isDark
                        ? "border-white/10 bg-white/5 text-slate-200 hover:border-white/20 focus:border-[#00A5EC] focus:ring-2 focus:ring-[#00A5EC]/20"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white focus:border-[#004F9F] focus:bg-white focus:ring-2 focus:ring-[#00A5EC]/15"
                    }`}
                  />
                  <p className="mt-1 text-[9.5px] text-slate-400">
                    Min. hari kerja berikutnya ({formatTanggalIndonesia(minMulaiAcc, true)})
                  </p>
                </div>

                <div className="animate-[fadeslide_0.3s_ease-out] text-left" style={{ animationDelay: "70ms", animationFillMode: "backwards" }}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-400 leading-tight">
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>Tanggal Selesai</span>
                    </label>
                    {tanggalSelesai !== originalSelesai && originalSelesai && (
                      <button
                        type="button"
                        onClick={() => setTanggalSelesai(originalSelesai)}
                        className="text-[9.5px] font-bold text-[#004F9F] dark:text-[#00A5EC] hover:underline cursor-pointer"
                      >
                        Reset ke pengajuan
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    min={addDaysStr(tanggalMulai || minMulaiAcc, 1)}
                    value={tanggalSelesai}
                    onChange={(e) => setTanggalSelesai(e.target.value)}
                    className={`w-full rounded-lg sm:rounded-xl border px-3 py-1.5 sm:py-2 text-xs font-semibold outline-none transition-all duration-200 ${
                      isDark
                        ? "border-white/10 bg-white/5 text-slate-200 hover:border-white/20 focus:border-[#00A5EC] focus:ring-2 focus:ring-[#00A5EC]/20"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white focus:border-[#004F9F] focus:bg-white focus:ring-2 focus:ring-[#00A5EC]/15"
                    }`}
                  />
                  <p className="mt-1 text-[9.5px] text-slate-400">
                    Default sesuai pengajuan pendaftar ({formatTanggalIndo(originalSelesai)})
                  </p>
                </div>
              </div>

              {wasMulaiAutoShifted && isTanggalSelesaiValid && (
                <div className={`flex items-start gap-2 rounded-xl border p-2.5 text-left text-[10.5px] sm:text-[11px] leading-relaxed ${
                  isDark
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}>
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Jadwal mulai disesuaikan karena tanggal pengajuan ({formatTanggalIndo(originalMulai)}) sudah lewat atau jatuh hari ini.
                    </p>
                    <p className="opacity-85 mt-0.5">
                      Peserta dihitung diterima hari ini dan mulai masuk kerja pada <b>{formatTanggalIndo(tanggalMulai)}</b>. Tanggal selesai secara default tetap mengikuti pengajuan pendaftar dan dapat disesuaikan manual bila diperlukan.
                    </p>
                  </div>
                </div>
              )}

              {!isTanggalSelesaiValid ? (
                <div className={`flex items-start gap-2 rounded-xl border p-2.5 text-left text-[10.5px] sm:text-[11px] leading-relaxed ${
                  isDark
                    ? "border-red-500/35 bg-red-500/10 text-red-200"
                    : "border-red-200 bg-red-50 text-red-900"
                }`}>
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                  <div>
                    <p className="font-bold">Periode pengajuan sudah berakhir sebelum tanggal mulai efektif.</p>
                    <p className="opacity-85 mt-0.5">
                      Sesuaikan Tanggal Selesai di atas bila ada penyesuaian periode, atau klik <b>Kembali ke Tinjau</b> untuk menolak pendaftaran ini.
                    </p>
                  </div>
                </div>
              ) : durasiEfektif && (
                <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[10.5px] sm:text-[11px] font-semibold ${
                  durasiEfektif < 30
                    ? isDark
                      ? "border-amber-500/25 bg-amber-500/10 text-amber-300"
                      : "border-amber-200 bg-amber-50/70 text-amber-800"
                    : isDark
                      ? "border-white/10 bg-white/[0.03] text-slate-300"
                      : "border-slate-200 bg-slate-50/80 text-slate-600"
                }`}>
                  <span>
                    Durasi efektif: <b className="tabular-nums">{durasiEfektif} hari kalender</b>
                    {durasiAwal && durasiEfektif !== durasiAwal ? ` (pengajuan awal ${durasiAwal} hari)` : ""}
                  </span>
                  <span className="shrink-0 text-[10px] opacity-85">
                    Presensi &amp; nilai dihitung dari {formatTanggalIndonesia(tanggalMulai)}
                  </span>
                </div>
              )}

              <div className="animate-[fadeslide_0.3s_ease-out] text-left" style={{ animationDelay: "120ms", animationFillMode: "backwards" }}>
                <label className="text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1 block">Catatan Admin</label>
                <textarea
                  value={catatanAdmin}
                  onChange={(e) => setCatatanAdmin(e.target.value)}
                  placeholder="Tambahkan catatan internal atau instruksi khusus..."
                  rows={2}
                  className={`w-full rounded-lg sm:rounded-xl border px-3 py-1.5 sm:py-2 text-xs font-medium outline-none transition-all duration-200 ${
                    isDark
                      ? "border-white/10 bg-white/5 text-slate-300 placeholder-slate-500 hover:border-white/20 focus:border-[#00A5EC] focus:bg-white/[0.07] focus:ring-2 focus:ring-[#00A5EC]/20"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 placeholder-slate-300 hover:border-slate-300 hover:bg-white focus:border-[#004F9F] focus:bg-white focus:ring-2 focus:ring-[#00A5EC]/15"
                  }`}
                />
              </div>

              <div
                className="group relative overflow-hidden flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#0B1442] via-[#12307a] to-[#004F9F] p-2.5 sm:p-3 shadow-sm transition-all duration-300 hover:shadow-md animate-[fadeslide_0.3s_ease-out]"
                style={{ animationDelay: "180ms", animationFillMode: "backwards" }}
              >
                <div className="absolute -right-6 -top-6 h-16 w-16 rounded-full bg-[#00A5EC]/20 blur-xl transition-all duration-300 group-hover:scale-125" />
                <span className="relative flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15 backdrop-blur-md text-[#00A5EC] transition-transform duration-300 group-hover:scale-110">
                  <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
                <p className="relative text-[10.5px] sm:text-[11.5px] leading-relaxed text-white/85 text-left">
                  <span className="font-bold text-white">Otomatis diproses.</span> Status pendaftar akan diperbarui dan sistem akan mengirimkan notifikasi sesuai hasil verifikasi.
                </p>
              </div>
            </div>
          )}

          {/* ===== MODE: TOLAK ===== */}
          {isTolakMode && (
            <div key="tolak" className="space-y-3 sm:space-y-3.5">
              <div className="animate-[fadeslide_0.3s_ease-out] text-left" style={{ animationDelay: "0ms", animationFillMode: "backwards" }}>
                <label className="text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 block">Alasan Penolakan</label>
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  {rejectReasons.map((r) => (
                    <RadioCard
                      key={r.key}
                      label={r.label}
                      checked={alasanKey === r.key}
                      onSelect={() => setAlasanKey((prev) => (prev === r.key ? "" : r.key))}
                      isDark={isDark}
                    />
                  ))}
                </div>

                {/* Input manual — muncul hanya kalau "Lainnya" dipilih */}
                <div
                  className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                  style={{ gridTemplateRows: alasanKey === "lainnya" ? "1fr" : "0fr" }}
                >
                  <div className="overflow-hidden">
                    <div className="pt-2">
                      <input
                        type="text"
                        value={alasanLainnyaText}
                        onChange={(e) => setAlasanLainnyaText(e.target.value)}
                        placeholder="Tuliskan alasan penolakan secara manual..."
                        className={`w-full rounded-lg sm:rounded-xl border px-3 py-1.5 sm:py-2 text-xs font-medium outline-none transition-all duration-200 ${
                          isDark
                            ? "border-red-500/40 bg-red-500/[0.05] text-slate-300 placeholder-slate-500 hover:border-red-500/50 focus:border-red-400 focus:bg-white/[0.07] focus:ring-2 focus:ring-red-500/10"
                            : "border-red-200 bg-red-50/40 text-slate-700 placeholder-slate-300 hover:border-red-350 focus:border-red-400 focus:bg-white focus:ring-2 focus:ring-red-100"
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="animate-[fadeslide_0.3s_ease-out] text-left" style={{ animationDelay: "80ms", animationFillMode: "backwards" }}>
                <label className="text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1 block">Catatan Tambahan</label>
                <textarea
                  value={catatanTambahan}
                  onChange={(e) => setCatatanTambahan(e.target.value)}
                  placeholder="Berikan detail alasan penolakan atau feedback untuk peserta..."
                  rows={2}
                  className={`w-full rounded-lg sm:rounded-xl border px-3 py-1.5 sm:py-2 text-xs font-medium outline-none transition-all duration-200 ${
                    isDark
                      ? "border-red-500/40 bg-red-500/[0.05] text-slate-300 placeholder-slate-500 hover:border-red-500/50 focus:border-red-400 focus:bg-white/[0.07] focus:ring-2 focus:ring-red-500/10"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 placeholder-slate-355 hover:border-red-300 focus:border-red-400 focus:bg-white focus:ring-2 focus:ring-red-100"
                  }`}
                />
              </div>

              <div
                className="group relative overflow-hidden flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-red-700 via-red-600 to-red-500 p-2.5 sm:p-3 shadow-sm transition-all duration-300 hover:shadow-md animate-[fadeslide_0.3s_ease-out]"
                style={{ animationDelay: "160ms", animationFillMode: "backwards" }}
              >
                <div className="absolute -right-6 -top-6 h-16 w-16 rounded-full bg-white/10 blur-xl transition-all duration-300 group-hover:scale-125" />
                <span className="relative flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15 backdrop-blur-md text-white transition-transform duration-300 group-hover:scale-110">
                  <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
                <p className="relative text-[10.5px] sm:text-[11.5px] leading-relaxed text-white/90 text-left">
                  <span className="font-bold text-white">Tindakan permanen.</span> Status pendaftar akan diubah menjadi "Ditolak" dan sistem akan mengirimkan notifikasi kepada peserta.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`flex items-center gap-2 sm:gap-2.5 border-t px-4 sm:px-6 py-2.5 sm:py-3.5 shrink-0 ${
          isDark ? "border-white/5 bg-[#1a202c]/30" : "border-slate-100 bg-slate-50/50"
        }`}>
          <button
            onClick={onClose}
            className={`flex-1 rounded-lg sm:rounded-xl border py-1.5 sm:py-2 text-xs font-bold transition-all duration-200 hover:shadow-sm hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
              isDark
                ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:border-white/20"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300"
            }`}
          >
            Batalkan
          </button>
          {onReview && (
            <button
              type="button"
              onClick={() => onReview(pendaftaran)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl border py-1.5 sm:py-2 text-xs font-bold transition-all duration-200 hover:shadow-sm hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
                isDark
                  ? "border-[#00A5EC]/30 bg-[#00A5EC]/10 text-[#00A5EC] hover:bg-[#00A5EC]/20 hover:border-[#00A5EC]/50"
                  : "border-[#004F9F]/20 bg-[#004F9F]/5 text-[#004F9F] hover:bg-[#004F9F]/10 hover:border-[#004F9F]/30"
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Tinjau</span>
            </button>
          )}
          {!isTolakMode ? (
              <button
                onClick={handleTerima}
                disabled={loading || isSelectedBidangFull || !docsAllApproved || !isPeriodeValid}
                title={
                  !docsAllApproved
                    ? "Semua berkas harus disetujui terlebih dahulu"
                    : !isPeriodeValid
                      ? "Periode tanggal mulai/selesai belum valid"
                      : isSelectedBidangFull
                        ? `Kuota bidang ${selectedBidang} tidak mencukupi`
                        : undefined
                }
                className="group flex-[1.4] inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] py-1.5 sm:py-2 text-xs font-bold text-white shadow-md transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 hover:from-[#101F5C] hover:to-[#004F9F] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 cursor-pointer"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110" />}
                {isKelompok ? `Terima Tim (${seatNeeded} Orang)` : "Terima Pendaftar"}
              </button>
          ) : (
            <button
              onClick={handleTolak}
              disabled={loading}
              className="group flex-[1.4] inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl bg-gradient-to-r from-red-600 to-red-700 py-1.5 sm:py-2 text-xs font-bold text-white shadow-md transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 hover:from-red-700 hover:to-red-800 active:scale-95 disabled:opacity-60 disabled:hover:translate-y-0 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110" />}
              Tolak Pendaftaran
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default DetailModal;