import { useEffect, useMemo, useRef, useState } from "react";
import {
  X, Award, Hash, CalendarDays, LayoutTemplate, Building2,
  GraduationCap, Sparkles, Info, CheckCircle2, Clock3, Download,
  Eye, Save, Check, ChevronDown, Loader2, Star,
  ZoomIn, ZoomOut, RotateCcw
} from "lucide-react";
import TemplatePreview from "./TemplatePreview";
import {
  getAllTemplateSertifikat,
  getPengaturanSertifikat,
} from "../../../../services/adminService";
import { exportSertifikatPdf } from "../../../../utils/exportSertifikatPdf";
import { getFileUrl } from "../../../../utils/fileUrl";
import { toastError, toastSuccess } from "../../../../utils/swal";

const BULAN_FULL = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const BULAN_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const hariIni = () => new Date().toISOString().slice(0, 10);
const tglInput = (v) => (v ? String(v).slice(0, 10) : "");

const fmtLong = (str) => {
  if (!str) return "";
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  return `${d.getDate()} ${BULAN_FULL[d.getMonth()]} ${d.getFullYear()}`;
};

const fmtShort = (str) => {
  if (!str) return "";
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  return `${d.getDate()} ${BULAN_SHORT[d.getMonth()]} ${d.getFullYear()}`;
};

const fmtTglBadge = (nilai) => {
  if (!nilai) return "-";
  const d = new Date(nilai);
  if (Number.isNaN(d.getTime())) return String(nilai).slice(0, 10);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

const getInisial = (nama) => {
  if (!nama) return "?";
  const parts = String(nama).trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
};

/* Avatar peserta di header */
const PesertaAvatarModal = ({ nama, foto }) => {
  const [error, setError] = useState(false);
  const url = foto ? getFileUrl(foto) : null;

  return (
    <span className="relative shrink-0">
      {url && !error ? (
        <img
          src={url}
          alt={nama}
          onError={() => setError(true)}
          className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl border border-white/20 object-cover shadow-lg"
        />
      ) : (
        <span className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl sm:rounded-2xl border border-white/20 bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-[11px] sm:text-[13px] font-black text-white shadow-lg">
          {getInisial(nama)}
        </span>
      )}
      <span className="pointer-events-none absolute -inset-0.5 sm:-inset-1 animate-pulse rounded-xl sm:rounded-2xl border-2 border-[#00A5EC]/30" />
    </span>
  );
};

/* Judul seksi dengan garis aksen */
const SectionTitle = ({ icon: Icon, children, isDark }) => (
  <div className="mb-2 sm:mb-2.5 flex items-center gap-1.5 sm:gap-2">
    <span className="h-3 sm:h-3.5 w-1 rounded-full bg-gradient-to-b from-[#00A5EC] to-[#004F9F]" />
    {Icon && <Icon className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${isDark ? "text-[#00A5EC]" : "text-[#004F9F]"}`} />}
    <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{children}</p>
    <span className={`h-px flex-1 bg-gradient-to-r ${isDark ? "from-white/10 to-transparent" : "from-slate-200 to-transparent"}`} />
  </div>
);

const getInputClass = (isDark) =>
  `w-full rounded-lg sm:rounded-xl border px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 text-[11px] sm:text-xs font-semibold outline-none transition-all duration-200 ${
    isDark
      ? "border-white/10 bg-white/5 text-slate-200 placeholder-slate-500 focus:border-[#00A5EC] focus:ring-4 focus:ring-[#00A5EC]/20"
      : "border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-[#004F9F] focus:ring-4 focus:ring-[#00A5EC]/15"
  }`;

/* Satu kolom isian ber-ring */
const Field = ({ icon: Icon, label, wajib, children, hint, delay = 0, isDark }) => (
  <div
    className={`group rounded-xl sm:rounded-2xl border px-2.5 py-2 sm:px-3.5 sm:py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
      isDark
        ? "border-white/10 bg-white/[0.02] hover:border-[#00A5EC]/25"
        : "border-slate-200/80 bg-white hover:border-[#004F9F]/25 hover:shadow-sm"
    }`}
    style={{ animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
  >
    <div className="mb-1 sm:mb-1.5 flex items-center gap-1.5 sm:gap-2">
      {Icon && (
        <span
          className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md sm:rounded-lg transition-all duration-300 ${
            isDark
              ? "bg-white/5 text-slate-400 group-hover:bg-[#00A5EC]/10 group-hover:text-[#00A5EC]"
              : "bg-slate-100 text-slate-500 group-hover:bg-[#004F9F]/10 group-hover:text-[#004F9F]"
          }`}
        >
          <Icon className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
        </span>
      )}
      <label className="text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
        {label} {wajib && <span className="text-rose-500">*</span>}
      </label>
    </div>
    {children}
    {hint && <p className="mt-1 sm:mt-1.5 text-[8.5px] sm:text-[10px] leading-relaxed text-slate-400">{hint}</p>}
  </div>
);

/* Dropdown custom beranimasi */
const PilihanRapi = ({ value, onChange, opsi = [], kosong = "Pilih...", isDark }) => {
  const [buka, setBuka] = useState(false);
  const kotak = useRef(null);

  useEffect(() => {
    if (!buka) return undefined;
    const klikLuar = (e) => {
      if (kotak.current && !kotak.current.contains(e.target)) setBuka(false);
    };
    const tekanEsc = (e) => e.key === "Escape" && setBuka(false);
    document.addEventListener("mousedown", klikLuar);
    document.addEventListener("keydown", tekanEsc);
    return () => {
      document.removeEventListener("mousedown", klikLuar);
      document.removeEventListener("keydown", tekanEsc);
    };
  }, [buka]);

  const terpilih = opsi.find((o) => String(o.nilai) === String(value));

  return (
    <div ref={kotak} className="relative w-full">
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg sm:rounded-xl border px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 text-left text-[11px] sm:text-xs font-semibold outline-none transition-all duration-200 ${
          isDark
            ? "border-white/10 bg-white/5 text-slate-200 hover:border-[#00A5EC]/40 focus:border-[#00A5EC] focus:ring-4 focus:ring-[#00A5EC]/20"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 focus:border-[#004F9F] focus:ring-4 focus:ring-[#00A5EC]/15"
        }`}
      >
        <span className="truncate">{terpilih ? terpilih.label : kosong}</span>
        <ChevronDown className={`h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${buka ? "rotate-180" : ""}`} />
      </button>

      {buka && (
        <div
          className={`absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border p-1 shadow-xl animate-[fadeslide_0.15s_ease-out] ${
            isDark ? "border-white/10 bg-[#1e2632] text-slate-200" : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          {opsi.length === 0 ? (
            <p className="px-3 py-2 text-center text-[11px] text-slate-400">Tidak ada template tersedia</p>
          ) : (
            opsi.map((o) => {
              const aktif = String(o.nilai) === String(value);
              return (
                <button
                  key={o.nilai}
                  type="button"
                  onClick={() => {
                    setBuka(false);
                    onChange?.({ target: { value: o.nilai } });
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 text-left text-[11px] sm:text-[12px] font-bold transition-all duration-150 ${
                    aktif
                      ? isDark
                        ? "bg-[#00A5EC] text-white"
                        : "bg-gradient-to-r from-[#004F9F] to-[#00A5EC] text-white"
                      : isDark
                        ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#004F9F]"
                  }`}
                >
                  <span className="truncate">{o.label}</span>
                  {aktif && <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Modal tunggal penerbitan / perbaikan sertifikat magang.
 * Desain split 2 kolom: Form isian di sisi kiri dan Pratinjau Sertifikat visual di sisi kanan.
 */
const SertifikatFormModal = ({ peserta, initialData, onClose, onSubmit, isDark = false }) => {
  const isEdit = Boolean(initialData);
  const sudahTerbit = Boolean(initialData?.nomor_sertifikat && initialData.nomor_sertifikat !== "-");

  const [form, setForm] = useState({
    nomor_sertifikat: initialData?.nomor_sertifikat || "",
    tanggal_terbit: tglInput(initialData?.tanggal_terbit) || hariIni(),
  });
  const [loading, setLoading] = useState(false);
  const [unduhing, setUnduhing] = useState(false);
  const [daftarTemplate, setDaftarTemplate] = useState([]);
  const [idTemplate, setIdTemplate] = useState("");
  const [loadingTpl, setLoadingTpl] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [zoom, setZoom] = useState(1);

  // Responsive state tracking
  const [isMobile, setIsMobile] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Ambil template sertifikat yang tersedia dan template aktif
  useEffect(() => {
    let cancelled = false;
    const fetchTemplates = async () => {
      try {
        const [resAll, resAktif] = await Promise.allSettled([
          getAllTemplateSertifikat(),
          getPengaturanSertifikat(),
        ]);
        if (cancelled) return;

        let list = [];
        if (resAll.status === "fulfilled") {
          list = resAll.value?.data?.data || [];
        }

        let defaultTpl = null;
        if (resAktif.status === "fulfilled") {
          defaultTpl = resAktif.value?.data?.data || null;
        }

        if (defaultTpl && !list.some((t) => t.id === defaultTpl.id)) {
          list = [defaultTpl, ...list];
        }

        setDaftarTemplate(list);
        const chosenId = defaultTpl?.id || list[0]?.id || "";
        setIdTemplate(chosenId ? String(chosenId) : "");
      } catch (err) {
        console.warn("Gagal memuat template sertifikat:", err);
      } finally {
        if (!cancelled) setLoadingTpl(false);
      }
    };

    fetchTemplates();
    return () => { cancelled = true; };
  }, []);

  const activeTemplate = useMemo(() => {
    if (!idTemplate) return daftarTemplate[0] || null;
    return daftarTemplate.find((t) => String(t.id) === String(idTemplate)) || daftarTemplate[0] || null;
  }, [idTemplate, daftarTemplate]);

  const pendaftaran = useMemo(() => peserta?.pendaftaran || {}, [peserta?.pendaftaran]);
  const isMhs = pendaftaran.kategori_pendaftar === "mahasiswa";

  const predikatTerpilih =
    initialData?.predikat ||
    peserta?.penilaian?.predikat_akhir ||
    (peserta?.penilaian?.nilai_akhir_angka >= 85
      ? "Sangat Baik"
      : peserta?.penilaian?.nilai_akhir_angka >= 75
      ? "Baik"
      : peserta?.penilaian?.nilai_akhir_angka >= 65
      ? "Cukup"
      : "Sangat Memuaskan");

  const isNilaiFinal = Boolean(peserta?.siap_terbit || peserta?.penilaian?.status_penilaian === "final");

  // Nilai dinamis real-time untuk TemplatePreview
  const previewValues = useMemo(() => {
    return {
      nomor: form.nomor_sertifikat || "400.14.5.4/.../405.20/2026",
      nama: peserta?.nama || pendaftaran.nama_lengkap || "Nama Peserta",
      tempat_tgl_lahir: [pendaftaran.tempat_lahir, fmtLong(pendaftaran.tanggal_lahir)].filter(Boolean).join(", ") || "Ponorogo, -",
      fakultas_jurusan: isMhs
        ? [pendaftaran.fakultas, pendaftaran.program_studi].filter(Boolean).join(" / ") || "-"
        : (pendaftaran.jurusan_sekolah || "-"),
      nim_nisn: isMhs ? (pendaftaran.npm_nim || "-") : (pendaftaran.nisn || "-"),
      institusi: peserta?.institusi || (isMhs ? pendaftaran.asal_kampus : pendaftaran.asal_sekolah) || "-",
      periode: `${fmtShort(peserta?.tanggal_mulai)} – ${fmtShort(peserta?.tanggal_selesai)}`,
      predikat: predikatTerpilih,
      tempat_tgl_terbit: [
        activeTemplate?.tempat_terbit || "Ponorogo",
        fmtLong(form.tanggal_terbit || hariIni()),
      ].filter(Boolean).join(", "),
      pas_foto: pendaftaran.file_pas_foto || peserta?.foto_profil || null,
    };
  }, [form.nomor_sertifikat, form.tanggal_terbit, peserta, pendaftaran, isMhs, predikatTerpilih, activeTemplate]);

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!form.nomor_sertifikat.trim()) {
      toastError("Nomor sertifikat wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      await onSubmit(form.nomor_sertifikat.trim());
    } finally {
      setLoading(false);
    }
  };

  const handleUnduhPdf = async () => {
    if (!activeTemplate) {
      toastError("Template sertifikat belum dimuat.");
      return;
    }
    setUnduhing(true);
    try {
      const rowToExport = {
        ...peserta,
        sertifikat: {
          ...(peserta?.sertifikat || {}),
          nomor_sertifikat: form.nomor_sertifikat || peserta?.sertifikat?.nomor_sertifikat || "-",
          tanggal_terbit: form.tanggal_terbit || hariIni(),
          predikat: predikatTerpilih,
        },
      };
      await exportSertifikatPdf(rowToExport, activeTemplate);
      toastSuccess("Sertifikat PDF berhasil diunduh");
    } catch (err) {
      console.error("Gagal export sertifikat PDF:", err);
      toastError("Gagal mengunduh sertifikat PDF.");
    } finally {
      setUnduhing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-md p-2 sm:p-4 animate-[backdropFade_0.25s_ease-out]"
      onClick={onClose}
    >
      <div
        className={`flex h-[92vh] max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl shadow-2xl ring-1 animate-[modalFadeUp_0.3s_ease-out] ${
          isDark ? "bg-[#161b22] border border-white/10 ring-white/5" : "bg-white ring-slate-900/5"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= Header ================= */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-r from-[#0B1442] via-[#101F5C] to-[#1E3A8A] px-3.5 sm:px-6 py-2.5 sm:py-4 text-white">
          {/* Efek kilau latar */}
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#00A5EC]/20 blur-2xl" />
          <Award className="pointer-events-none absolute right-16 top-1/2 h-28 w-28 -translate-y-1/2 rotate-12 text-white/[0.04]" strokeWidth={1} />

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
              <PesertaAvatarModal
                nama={peserta?.nama}
                foto={peserta?.foto_profil || peserta?.pendaftaran?.file_pas_foto}
              />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-sky-300 ring-1 ring-white/15">
                    <Sparkles className="h-2.5 w-2.5 animate-pulse" />
                    {isEdit ? "Kelola & Perbarui Sertifikat" : "Penerbitan Sertifikat Baru"}
                  </span>
                  <span className="hidden sm:inline-block text-white/40">·</span>
                  <span className="truncate text-[10px] sm:text-xs font-semibold text-white/80">
                    {peserta?.institusi || (isMhs ? pendaftaran?.asal_kampus : pendaftaran?.asal_sekolah) || "Instansi Pendidikan"}
                  </span>
                </div>

                <h3 className="truncate text-sm sm:text-base font-extrabold text-white mt-0.5">
                  {peserta?.nama || pendaftaran?.nama_lengkap || "Peserta Magang"}
                </h3>

                {/* Bidang + badge status sejajar */}
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 sm:gap-x-6 gap-y-1">
                  <p className="flex min-w-0 items-center gap-1 text-[8.5px] sm:text-[11px] text-white/70">
                    <Building2 className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0 text-sky-300" />
                    <span className="truncate">{peserta?.bidang || pendaftaran?.posisi_bidang || "Bidang Magang"}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] sm:text-[9.5px] font-bold ring-1 backdrop-blur-sm ${
                        sudahTerbit
                          ? "bg-emerald-400/20 text-emerald-100 ring-emerald-300/30"
                          : "bg-amber-400/20 text-amber-100 ring-amber-300/30"
                      }`}
                    >
                      {sudahTerbit ? <CheckCircle2 className="h-2.5 w-2.5" /> : <Clock3 className="h-2.5 w-2.5" />}
                      {sudahTerbit ? "Sertifikat Terbit" : "Siap Diterbitkan"}
                    </span>

                    {initialData?.nomor_sertifikat && (
                      <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[8.5px] sm:text-[9.5px] font-mono font-bold text-white/90 ring-1 ring-white/15 backdrop-blur-sm">
                        <Hash className="h-2.5 w-2.5 text-sky-300" /> {initialData.nomor_sertifikat}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[8px] sm:text-[9.5px] font-bold text-white/80 ring-1 ring-white/15 backdrop-blur-sm">
                      <CalendarDays className="h-2.5 w-2.5 text-sky-300" />
                      {fmtTglBadge(peserta?.tanggal_mulai)} s/d {fmtTglBadge(peserta?.tanggal_selesai)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/60 transition-all duration-300 hover:rotate-90 hover:bg-white/10 hover:text-white"
              aria-label="Tutup modal sertifikat"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>

        {/* ================= Body ================= */}
        <div
          className={`grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,44%)_minmax(0,56%)] gap-0 overflow-hidden ${
            isDark ? "bg-[#161b22]" : "bg-slate-50/40"
          }`}
        >
          {/* --- Panel kiri: Isian Sertifikat --- */}
          <form
            onSubmit={handleSubmit}
            className={`min-h-0 min-w-0 space-y-3 sm:space-y-4 overflow-y-auto p-3 sm:p-5 h-full ${
              isDark ? "bg-[#161b22]" : "bg-white"
            }`}
          >
            {/* Kartu informasi */}
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-2.5 sm:p-3 ${
                isDark ? "border-amber-500/20 bg-amber-500/[0.05]" : "border-amber-200/80 bg-amber-50/70"
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
                <Info className="h-3.5 w-3.5" />
              </span>
              <p className={`text-[9.5px] sm:text-[10.5px] font-semibold leading-relaxed ${isDark ? "text-amber-300" : "text-amber-800"}`}>
                <span className="hidden sm:inline">
                  Nomor sertifikat diisi manual mengikuti penomoran registrasi kedinasan. Identitas peserta, masa magang, dan predikat kelulusan diambil otomatis dari berkas pendaftaran dan hasil penilaian mentor.
                </span>
                <span className="inline sm:hidden">
                  Nomor sertifikat diisi manual. Data peserta & predikat diambil otomatis dari sistem.
                </span>
              </p>
            </div>

            {/* Bagian 1: Identitas Sertifikat */}
            <div>
              <SectionTitle icon={Award} isDark={isDark}>Identitas Sertifikat</SectionTitle>
              <div className="grid grid-cols-1 gap-2 sm:gap-2.5 sm:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
                <Field icon={Hash} label="Nomor Sertifikat" wajib hint="Contoh: 400.14.5.4/123/405.20/2026" delay={40} isDark={isDark}>
                  <input
                    className={`${getInputClass(isDark)} font-mono text-[11px] sm:text-[12px] tracking-tight`}
                    value={form.nomor_sertifikat}
                    onChange={(e) => setForm((p) => ({ ...p, nomor_sertifikat: e.target.value }))}
                    placeholder="Contoh: 400.14.5.4/123/405.20/2026"
                    required
                    autoFocus={!isEdit}
                  />
                </Field>
                <Field icon={CalendarDays} label="Tanggal Terbit" wajib delay={80} isDark={isDark}>
                  <input
                    type="date"
                    className={`${getInputClass(isDark)} px-2 text-[10.5px] sm:text-[11.5px]`}
                    value={form.tanggal_terbit}
                    onChange={(e) => setForm((p) => ({ ...p, tanggal_terbit: e.target.value }))}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field
                    icon={LayoutTemplate}
                    label="Pilihan Desain / Template"
                    hint="Menentukan background dan tata letak sertifikat. Desain dikelola pada menu Template Sertifikat."
                    delay={120}
                    isDark={isDark}
                  >
                    <PilihanRapi
                      value={idTemplate}
                      onChange={(e) => setIdTemplate(e.target.value)}
                      kosong="Pilih template sertifikat..."
                      opsi={daftarTemplate.map((tpl) => ({
                        nilai: tpl.id,
                        label: `${tpl.nama || "Template Sertifikat"}${tpl.status === "publish" ? " (Aktif)" : ""}`,
                      }))}
                      isDark={isDark}
                    />
                  </Field>
                </div>
              </div>
            </div>

            {/* Bagian 2: Data Kelulusan & Predikat */}
            <div>
              <SectionTitle icon={GraduationCap} isDark={isDark}>Data Kelulusan & Predikat</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
                {/* Predikat */}
                <div
                  className={`p-2.5 sm:p-3 rounded-xl border flex flex-col justify-between ${
                    isDark ? "bg-white/[0.02] border-white/10" : "bg-slate-50/70 border-slate-200/80"
                  }`}
                >
                  <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Award className="w-3 h-3 text-amber-500" />
                    Predikat Akhir
                  </span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-black text-amber-500">
                      {predikatTerpilih}
                    </span>
                    {peserta?.penilaian?.indeks_nilai_akhir && (
                      <span className="rounded bg-amber-500/10 px-1.5 py-0.2 text-[9px] font-black text-amber-500">
                        ({peserta.penilaian.indeks_nilai_akhir})
                      </span>
                    )}
                  </div>
                </div>

                {/* Nilai Akhir */}
                <div
                  className={`p-2.5 sm:p-3 rounded-xl border flex flex-col justify-between ${
                    isDark ? "bg-white/[0.02] border-white/10" : "bg-slate-50/70 border-slate-200/80"
                  }`}
                >
                  <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Star className="w-3 h-3 text-[#00A5EC]" />
                    Nilai Akhir
                  </span>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className={`text-xs sm:text-sm font-black ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
                      {peserta?.penilaian?.nilai_akhir_angka != null ? Number(peserta.penilaian.nilai_akhir_angka).toFixed(1) : "-"}
                    </span>
                    <span className="text-[9px] text-slate-400">/ 100</span>
                  </div>
                </div>

                {/* Status Penilaian */}
                <div
                  className={`p-2.5 sm:p-3 rounded-xl border flex flex-col justify-between ${
                    isDark ? "bg-white/[0.02] border-white/10" : "bg-slate-50/70 border-slate-200/80"
                  }`}
                >
                  <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    Status Penilaian
                  </span>
                  <div className="mt-1 flex items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold ${
                        isNilaiFinal ? "text-emerald-500" : "text-amber-500"
                      }`}
                    >
                      {isNilaiFinal ? "Final & Siap Terbit" : "Belum Finalisasi"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bagian 3: Biodata Peserta yang Dicetak */}
            <div>
              <SectionTitle icon={Building2} isDark={isDark}>Biodata di Sertifikat</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                <div
                  className={`p-2 sm:p-2.5 rounded-xl border text-[10px] sm:text-[11px] ${
                    isDark ? "bg-white/[0.02] border-white/10" : "bg-white border-slate-200/80"
                  }`}
                >
                  <span className="text-[8.5px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                    {isMhs ? "NPM / NIM" : "NISN"}
                  </span>
                  <span className={`font-mono font-bold ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                    {previewValues.nim_nisn}
                  </span>
                </div>

                <div
                  className={`p-2 sm:p-2.5 rounded-xl border text-[10px] sm:text-[11px] ${
                    isDark ? "bg-white/[0.02] border-white/10" : "bg-white border-slate-200/80"
                  }`}
                >
                  <span className="text-[8.5px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                    {isMhs ? "Fakultas / Program Studi" : "Jurusan Sekolah"}
                  </span>
                  <span className={`font-bold truncate block ${isDark ? "text-slate-200" : "text-slate-700"}`} title={previewValues.fakultas_jurusan}>
                    {previewValues.fakultas_jurusan}
                  </span>
                </div>

                <div
                  className={`sm:col-span-2 p-2 sm:p-2.5 rounded-xl border text-[10px] sm:text-[11px] ${
                    isDark ? "bg-white/[0.02] border-white/10" : "bg-white border-slate-200/80"
                  }`}
                >
                  <span className="text-[8.5px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                    Tempat & Tanggal Lahir
                  </span>
                  <span className={`font-bold ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                    {previewValues.tempat_tgl_lahir}
                  </span>
                </div>
              </div>
            </div>
          </form>

          {/* --- Panel kanan: Pratinjau Sertifikat (TemplatePreview) --- */}
          {!isMobile && (
            <div
              className={`flex min-h-0 min-w-0 flex-col overflow-hidden border-t lg:border-l lg:border-t-0 h-[50vh] lg:h-auto ${
                isDark ? "border-white/5 bg-[#161b22]" : "border-slate-200/70 bg-white"
              }`}
            >
              {/* Toolbar */}
              <div
                className={`flex shrink-0 items-center justify-between gap-1.5 sm:gap-2 border-b px-4 sm:px-5 py-2.5 sm:py-3 ${
                  isDark ? "border-white/5" : "border-slate-100"
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5 text-left">
                  <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg sm:rounded-xl bg-gradient-to-br from-amber-500/10 to-amber-500/20 text-amber-600 shadow-sm">
                    <Award className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-xs sm:text-sm font-extrabold ${isDark ? "text-slate-200" : "text-[#0B1442]"}`}>
                        Pratinjau Sertifikat
                      </span>
                      <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[8.5px] sm:text-[9.5px] font-bold text-emerald-600 ring-1 ring-emerald-500/20">
                        Live Preview
                      </span>
                    </div>
                    <p className="text-[9.5px] text-slate-400 truncate mt-0.2">
                      {activeTemplate?.nama || "Template Resmi"}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  {/* Zoom Controls */}
                  <div className={`flex items-center gap-0.5 sm:gap-1 rounded-full border px-1 sm:px-1.5 py-0.5 shadow-sm ${
                    isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50"
                  }`}>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                      disabled={zoom <= 0.6}
                      title="Perkecil (-15%)"
                      className={`cursor-pointer rounded-full p-1 transition-all duration-200 hover:scale-110 disabled:opacity-30 disabled:cursor-not-allowed ${
                        isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-white hover:text-[#004F9F]"
                      }`}
                    >
                      <ZoomOut className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <span className={`w-9 sm:w-10 text-center text-[10px] sm:text-xs font-bold font-mono tabular-nums ${
                      isDark ? "text-slate-300" : "text-[#0B1442]"
                    }`}>
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                      disabled={zoom >= 1.8}
                      title="Perbesar (+15%)"
                      className={`cursor-pointer rounded-full p-1 transition-all duration-200 hover:scale-110 disabled:opacity-30 disabled:cursor-not-allowed ${
                        isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-white hover:text-[#004F9F]"
                      }`}
                    >
                      <ZoomIn className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => { setZoom(1); setRefreshKey(Date.now()); }}
                    title="Reset Zoom / Segarkan"
                    className={`flex h-8 w-8 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-lg sm:rounded-xl transition-all duration-200 hover:scale-110 ${
                      isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleUnduhPdf}
                    disabled={unduhing}
                    title="Unduh PDF sertifikat"
                    className={`group/dlbtn flex h-8 w-8 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-lg sm:rounded-xl transition-all duration-200 hover:scale-110 disabled:cursor-not-allowed disabled:opacity-40 ${
                      isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"
                    }`}
                  >
                    {unduhing ? (
                      <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin text-[#00A5EC]" />
                    ) : (
                      <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform duration-300 ease-out group-hover/dlbtn:translate-y-0.5 group-hover/dlbtn:scale-115" />
                    )}
                  </button>
                </div>
              </div>

              {/* Kanvas Dokumen Sertifikat */}
              <div
                className="relative min-h-0 flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center"
                style={{
                  backgroundColor: isDark ? "#0b0f19" : "#eef1f6",
                  backgroundImage: isDark
                    ? "radial-gradient(circle, #1e293b 1px, transparent 1px)"
                    : "radial-gradient(circle, #d8dee8 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              >
                <div className="relative w-full h-full min-h-[420px] flex items-center justify-center py-2">
                  {loadingTpl ? (
                    <div className="m-auto flex flex-col items-center gap-3 text-slate-400">
                      <div className={`h-9 w-9 animate-spin rounded-full border-[3px] border-slate-300 ${isDark ? "border-t-[#00A5EC]" : "border-t-[#004F9F]"}`} />
                      <span className="text-xs font-bold">Memuat template...</span>
                    </div>
                  ) : !activeTemplate ? (
                    <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
                      <span className={`flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-white/5 text-slate-500" : "bg-white text-slate-400 shadow-sm"}`}>
                        <Award className="h-8 w-8" />
                      </span>
                      <span className={`text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-600"}`}>Template belum tersedia</span>
                    </div>
                  ) : (
                    <div key={refreshKey} className="relative w-full h-full flex items-center justify-center">
                      <TemplatePreview
                        template={activeTemplate}
                        values={previewValues}
                        showPlaceholder={true}
                        zoom={zoom}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================= Footer ================= */}
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3.5 sm:px-6 py-2.5 sm:py-4 ${
            isDark ? "border-white/5 bg-[#1a202c]/30" : "border-slate-100 bg-white"
          }`}
        >
          {/* Catatan di footer */}
          <div className="hidden min-w-0 max-w-xl items-start gap-2 sm:flex">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg shadow-sm ${
                isDark ? "bg-white/10 text-[#00A5EC]" : "bg-gradient-to-br from-[#004F9F] to-[#00A5EC] text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <p className={`text-[10.5px] font-semibold leading-relaxed ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              <span className="font-bold text-[#00A5EC]">Pratinjau Langsung:</span> Sertifikat diperbarui secara real-time. Klik{" "}
              <span className={`font-bold ${isDark ? "text-white" : "text-[#0B1442]"}`}>
                {isEdit ? "Simpan Perubahan" : "Terbitkan Sertifikat"}
              </span>{" "}
              untuk menetapkan nomor registrasi resmi.
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-end">
            {isMobile && (
              <button
                type="button"
                onClick={() => setShowMobilePreview(true)}
                className={`inline-flex cursor-pointer items-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-all ${
                  isDark
                    ? "border-[#00A5EC]/30 bg-[#00A5EC]/5 text-[#00A5EC]"
                    : "border-[#004F9F]/30 bg-[#004F9F]/5 text-[#004F9F]"
                }`}
              >
                <Eye className="h-3 w-3" />
                <span>Pratinjau</span>
              </button>
            )}

            {(isEdit || initialData?.nomor_sertifikat) && (
              <button
                type="button"
                onClick={handleUnduhPdf}
                disabled={unduhing}
                className={`group/unduh hidden sm:inline-flex cursor-pointer items-center gap-1.5 rounded-lg sm:rounded-xl border px-3 sm:px-4 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                  isDark
                    ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/50"
                    : "border-emerald-600/30 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-600/50"
                }`}
              >
                {unduhing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover/unduh:translate-y-0.5 group-hover/unduh:scale-115" />
                )}
                <span>Unduh PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg sm:rounded-xl border px-3 sm:px-4 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
                isDark
                  ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:border-white/20"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300"
              }`}
            >
              Batal
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !form.nomor_sertifikat.trim()}
              className="group relative inline-flex cursor-pointer items-center justify-center gap-1.5 sm:gap-2 overflow-hidden rounded-lg sm:rounded-xl bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:from-[#101F5C] hover:to-[#004F9F] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              <span className="relative flex items-center gap-1.5 sm:gap-2">
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isEdit ? (
                  <Save className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:scale-115 group-hover:-rotate-12" />
                ) : (
                  <Award className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:scale-115 group-hover:rotate-12" />
                )}
                <span>{isEdit ? "Simpan Perubahan" : "Terbitkan Sertifikat"}</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Preview Modal */}
      {showMobilePreview && isMobile && (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-slate-900/60 backdrop-blur-md animate-[backdropFade_0.25s_ease-out]"
          onClick={() => setShowMobilePreview(false)}
        >
          <div
            className={`m-auto flex h-[90vh] w-[95vw] flex-col overflow-hidden rounded-2xl shadow-2xl ring-1 animate-[modalFadeUp_0.3s_ease-out] ${
              isDark ? "bg-[#161b22] border border-white/10 ring-white/5" : "bg-white ring-slate-900/5"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Award className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold truncate">Pratinjau Sertifikat - {peserta?.nama}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleUnduhPdf}
                  disabled={unduhing}
                  className="group/mobdl flex h-7.5 w-7.5 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  title="Unduh PDF"
                >
                  {unduhing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover/mobdl:translate-y-0.5 group-hover/mobdl:scale-115" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMobilePreview(false)}
                  className="flex h-7.5 w-7.5 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div
              className="min-h-0 flex-1 overflow-auto p-4 flex items-center justify-center"
              style={{
                backgroundColor: isDark ? "#0b0f19" : "#eef1f6",
                backgroundImage: isDark
                  ? "radial-gradient(circle, #1e293b 1px, transparent 1px)"
                  : "radial-gradient(circle, #d8dee8 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            >
              <div className="relative w-full h-full min-h-[300px] flex items-center justify-center">
                <TemplatePreview
                  template={activeTemplate}
                  values={previewValues}
                  showPlaceholder={true}
                  zoom={1}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SertifikatFormModal;