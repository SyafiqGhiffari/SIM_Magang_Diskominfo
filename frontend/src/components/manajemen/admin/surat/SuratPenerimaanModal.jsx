import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  X, FileSignature, Loader2, ExternalLink, Download, FileText, RefreshCw,
  Hash, CalendarDays, LayoutTemplate, Building2, MapPin, Send, Sparkles,
  Info, CheckCircle2, Clock3, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Eye, Save,
  ChevronDown, Check, Mail, UploadCloud, ShieldCheck, Trash2, Paperclip,
  MonitorCog, FilePenLine, Copy,
} from "lucide-react";
import {
  createSuratPenerimaan,
  updateSuratPenerimaan,
  pratinjauSuratPenerimaan,
  unduhSuratPenerimaan,
  bukaPdfSurat,
  getAllTemplateSurat,
  getAllSuratPenerimaan,
  uploadSuratTTE,
} from "../../../../services/suratPenerimaanService";
import { getFileUrl } from "../../../../utils/fileUrl";
import { toastError, toastSuccess } from "../../../../utils/swal";

// Pratinjau memakai pdf.js, pola sama dengan modal tinjau di halaman pendaftaran.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const hariIni = () => new Date().toISOString().slice(0, 10);
const tglInput = (v) => (v ? String(v).slice(0, 10) : "");

// Backend mengirim tanggal magang lengkap dengan jam & zona
// ("2026-07-07T00:00:00+07:00"), jadi harus diringkas dulu untuk badge header.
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

/* Avatar peserta di header — pola sama dengan modal detail presensi */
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

/* Judul seksi dengan garis pemisah */
const SectionTitle = ({ icon: Icon, children, isDark }) => (
  <div className="mb-1.5 sm:mb-2.5 flex items-center gap-1.5 sm:gap-2.5">
    <span className="h-3 sm:h-3.5 w-1 rounded-full bg-gradient-to-b from-[#00A5EC] to-[#004F9F]" />
    {Icon && <Icon className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${isDark ? "text-[#00A5EC]" : "text-[#004F9F]"}`} />}
    <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{children}</p>
    <span className={`h-px flex-1 bg-gradient-to-r ${isDark ? "from-white/10 to-transparent" : "from-slate-200 to-transparent"}`} />
  </div>
);

const getInputClass = (isDark) =>
  `w-full rounded-lg sm:rounded-xl border px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 text-[11px] sm:text-xs font-semibold outline-none transition-all duration-200 ${isDark
    ? "border-white/10 bg-white/5 text-slate-200 placeholder-slate-500 focus:border-[#00A5EC] focus:ring-4 focus:ring-[#00A5EC]/20"
    : "border-slate-200 bg-white text-slate-700 placeholder-slate-350 focus:border-[#004F9F] focus:ring-4 focus:ring-[#00A5EC]/15"
  }`;

/* Satu kolom isian, dibungkus kartu ber-ring seperti InfoItem presensi */
const Field = ({ icon: Icon, label, wajib, children, hint, delay = 0, isDark }) => (
  <div
    className={`group rounded-xl sm:rounded-2xl border px-2.5 py-2 sm:px-3.5 sm:py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm animate-[fadeslide_0.3s_ease-out] ${isDark
        ? "border-white/10 bg-white/[0.02] hover:border-[#00A5EC]/25"
        : "border-slate-200/80 bg-white hover:border-[#004F9F]/25 hover:shadow-sm"
      }`}
    style={{ animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
  >
    <div className="mb-1 sm:mb-1.5 flex items-center gap-1.5 sm:gap-2">
      {Icon && (
        <span className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md sm:rounded-lg transition-all duration-300 ${isDark
            ? "bg-white/5 text-slate-400 group-hover:bg-[#00A5EC]/10 group-hover:text-[#00A5EC]"
            : "bg-slate-100 text-slate-500 group-hover:bg-[#004F9F]/10 group-hover:text-[#004F9F]"
          }`}>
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

/* Kolom teks yang bisa lebih dari satu baris.
   Shift+Enter  -> membuat baris baru (teks lanjut di bawahnya pada PDF)
   Enter        -> diabaikan, supaya form tidak ikut terkirim */
const AreaBaris = ({ value, onChange, placeholder, className = "", isDark }) => {
  const ref = useRef(null);

  // Tinggi mengikuti jumlah baris isi
  const sesuaikanTinggi = (el) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    sesuaikanTinggi(ref.current);
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => {
        sesuaikanTinggi(e.target);
        onChange?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        if (!e.shiftKey) e.preventDefault(); // Enter biasa: tidak berbuat apa-apa
        // Shift+Enter: biarkan default -> baris baru
      }}
      className={`${getInputClass(isDark)} resize-none overflow-hidden leading-relaxed ${className}`}
    />
  );
};

/* Dropdown custom beranimasi — pengganti <select> bawaan browser.
   API-nya kompatibel: onChange menerima { target: { value } }. */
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

  const terpilih = opsi.find((o) => String(o.nilai) === String(value ?? ""));

  return (
    <div ref={kotak} className="relative">
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg sm:rounded-xl border px-2.5 sm:px-3.5 py-1.5 sm:py-2.5 text-left text-[11px] sm:text-[13px] font-semibold outline-none transition-all duration-200 ${buka
            ? isDark
              ? "border-[#00A5EC] ring-2 ring-[#00A5EC]/20 bg-white/[0.07] text-[#00A5EC]"
              : "border-[#004F9F] ring-2 ring-[#00A5EC]/30 bg-white text-[#0B1442]"
            : isDark
              ? "border-white/10 bg-white/5 text-slate-300 hover:border-white/20"
              : "border-slate-200 bg-white text-[#0B1442] hover:border-[#004F9F]/40"
          }`}
      >
        <span className="truncate">{terpilih?.label ?? kosong}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 transition-transform duration-300 ${buka ? "rotate-180 text-[#004F9F]" : "text-slate-400"}`}
        />
      </button>

      <div
        className={`absolute left-0 right-0 z-40 mt-1.5 max-h-56 origin-top overflow-y-auto rounded-xl border p-1 shadow-xl transition-all duration-200 ${buka
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1 scale-95 opacity-0"
          } ${isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200 bg-white"}`}
      >
        {opsi.length === 0 ? (
          <p className="px-3 py-2 text-[10px] sm:text-[11px] font-semibold text-slate-400">Belum ada template publish</p>
        ) : (
          opsi.map((o) => {
            const aktif = String(o.nilai) === String(value ?? "");
            return (
              <button
                key={o.nilai}
                type="button"
                onClick={() => {
                  setBuka(false);
                  onChange?.({ target: { value: o.nilai } });
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 text-left text-[11px] sm:text-[12.5px] font-bold transition-all duration-150 ${aktif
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
    </div>
  );
};

/**
 * Modal tunggal penerbitan / perbaikan surat penerimaan magang.
 * Lihat, ubah, dan unduh PDF dilakukan di satu tempat.
 *
 * @param pendaftaran baris pendaftaran yang statusnya sudah "diterima"
 * @param surat       data surat yang sudah ada (null = terbitkan baru)
 * @param onSaved     dipanggil setelah simpan berhasil, membawa data surat terbaru
 */
const SuratPenerimaanModal = ({ pendaftaran, surat = null, onClose, onSaved, isDark }) => {
  const institusiDefault =
    pendaftaran?.kategori_pendaftar === "mahasiswa"
      ? (pendaftaran?.asal_kampus || pendaftaran?.institusi || "")
      : (pendaftaran?.asal_sekolah || pendaftaran?.institusi || "");

  const unitDefault =
    pendaftaran?.kategori_pendaftar === "mahasiswa"
      ? (pendaftaran?.fakultas || pendaftaran?.program_studi || "")
      : (pendaftaran?.jurusan_sekolah || pendaftaran?.fakultas || "");

  const [form, setForm] = useState({
    nomor_surat: surat?.nomor_surat || "",
    tanggal_terbit: tglInput(surat?.tanggal_terbit) || hariIni(),
    jabatan_tujuan: surat?.jabatan_tujuan || "",
    unit_tujuan: surat?.unit_tujuan || unitDefault || "",
    institusi_tujuan: surat?.institusi_tujuan || institusiDefault || "",
    kota_tujuan: surat?.kota_tujuan || "",
    nomor_surat_pengantar: surat?.nomor_surat_pengantar || "",
    tanggal_surat_pengantar: tglInput(surat?.tanggal_surat_pengantar),
  });
  const [saving, setSaving] = useState(false);
  const [unduhing, setUnduhing] = useState(false);
  const [hasil, setHasil] = useState(surat);
  const [cacheBust, setCacheBust] = useState(0);
  const [daftarTemplate, setDaftarTemplate] = useState([]);
  const [idTemplate, setIdTemplate] = useState(surat?.template_surat_id ?? "");
  const [siblingLetter, setSiblingLetter] = useState(null);
  // Saat surat pertama kali diterbitkan, PDF langsung dikirim ke email
  // yang diisi peserta waktu mendaftar. Bisa dimatikan untuk arsip internal.
  const [kirimEmail, setKirimEmail] = useState(true);

  // Tab mode penerbitan: "sistem" (generate otomatis) atau "tte" (unggah dokumen jadi TTE resmi)
  const [metode, setMetode] = useState(surat?.metode_penerbitan === "tte" ? "tte" : "sistem");
  const [fileTte, setFileTte] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Viewer PDF
  const canvasRef = useRef(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(1);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState(false);
  // Draf pratinjau: PDF sementara hasil isian form yang BELUM disimpan.
  const [draftUrl, setDraftUrl] = useState(null);
  const [pratinjauing, setPratinjauing] = useState(false);

  // Responsive state tracking
  const [isMobile, setIsMobile] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const pendaftaranId = pendaftaran?.id;
  const kelompokId = pendaftaran?.kelompok_id;

  useEffect(() => {
    const t = setTimeout(async () => {
      // Penanda waktu dibuat di sini (bukan saat render) supaya komponen tetap murni,
      // sekaligus memastikan pratinjau tidak memuat PDF versi cache.
      setCacheBust(Date.now());
      try {
        const res = await getAllTemplateSurat();
        const list = (res.data.data || []).filter((x) => x.status === "publish");
        setDaftarTemplate(list);
        setIdTemplate((prev) => prev || list.find((x) => x.is_default)?.id || list[0]?.id || "");
      } catch {
        // biarkan kosong; backend otomatis memakai template utama
      }

      if (kelompokId) {
        try {
          const allRes = await getAllSuratPenerimaan();
          const rows = allRes?.data?.data || [];
          const peer = rows.find(
            (item) =>
              item.kelompok_id === kelompokId &&
              item.pendaftaran_id !== pendaftaranId &&
              item.surat?.id
          );
          if (peer?.surat) {
            setSiblingLetter({ nama: peer.nama, surat: peer.surat });
          }
        } catch {
          // opsional; abaikan bila gagal
        }
      }
    }, 0);
    return () => clearTimeout(t);
  }, [pendaftaranId, kelompokId]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const buatPayload = () => ({
    ...form,
    template_surat_id: idTemplate ? Number(idTemplate) : null,
    pendaftaran_magang_id: pendaftaran?.id,
  });

  const handleSubmit = async (e) => {
    e?.preventDefault?.();

    if (!form.nomor_surat.trim()) {
      toastError("Nomor surat wajib diisi. Nomor mengikuti penomoran internal instansi.");
      return;
    }
    if (!form.institusi_tujuan.trim()) {
      toastError("Institusi tujuan surat wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const payload = buatPayload();
      const baru = !hasil?.id;
      let res;
      if (hasil?.id) {
        res = await updateSuratPenerimaan(hasil.id, payload);
      } else {
        res = await createSuratPenerimaan({
          ...payload,
          pendaftaran_magang_id: pendaftaran.id,
          // Backend mengirim PDF ke email peserta bila bernilai true.
          kirim_email: kirimEmail,
        });
      }
      const data = res.data.data || res.data;
      setHasil(data);
      setDraftUrl(null); // draf tidak relevan lagi, PDF resmi sudah ditulis
      setCacheBust(Date.now());
      toastSuccess(
        baru
          ? kirimEmail
            ? "Surat diterbitkan & sedang dikirim ke email peserta"
            : "Surat penerimaan berhasil diterbitkan"
          : "Surat berhasil diperbarui & PDF digenerate ulang"
      );
      onSaved?.(data);
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal menyimpan surat penerimaan.");
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toastError("Format berkas harus berupa dokumen PDF (.pdf).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toastError("Ukuran berkas PDF maksimal 2 MB.");
      return;
    }
    setFileTte(file);
    const localUrl = URL.createObjectURL(file);
    setDraftUrl(localUrl);
  };

  const handleHapusFileTte = () => {
    setFileTte(null);
    setDraftUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmitTte = async (e) => {
    e?.preventDefault?.();

    if (!fileTte) {
      toastError("Berkas dokumen PDF surat resmi bertanda tangan elektronik (TTE) wajib diunggah.");
      return;
    }
    if (!form.nomor_surat.trim()) {
      toastError("Nomor surat resmi wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("pendaftaran_magang_id", pendaftaran?.id);
      if (hasil?.id) {
        fd.append("surat_id", hasil.id);
      }
      fd.append("nomor_surat", form.nomor_surat.trim());
      fd.append("tanggal_terbit", form.tanggal_terbit || hariIni());
      fd.append("kirim_email", kirimEmail ? "true" : "false");
      fd.append("file", fileTte);

      const res = await uploadSuratTTE(fd);
      const data = res.data?.data || res.data;
      setHasil(data);
      setFileTte(null);
      setDraftUrl(null);
      setCacheBust(Date.now());
      toastSuccess(
        kirimEmail
          ? "Surat penerimaan TTE berhasil diterbitkan & dikirim ke email peserta"
          : "Surat penerimaan TTE berhasil diterbitkan"
      );
      onSaved?.(data);
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal menerbitkan surat ber-TTE.");
    } finally {
      setSaving(false);
    }
  };

  // Tanpa useCallback: React Compiler yang menangani memoisasi otomatis.
  // Dependensi manual sebelumnya (hasil?.id, pendaftaran?.nama_lengkap) dianggap
  // lebih sempit daripada yang disimpulkan compiler (hasil, pendaftaran),
  // sehingga optimasi seluruh komponen dibatalkan.
  const handleUnduh = async () => {
    if (!hasil?.id) return;
    setUnduhing(true);
    try {
      await unduhSuratPenerimaan(hasil.id, `Surat Penerimaan - ${pendaftaran?.nama_lengkap || "peserta"}.pdf`);
    } catch {
      toastError("Gagal mengunduh PDF surat.");
    } finally {
      setUnduhing(false);
    }
  };

  // Hanya menghasilkan PDF sementara di memori — database & file tidak tersentuh.
  const handlePratinjau = async () => {
    if (!pendaftaran?.id) return;
    setPratinjauing(true);
    try {
      const url = await pratinjauSuratPenerimaan(buatPayload());
      setDraftUrl(url);
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal membuat pratinjau perubahan.");
    } finally {
      setPratinjauing(false);
    }
  };

  const clickPratinjauMobile = async () => {
    setShowMobilePreview(true);
    setZoom(50);
    await handlePratinjau();
  };

  const handleBukaTab = () => {
    if (!bukaPdfSurat(hasil?.file_surat)) {
      toastError("File PDF belum tersedia. Coba simpan ulang surat ini.");
    }
  };

  const sudahTerbit = Boolean(hasil?.id);
  // Tanpa fragmen #toolbar karena PDF kini digambar sendiri ke <canvas>.
  const urlTersimpan =
    hasil?.file_surat && cacheBust ? `${getFileUrl(hasil.file_surat)}?t=${cacheBust}` : null;
  // Draf selalu diprioritaskan supaya admin melihat efek perubahan terakhir.
  const urlPratinjau = draftUrl || urlTersimpan;

  // Lepaskan blob draf lama saat diganti atau saat modal ditutup.
  useEffect(() => {
    if (!draftUrl) return;
    return () => URL.revokeObjectURL(draftUrl);
  }, [draftUrl]);

  // Muat dokumen setiap URL pratinjau berubah (mis. setelah generate ulang).
  useEffect(() => {
    if (!urlPratinjau) {
      const kosong = setTimeout(() => {
        setPdfDoc(null);
        setDocLoading(false);
        setDocError(false);
      }, 0);
      return () => clearTimeout(kosong);
    }

    let cancelled = false;
    const t = setTimeout(() => {
      setDocLoading(true);
      setDocError(false);
      fetch(urlPratinjau)
        .then((res) => res.arrayBuffer())
        .then((buf) => pdfjsLib.getDocument({ data: buf }).promise)
        .then((doc) => {
          if (cancelled) return;
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setPageNum(1);
          setDocLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setDocError(true);
          setDocLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [urlPratinjau]);

  // Gambar halaman aktif ke canvas sesuai tingkat perbesaran.
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale: zoom / 100 });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      page.render({ canvasContext: canvas.getContext("2d"), viewport });
    });
    return () => { cancelled = true; };
  }, [pdfDoc, pageNum, zoom, showMobilePreview, isMobile]);

  return (
    <>
      <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-md animate-[backdropFade_0.25s_ease-out]"
      onClick={onClose}
    >
      <div
        className={`flex h-[96vh] md:h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl md:rounded-3xl shadow-2xl ring-1 animate-[modalFadeUp_0.3s_ease-out] ${isDark ? "bg-[#161b22] border border-white/10 ring-white/5" : "bg-white ring-slate-900/5"
          }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= Header ================= */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#0B1442] via-[#101F5C] to-[#1E3A8A] px-3.5 sm:px-6 py-2.5 sm:py-3.5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#00A5EC]/20 blur-3xl" />
          <FileSignature
            className="pointer-events-none absolute right-2 lg:right-16 top-1/2 h-20 w-20 sm:h-24 sm:w-24 -translate-y-1/2 rotate-6 text-sky-300 opacity-[0.06]"
            strokeWidth={1}
          />

          <div className="relative flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3.5">
              <PesertaAvatarModal nama={pendaftaran?.nama_lengkap} foto={pendaftaran?.file_pas_foto} />
              <div className="min-w-0 text-left">
                <div className="mb-0.5 inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 sm:px-2.5 py-0.5 text-[7.5px] sm:text-[9px] font-bold uppercase tracking-widest text-[#00A5EC]">
                  <Sparkles className="h-2 w-2 sm:h-2.5 sm:w-2.5 animate-pulse" />
                  {sudahTerbit ? "Kelola Surat" : "Terbitkan Surat"}
                </div>
                <h3 className="truncate text-xs sm:text-base font-black leading-tight text-white">
                  {pendaftaran?.nama_lengkap || "Peserta"}
                </h3>
                {/* Bidang + badge status sejajar, dipisah jarak lebar */}
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 sm:gap-x-8 gap-y-1 sm:gap-y-2">
                  <p className="flex min-w-0 items-center gap-1 sm:gap-1.5 text-[8.5px] sm:text-[11px] text-white/60">
                    <Building2 className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
                    <span className="truncate">{pendaftaran?.posisi_bidang || "Belum ada bidang"}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-1 sm:gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[8px] sm:text-[10px] font-bold ring-1 backdrop-blur-sm ${sudahTerbit
                          ? "bg-emerald-400/20 text-emerald-100 ring-emerald-300/30"
                          : "bg-amber-400/20 text-amber-100 ring-amber-300/30"
                        }`}
                    >
                      {sudahTerbit ? <CheckCircle2 className="h-2 w-2 sm:h-3 sm:w-3" /> : <Clock3 className="h-2 w-2 sm:h-3 sm:w-3" />}
                      {sudahTerbit ? "Terbit" : "Draf"}
                    </span>
                    {hasil?.nomor_surat && (
                      <span className="hidden items-center gap-1 sm:gap-1.5 rounded-full bg-white/10 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[8.5px] sm:text-[10px] font-bold text-white/80 ring-1 ring-white/15 backdrop-blur-sm md:inline-flex">
                        <Hash className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {hasil.nomor_surat}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-white/10 px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[8px] sm:text-[10px] font-bold text-white/80 ring-1 ring-white/15 backdrop-blur-sm">
                      <CalendarDays className="h-2 w-2 sm:h-3 sm:w-3" />
                      {fmtTglBadge(pendaftaran?.tanggal_mulai)} s/d {fmtTglBadge(pendaftaran?.tanggal_selesai)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/60 transition-all duration-300 hover:rotate-90 hover:bg-white/10 hover:text-white"
              aria-label="Tutup modal surat penerimaan"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>

        {/* ================= Body ================= */}
        <div className={`grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,44%)_minmax(0,56%)] gap-0 overflow-hidden ${isDark ? "bg-[#161b22]" : "bg-slate-50/40"
          }`}>
          {/* --- Panel kiri: isian surat & tab mode --- */}
          <div className={`min-h-0 min-w-0 flex flex-col overflow-hidden h-full lg:h-auto ${isDark ? "bg-[#161b22]" : "bg-white"}`}>
            {/* Navigasi Tab Mode Penerbitan */}
            <div className={`shrink-0 border-b px-3 sm:px-6 pt-3 sm:pt-4 pb-2.5 ${isDark ? "border-white/5 bg-[#161b22]" : "border-slate-100 bg-slate-50/50"}`}>
              <div className={`grid grid-cols-2 p-1 rounded-xl border ${
                isDark ? "bg-white/5 border-white/10" : "bg-slate-200/60 border-slate-200"
              }`}>
                <button
                  type="button"
                  onClick={() => setMetode("sistem")}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer ${
                    metode === "sistem"
                      ? isDark
                        ? "bg-[#00A5EC] text-white shadow-md shadow-[#00A5EC]/20"
                        : "bg-white text-[#0B1442] shadow-sm font-extrabold"
                      : isDark
                        ? "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                        : "text-slate-500 hover:text-slate-700 hover:bg-white/40"
                  }`}
                >
                  <MonitorCog className={`h-3.5 w-3.5 ${metode === "sistem" ? (isDark ? "text-white" : "text-[#004F9F]") : ""}`} />
                  <span>Generate Sistem</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMetode("tte")}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer ${
                    metode === "tte"
                      ? isDark
                        ? "bg-[#00A5EC] text-white shadow-md shadow-[#00A5EC]/20"
                        : "bg-white text-[#0B1442] shadow-sm font-extrabold"
                      : isDark
                        ? "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                        : "text-slate-500 hover:text-slate-700 hover:bg-white/40"
                  }`}
                >
                  <FilePenLine className={`h-3.5 w-3.5 ${metode === "tte" ? (isDark ? "text-white" : "text-emerald-500") : ""}`} />
                  <span>Unggah Berkas TTE</span>
                  <span className={`hidden sm:inline-flex rounded-full px-1.5 py-0.2 text-[8px] font-extrabold uppercase tracking-wide ${
                    metode === "tte"
                      ? isDark ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700"
                      : isDark ? "bg-white/10 text-slate-400" : "bg-slate-300 text-slate-600"
                  }`}>
                    Resmi
                  </span>
                </button>
              </div>
            </div>

            {/* Konten Form Sesuai Tab */}
            <form onSubmit={metode === "tte" ? handleSubmitTte : handleSubmit} className="min-h-0 flex-1 space-y-3 sm:space-y-5 overflow-y-auto p-3 sm:p-6">
              {metode === "tte" ? (
                <>
                  {/* Banner Informasi TTE Pemerintah */}
                  <div className={`flex items-start gap-2.5 rounded-xl sm:rounded-2xl border px-3 sm:px-4 py-2.5 sm:py-3.5 ${
                    isDark ? "border-emerald-500/20 bg-emerald-500/[0.06]" : "border-emerald-200/90 bg-emerald-50/70"
                  }`}>
                    <span className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </span>
                    <div className="space-y-1">
                      <h4 className={`text-[11px] sm:text-xs font-black ${isDark ? "text-emerald-300" : "text-emerald-900"}`}>
                        Ketentuan Tanda Tangan Elektronik (TTE) Pemerintah
                      </h4>
                      <p className={`text-[9.5px] sm:text-[10.5px] font-medium leading-relaxed ${isDark ? "text-emerald-200/80" : "text-emerald-800"}`}>
                        Sesuai regulasi pemerintah, surat resmi wajib dibubuhi TTE tersertifikasi (BSrE). Cukup unggah berkas PDF surat yang sudah ditandatangani TTE secara lengkap, isi nomor surat dan tanggal, lalu kirimkan langsung ke peserta magang tanpa perlu mengisi rincian format teks.
                      </p>
                    </div>
                  </div>

                  {/* Dropzone Upload Berkas PDF TTE */}
                  <div>
                    <div className="mb-1.5 sm:mb-2.5 flex items-center justify-between gap-2">
                      <SectionTitle icon={UploadCloud} isDark={isDark}>
                        Berkas Surat Jadi (PDF TTE) <span className="text-rose-500 font-bold ml-0.5">*</span>
                      </SectionTitle>
                      <span className="shrink-0 text-[9px] sm:text-[10px] font-bold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
                        Wajib Diunggah
                      </span>
                    </div>
                    {fileTte ? (
                      <div className={`relative flex items-center justify-between gap-3 rounded-xl sm:rounded-2xl border p-3 sm:p-4 transition-all ${
                        isDark ? "border-emerald-500/30 bg-emerald-500/5" : "border-emerald-200 bg-emerald-50/50"
                      }`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 font-bold">
                            <FileText className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className={`truncate text-xs font-black ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                              {fileTte.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                              <span>{(fileTte.size / (1024 * 1024)).toFixed(2)} MB</span>
                              <span>•</span>
                              <span className="font-bold text-emerald-600 flex items-center gap-1">
                                <Check className="h-3 w-3" strokeWidth={3} /> Siap Diterbitkan
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className={`cursor-pointer px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all ${
                              isDark ? "bg-white/10 hover:bg-white/15 text-slate-200" : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-sm"
                            }`}
                          >
                            Ganti
                          </button>
                          <button
                            type="button"
                            onClick={handleHapusFileTte}
                            className="cursor-pointer p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-all"
                            title="Hapus berkas"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          const f = e.dataTransfer.files?.[0];
                          if (f) handleFileChange(f);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`group relative flex flex-col items-center justify-center gap-2 rounded-xl sm:rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 ${
                          isDragging
                            ? "border-[#00A5EC] bg-[#00A5EC]/10 scale-[0.99]"
                            : isDark
                              ? "border-rose-500/30 bg-rose-500/[0.02] hover:border-[#00A5EC]/50 hover:bg-white/[0.02]"
                              : "border-rose-300/80 bg-rose-50/20 hover:border-[#004F9F]/50 hover:bg-slate-50/60"
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileChange(f);
                          }}
                        />
                        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 ${
                          isDark ? "bg-[#00A5EC]/15 text-[#00A5EC]" : "bg-sky-50 text-[#004F9F]"
                        }`}>
                          <UploadCloud className="h-6 w-6" />
                        </span>
                        <div>
                          <p className={`text-xs sm:text-sm font-black ${isDark ? "text-slate-200" : "text-[#0B1442]"}`}>
                            Pilih atau Seret Berkas PDF Surat TTE <span className="text-rose-500">*</span>
                          </p>
                          <p className="mt-1 text-[10px] sm:text-[11px] text-slate-400">
                            Format dokumen .pdf resmi · Ukuran maksimal 2 MB
                          </p>
                          <p className="mt-1.5 text-[9.5px] sm:text-[10px] font-bold text-rose-500 flex items-center justify-center gap-1">
                            <span>*</span> Berkas surat jadi bertanda tangan elektronik wajib diunggah
                          </p>
                        </div>
                        {hasil?.file_surat && (
                          <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9.5px] font-bold ${
                            isDark ? "bg-white/10 text-slate-300" : "bg-slate-100 text-slate-600"
                          }`}>
                            <Paperclip className="h-3 w-3" /> Berkas surat tersimpan sebelumnya (pilih berkas baru untuk memperbarui)
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Identitas Surat TTE */}
                  <div>
                    <SectionTitle icon={FileText} isDark={isDark}>Identitas Surat TTE</SectionTitle>
                    <div className="grid grid-cols-1 gap-2 sm:gap-2.5 sm:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
                      <Field icon={Hash} label="Nomor Surat Resmi" wajib hint="Contoh: 400.14.5.4/KH/0173/405.18/2026 (sesuai nomor TTE)" delay={40} isDark={isDark}>
                        <input
                          className={`${getInputClass(isDark)} font-mono text-[11px] sm:text-[12px] tracking-tight`}
                          value={form.nomor_surat}
                          onChange={set("nomor_surat")}
                          placeholder="400.14.5.4/KH/…"
                        />
                      </Field>
                      <Field icon={CalendarDays} label="Tanggal Surat" wajib delay={80} isDark={isDark}>
                        <input
                          type="date"
                          className={`${getInputClass(isDark)} px-2 text-[10.5px] sm:text-[11.5px]`}
                          value={form.tanggal_terbit}
                          onChange={set("tanggal_terbit")}
                        />
                      </Field>
                    </div>
                  </div>
                </>
              ) : (
                /* Mode Generate Sistem */
                <>
                  <div className={`flex items-start gap-2 rounded-xl sm:rounded-2xl border px-2.5 sm:px-3.5 py-2 sm:py-3 ${isDark ? "border-amber-500/20 bg-amber-500/[0.05]" : "border-amber-200/80 bg-amber-50/70"
                    }`}>
                    <span className="flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md sm:rounded-lg bg-amber-500/15 text-amber-600">
                      <Info className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </span>
                    <p className={`text-[9.5px] sm:text-[10.5px] font-semibold leading-relaxed ${isDark ? "text-amber-300" : "text-amber-800"}`}>
                      <span className="hidden sm:inline">
                        Nomor surat diisi manual mengikuti penomoran internal instansi. Data peserta
                        (nama, nomor induk, bidang, periode magang) diambil otomatis dari berkas pendaftaran.
                      </span>
                      <span className="inline sm:hidden">
                        Nomor surat diisi manual. Data peserta diambil otomatis dari pendaftaran.
                      </span>
                    </p>
                  </div>

                  <div>
                    <SectionTitle icon={FileText} isDark={isDark}>Identitas Surat</SectionTitle>
                    {/* Nomor surat mendapat porsi lebar lebih besar daripada tanggal. */}
                    <div className="grid grid-cols-1 gap-2 sm:gap-2.5 sm:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
                      <Field icon={Hash} label="Nomor Surat" wajib hint="Contoh: 400.14.5.4/KH/0173/405.18/2026" delay={40} isDark={isDark}>
                        <input className={`${getInputClass(isDark)} font-mono text-[11px] sm:text-[12px] tracking-tight`} value={form.nomor_surat} onChange={set("nomor_surat")} placeholder="400.14.5.4/KH/…" />
                      </Field>
                      <Field icon={CalendarDays} label="Tanggal Surat" wajib delay={80} isDark={isDark}>
                        <input type="date" className={`${getInputClass(isDark)} px-2 text-[10.5px] sm:text-[11.5px]`} value={form.tanggal_terbit} onChange={set("tanggal_terbit")} />
                      </Field>
                      <div className="sm:col-span-2">
                        <Field
                          icon={LayoutTemplate}
                          label="Template Surat"
                          hint="Menentukan kop, redaksi, dan tata letak PDF. Kelola di menu Surat Penerimaan → Template Surat."
                          delay={120}
                          isDark={isDark}
                        >
                          <PilihanRapi
                            value={idTemplate}
                            onChange={(e) => setIdTemplate(e.target.value)}
                            kosong="Template utama"
                            opsi={daftarTemplate.map((tpl) => ({
                              nilai: tpl.id,
                              label: `${tpl.nama}${tpl.is_default ? " (utama)" : ""}`,
                            }))}
                            isDark={isDark}
                          />
                        </Field>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <SectionTitle icon={MapPin} isDark={isDark}>Tujuan Surat</SectionTitle>
                      {siblingLetter?.surat && (
                        <button
                          type="button"
                          onClick={() => {
                            const s = siblingLetter.surat;
                            setForm((p) => ({
                              ...p,
                              jabatan_tujuan: s.jabatan_tujuan || p.jabatan_tujuan,
                              unit_tujuan: s.unit_tujuan || p.unit_tujuan,
                              institusi_tujuan: s.institusi_tujuan || p.institusi_tujuan,
                              kota_tujuan: s.kota_tujuan || p.kota_tujuan,
                              nomor_surat_pengantar: s.nomor_surat_pengantar || p.nomor_surat_pengantar,
                              tanggal_surat_pengantar: tglInput(s.tanggal_surat_pengantar) || p.tanggal_surat_pengantar,
                            }));
                            if (s.template_surat_id) setIdTemplate(s.template_surat_id);
                            setDraftUrl(null);
                            toastSuccess(`Tujuan & surat pengantar disalin dari ${siblingLetter.nama}`);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                            isDark
                              ? "bg-[#00A5EC]/15 text-[#00A5EC] hover:bg-[#00A5EC]/25"
                              : "bg-sky-100 text-[#004F9F] hover:bg-sky-200/70"
                          }`}
                        >
                          <Copy className="w-3 h-3" />
                          Salin Tujuan dari Tim ({siblingLetter.nama?.split(" ")[0]})
                        </button>
                      )}
                    </div>
                    {/* Tujuan surat disusun satu baris per kolom, mengikuti urutan penulisan di surat: jabatan → unit → institusi → kota. */}
                    <div className="grid grid-cols-1 gap-2 sm:gap-2.5">
                      <Field label="Jabatan Tujuan" hint="Contoh: Wakil Dekan I · Shift+Enter untuk baris baru" delay={40} isDark={isDark}>
                        <AreaBaris value={form.jabatan_tujuan} onChange={set("jabatan_tujuan")} isDark={isDark} />
                      </Field>
                      <Field label="Unit / Fakultas" hint="Contoh: Fakultas Ilmu Komputer · Shift+Enter untuk baris baru" delay={80} isDark={isDark}>
                        <AreaBaris value={form.unit_tujuan} onChange={set("unit_tujuan")} isDark={isDark} />
                      </Field>
                      <Field
                        icon={Building2}
                        label="Institusi Tujuan"
                        wajib
                        hint='Shift+Enter untuk memotong baris, contoh: Universitas Pembangunan Nasional "Veteran" ⏎ Jawa Timur'
                        delay={120}
                        isDark={isDark}
                      >
                        <AreaBaris value={form.institusi_tujuan} onChange={set("institusi_tujuan")} isDark={isDark} />
                      </Field>
                      <Field icon={MapPin} label="Kota Tujuan" hint="Ditulis kapital otomatis di surat" delay={160} isDark={isDark}>
                        <input className={getInputClass(isDark)} value={form.kota_tujuan} onChange={set("kota_tujuan")} placeholder="Surabaya" />
                      </Field>
                    </div>
                  </div>

                  <div>
                    <SectionTitle icon={Send} isDark={isDark}>Surat Pengantar dari Institusi</SectionTitle>
                    {/* Rasio kolom sama dengan bagian Identitas Surat: nomor surat mendapat porsi lebar lebih besar daripada tanggal. */}
                    <div className="grid grid-cols-1 gap-2 sm:gap-2.5 sm:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
                      <Field icon={Hash} label="Nomor Surat Pengantar" hint="Contoh: 530/UN63.7/PJ/2026" delay={40} isDark={isDark}>
                        <input
                          className={`${getInputClass(isDark)} font-mono text-[11px] sm:text-[12px] tracking-tight`}
                          value={form.nomor_surat_pengantar}
                          onChange={set("nomor_surat_pengantar")}
                          placeholder="530/UN63.7/PJ/2026"
                        />
                      </Field>
                      <Field icon={CalendarDays} label="Tanggal Surat Pengantar" delay={80} isDark={isDark}>
                        <input
                          type="date"
                          className={`${getInputClass(isDark)} px-2 text-[10.5px] sm:text-[11.5px]`}
                          value={form.tanggal_surat_pengantar}
                          onChange={set("tanggal_surat_pengantar")}
                        />
                      </Field>
                    </div>
                  </div>
                </>
              )}

              {/* Pengiriman email */}
              <label
                className={`group/mail relative flex cursor-pointer items-center gap-2.5 sm:gap-3.5 overflow-hidden rounded-xl sm:rounded-2xl border px-3 sm:px-4 py-2.5 sm:py-3.5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg ${kirimEmail
                    ? isDark
                      ? "border-[#00A5EC]/45 bg-[#00A5EC]/5 shadow-[0_6px_20px_-10px_rgba(0,165,236,.25)]"
                      : "border-[#00A5EC]/45 bg-gradient-to-r from-[#EAF6FF] via-white to-[#F3FAFF] shadow-[0_6px_20px_-10px_rgba(0,79,159,.55)]"
                    : isDark
                      ? "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10"
                      : "border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white"
                  }`}
              >
                {/* Kilau halus yang melintas saat kartu disorot */}
                <span className="pointer-events-none absolute inset-y-0 -left-full w-1/2 skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent transition-all duration-700 ease-out group-hover/mail:left-full" />

                {/* Ikon amplop + penanda status */}
                <span
                  className={`relative flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg sm:rounded-xl transition-all duration-300 ${kirimEmail
                      ? "bg-gradient-to-br from-[#004F9F] to-[#00A5EC] text-white shadow-md shadow-[#004F9F]/25 group-hover/mail:scale-110 group-hover/mail:-rotate-6"
                      : isDark
                        ? "bg-white/5 text-slate-500 group-hover/mail:scale-105"
                        : "bg-slate-200/80 text-slate-400 group-hover/mail:scale-105"
                    }`}
                >
                  <Mail className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  {kirimEmail && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5 sm:h-3 sm:w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                      <span className="relative inline-flex h-2.5 w-2.5 sm:h-3 sm:w-3 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-white">
                        <Check className="h-1.5 w-1.5 sm:h-2 sm:w-2 text-white" strokeWidth={4} />
                      </span>
                    </span>
                  )}
                </span>

                {/* Teks */}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 sm:gap-2">
                    <span
                      className={`text-[11px] sm:text-xs font-extrabold transition-colors duration-300 ${kirimEmail ? (isDark ? "text-[#00A5EC]" : "text-[#004F9F]") : "text-slate-500"
                        }`}
                    >
                      Kirim surat ke email peserta
                    </span>
                    <span
                      className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider ring-1 transition-all duration-300 ${kirimEmail
                          ? isDark
                            ? "bg-emerald-500/10 text-emerald-400 ring-emerald-500/20"
                            : "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : isDark
                            ? "bg-white/5 text-slate-500 ring-white/10"
                            : "bg-slate-100 text-slate-400 ring-slate-200"
                        }`}
                    >
                      {kirimEmail ? "Aktif" : "Nonaktif"}
                    </span>
                  </span>
                  <span className={`mt-0.5 sm:mt-1 block truncate text-[9.5px] sm:text-[10.5px] leading-relaxed ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {kirimEmail ? (
                      <>
                        PDF surat dilampirkan ke{" "}
                        <span className={`font-bold ${isDark ? "text-slate-355" : "text-slate-700"}`}>
                          {pendaftaran?.email || "email yang diisi saat pendaftaran"}
                        </span>
                      </>
                    ) : (
                      "Surat hanya disimpan sebagai arsip, peserta tidak menerima email."
                    )}
                  </span>
                </span>

                {/* Saklar */}
                <span className="relative inline-flex h-5 w-9 sm:h-6 sm:w-11 shrink-0 items-center">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={kirimEmail}
                    onChange={(e) => setKirimEmail(e.target.checked)}
                  />
                  <span className={`h-5 w-9 sm:h-6 sm:w-11 rounded-full bg-slate-300 transition-all duration-300 ease-out peer-checked:bg-gradient-to-r peer-checked:from-[#004F9F] peer-checked:to-[#00A5EC] peer-focus-visible:ring-4 peer-focus-visible:ring-[#00A5EC]/25 ${isDark ? "bg-white/10" : ""
                    }`} />
                  <span className="absolute left-0.5 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-white shadow-md transition-all duration-300 ease-out peer-checked:translate-x-4 sm:peer-checked:translate-x-5 peer-checked:rotate-[360deg] group-active/mail:w-5 sm:group-active/mail:w-6" />
                </span>
              </label>
            </form>
          </div>

          {/* --- Panel kanan: pratinjau PDF (viewer pdf.js, pola modal tinjau) --- */}
          {!isMobile && (
            <div className={`flex min-h-0 min-w-0 flex-col overflow-hidden border-t lg:border-l lg:border-t-0 h-[50vh] lg:h-auto ${isDark ? "border-white/5 bg-[#161b22]" : "border-slate-200/70 bg-white"
              }`}>
            {/* Toolbar */}
            <div className={`flex shrink-0 items-center justify-between gap-1.5 sm:gap-2 border-b px-4 sm:px-5 py-2.5 sm:py-3 ${isDark ? "border-white/5" : "border-slate-100"}`}>
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5 text-left">
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg sm:rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 shadow-sm">
                  <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className={`truncate text-xs sm:text-sm font-extrabold ${isDark ? "text-slate-200" : "text-[#0B1442]"}`}>
                  {urlPratinjau ? "Pratinjau" : "Belum ada surat"}
                </span>
                {draftUrl && (
                  <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-amber-700 ring-1 ring-amber-200">
                    Belum disimpan
                  </span>
                )}
              </div>

              {urlPratinjau && (
                <>
                  <div className={`flex shrink-0 items-center gap-0.5 sm:gap-1 rounded-full border px-1 sm:px-1.5 py-0.5 sm:py-1 shadow-sm ${isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50"}`}>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(50, z - 25))}
                      className={`cursor-pointer rounded-full p-1 sm:p-1.5 transition-all duration-200 hover:scale-110 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-white hover:text-[#004F9F]"}`}
                    >
                      <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <span className={`w-9 sm:w-11 text-center text-[10px] sm:text-xs font-bold tabular-nums ${isDark ? "text-slate-300" : "text-[#0B1442]"}`}>{zoom}%</span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(200, z + 25))}
                      className={`cursor-pointer rounded-full p-1 sm:p-1.5 transition-all duration-200 hover:scale-110 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-white hover:text-[#004F9F]"}`}
                    >
                      <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                    <button
                      type="button"
                      onClick={() => { setDraftUrl(null); setCacheBust(Date.now()); }}
                      title="Kembali ke versi tersimpan"
                      className={`flex h-8 w-8 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-lg sm:rounded-xl transition-all duration-200 hover:scale-110 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"}`}
                    >
                      <RefreshCw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleBukaTab}
                      title="Buka di tab baru"
                      className={`flex h-8 w-8 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-lg sm:rounded-xl transition-all duration-200 hover:scale-110 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"}`}
                    >
                      <ExternalLink className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleUnduh}
                      disabled={unduhing}
                      title="Unduh PDF surat"
                      className={`flex h-8 w-8 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-lg sm:rounded-xl transition-all duration-200 hover:scale-110 disabled:cursor-not-allowed disabled:opacity-40 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"}`}
                    >
                      {unduhing ? <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" /> : <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Navigasi halaman */}
            {urlPratinjau && numPages > 1 && (
              <div className={`flex shrink-0 items-center justify-center gap-0.5 sm:gap-1 border-b px-4 sm:px-5 py-1.5 sm:py-2 ${isDark ? "border-white/5 bg-[#1a202c]/20" : "border-slate-100 bg-slate-50"}`}>
                <button
                  type="button"
                  onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                  disabled={pageNum === 1}
                  className={`cursor-pointer rounded-full p-0.5 sm:p-1 transition-all disabled:cursor-not-allowed disabled:opacity-30 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-white hover:text-[#004F9F]"}`}
                >
                  <ChevronLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
                <span className={`whitespace-nowrap px-0.5 sm:px-1 text-[9.5px] sm:text-[10.5px] font-bold ${isDark ? "text-slate-300" : "text-[#0B1442]"}`}>
                  Hal {pageNum}/{numPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                  disabled={pageNum === numPages}
                  className={`cursor-pointer rounded-full p-0.5 sm:p-1 transition-all disabled:cursor-not-allowed disabled:opacity-30 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-white hover:text-[#004F9F]"}`}
                >
                  <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>
            )}

            {/* Kanvas dokumen — min-h-0 + wrapper dalam supaya hasil zoom bisa digulir dua arah, tapi tetap terpusat saat masih kecil. */}
            <div
              className="min-h-0 flex-1 overflow-auto p-4 sm:p-6"
              style={{
                backgroundColor: isDark ? "#0b0f19" : "#eef1f6",
                backgroundImage: isDark
                  ? "radial-gradient(circle, #1e293b 1px, transparent 1px)"
                  : "radial-gradient(circle, #d8dee8 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            >
              <div className="flex min-h-full w-fit min-w-full items-center justify-center">
                {!urlPratinjau ? (
                  <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
                    <span className={`flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-white/5 text-slate-500" : "bg-white text-slate-400 shadow-sm"}`}>
                      {metode === "tte" ? <UploadCloud className="h-8 w-8" /> : <FileText className="h-8 w-8" />}
                    </span>
                    <span className={`text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                      {metode === "tte" ? "Berkas TTE belum dipilih" : "PDF belum tersedia"}
                    </span>
                    <span className={`text-[10.5px] leading-relaxed ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                      {metode === "tte" ? (
                        <>
                          Pilih atau seret berkas PDF surat yang sudah ber-TTE di panel kiri untuk melihat pratinjau dokumen di sini.
                        </>
                      ) : (
                        <>
                          Lengkapi nomor surat dan data tujuan, lalu tekan{" "}
                          <span className="font-bold text-[#004F9F]">Terbitkan Surat</span> pratinjau langsung muncul di sini.
                        </>
                      )}
                    </span>
                  </div>
                ) : docLoading ? (
                  <div className="m-auto flex flex-col items-center gap-3 text-slate-400">
                    <div className={`h-9 w-9 animate-spin rounded-full border-[3px] border-slate-300 ${isDark ? "border-t-[#00A5EC]" : "border-t-[#004F9F]"}`} />
                    <span className="text-xs font-bold">Memuat pratinjau...</span>
                  </div>
                ) : docError ? (
                  <div className="m-auto flex flex-col items-center gap-2 text-slate-400">
                    <FileText className="h-10 w-10" />
                    <span className="text-xs font-bold">Gagal memuat dokumen</span>
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    className={`rounded-2xl shadow-2xl ring-1 ring-black/5 animate-[fadeslide_0.3s_ease-out] ${isDark ? "bg-[#161b22]" : "bg-white"
                      }`}
                  />
                )}
              </div>
            </div>
          </div>
          )}
        </div>

        {/* ================= Footer ================= */}
        <div className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3.5 sm:px-6 py-2.5 sm:py-4 ${isDark ? "border-white/5 bg-[#1a202c]/30" : "border-slate-100 bg-white"
          }`}>
          {/* Pengingat status & metode penerbitan */}
          <div className="hidden min-w-0 max-w-xl items-start gap-2 sm:flex">
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg shadow-sm ${
              metode === "tte"
                ? "bg-gradient-to-br from-emerald-600 to-teal-500 text-white"
                : isDark ? "bg-white/10 text-[#00A5EC]" : "bg-gradient-to-br from-[#004F9F] to-[#00A5EC] text-white"
            }`}>
              {metode === "tte" ? <ShieldCheck className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </span>
            <p className={`text-[10.5px] font-semibold leading-relaxed ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              {metode === "tte" ? (
                <>
                  <span className="font-bold text-emerald-500">Penerbitan Berkas TTE:</span> Dokumen PDF yang diunggah akan langsung disimpan sebagai surat resmi dan diteruskan ke peserta magang sesuai opsi pengiriman.
                </>
              ) : (
                <>
                  <span className="font-bold text-[#00A5EC]">Pratinjau Perubahan</span> hanya menampilkan hasil sementara tanpa menyimpan.{" "}
                  <span className={`font-bold ${isDark ? "text-white" : "text-[#0B1442]"}`}>{sudahTerbit ? "Simpan Perubahan" : "Terbitkan Surat"}</span> yang menyimpan data sekaligus menulis ulang berkas PDF resmi.
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-end">
            {metode === "sistem" && (
              <button
                type="button"
                onClick={isMobile ? clickPratinjauMobile : handlePratinjau}
                disabled={pratinjauing || saving}
                className={`inline-flex cursor-pointer items-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl border px-3 sm:px-4 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${isDark
                    ? "border-[#00A5EC]/30 bg-[#00A5EC]/5 text-[#00A5EC] hover:bg-[#00A5EC]/10"
                    : "border-[#004F9F]/30 bg-[#004F9F]/5 text-[#004F9F] hover:bg-[#004F9F]/10"
                  }`}
              >
                {pratinjauing ? <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin" /> : <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
                <span className="hidden sm:inline">Pratinjau Perubahan</span>
                <span className="inline sm:hidden">Pratinjau</span>
              </button>
            )}
            {metode === "tte" && isMobile && (fileTte || urlPratinjau) && (
              <button
                type="button"
                onClick={() => setShowMobilePreview(true)}
                className={`inline-flex cursor-pointer items-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl border px-3 sm:px-4 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                  isDark
                    ? "border-[#00A5EC]/30 bg-[#00A5EC]/5 text-[#00A5EC]"
                    : "border-[#004F9F]/30 bg-[#004F9F]/5 text-[#004F9F]"
                }`}
              >
                <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>Lihat Dokumen</span>
              </button>
            )}
            <button
              type="button"
              onClick={metode === "tte" ? handleSubmitTte : handleSubmit}
              disabled={saving}
              className={`group relative inline-flex cursor-pointer items-center justify-center gap-1.5 sm:gap-2 overflow-hidden rounded-lg sm:rounded-xl px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                metode === "tte"
                  ? "bg-emerald-600"
                  : "bg-gradient-to-r from-[#0B1442] to-[#1E3A8A]"
              }`}
            >
              {metode !== "tte" && (
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent group-hover:animate-[shine_0.9s_ease-out]" />
              )}
              <span className="relative flex items-center gap-1.5 sm:gap-2">
                {saving ? (
                  <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin" />
                ) : metode === "tte" ? (
                  <Save className="h-3.5 w-3.5" />
                ) : sudahTerbit ? (
                  <Save className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                ) : (
                  <FileSignature className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                )}
                {metode === "tte" ? (
                  <>
                    <span className="hidden sm:inline">{sudahTerbit ? "Simpan Berkas TTE" : "Terbitkan Surat TTE"}</span>
                    <span className="inline sm:hidden">{sudahTerbit ? "Simpan TTE" : "Terbitkan TTE"}</span>
                  </>
                ) : sudahTerbit ? (
                  <>
                    <span className="hidden sm:inline">Simpan Perubahan</span>
                    <span className="inline sm:hidden">Simpan</span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline">Terbitkan Surat</span>
                    <span className="inline sm:hidden">Terbitkan</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    {showMobilePreview && isMobile && (
      <div className="fixed inset-0 z-[70] flex flex-col bg-slate-900/60 backdrop-blur-md animate-[backdropFade_0.25s_ease-out]" onClick={() => setShowMobilePreview(false)}>
        <div className={`m-auto flex h-[90vh] w-[95vw] flex-col overflow-hidden rounded-2xl shadow-2xl ring-1 animate-[modalFadeUp_0.3s_ease-out] ${
          isDark ? "bg-[#161b22] border border-white/10 ring-white/5" : "bg-white ring-slate-900/5"
        }`} onClick={(e) => e.stopPropagation()}>
          {/* Header of mobile preview modal */}
          <div className="flex shrink-0 items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] text-white">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-sky-400" />
              <span className="text-xs font-bold text-left truncate">Pratinjau Surat - {pendaftaran?.nama_lengkap}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowMobilePreview(false)}
              className="flex h-7.5 w-7.5 items-center justify-center rounded-lg hover:bg-white/10 text-white/80 hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          
          {/* Navigasi halaman & Zoom */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50/40 dark:bg-[#161b22]">
            {urlPratinjau && (
              <div className={`flex shrink-0 items-center justify-between border-b px-4 py-2.5 bg-slate-100/50 dark:bg-[#0f141c]/50 backdrop-blur-md ${isDark ? "border-white/5" : "border-slate-150"}`}>
                {/* Sleek Zoom Pill */}
                <div className={`flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 shadow-sm ${isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50"}`}>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(25, z - 25))}
                    title="Perkecil"
                    className={`cursor-pointer rounded-full p-1.5 transition-all duration-200 hover:scale-110 active:scale-90 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"}`}
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(50)}
                    title="Klik untuk reset zoom ke 50%"
                    className={`min-w-[42px] px-1 py-0.5 text-center text-[10.5px] font-black tabular-nums transition-all hover:text-[#00A5EC] active:scale-95 ${isDark ? "text-slate-200" : "text-[#0B1442]"}`}
                  >
                    {zoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(200, z + 25))}
                    title="Perbesar"
                    className={`cursor-pointer rounded-full p-1.5 transition-all duration-200 hover:scale-110 active:scale-90 ${isDark ? "text-slate-400 hover:bg-white/5 hover:text-[#00A5EC]" : "text-slate-500 hover:bg-slate-100 hover:text-[#004F9F]"}`}
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Glassmorphic Circular Action Buttons */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setDraftUrl(null); setCacheBust(Date.now()); }}
                    title="Kembali ke versi tersimpan"
                    className={`flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 hover:scale-110 hover:-translate-y-0.5 active:scale-90 shadow-sm ${
                      isDark 
                        ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-[#00A5EC] hover:border-[#00A5EC]/30" 
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#004F9F] hover:border-[#004F9F]/30"
                    }`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleBukaTab}
                    title="Buka di tab baru"
                    className={`flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 hover:scale-110 hover:-translate-y-0.5 active:scale-90 shadow-sm ${
                      isDark 
                        ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-[#00A5EC] hover:border-[#00A5EC]/30" 
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#004F9F] hover:border-[#004F9F]/30"
                    }`}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleUnduh}
                    disabled={unduhing}
                    title="Unduh PDF surat"
                    className={`flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 hover:scale-110 hover:-translate-y-0.5 active:scale-90 shadow-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                      isDark 
                        ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-[#00A5EC] hover:border-[#00A5EC]/30" 
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#004F9F] hover:border-[#004F9F]/30"
                    }`}
                  >
                    {unduhing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            )}

            {/* Kanvas dokumen */}
            <div
              className="relative min-h-0 flex-1 overflow-auto p-4"
              style={{
                backgroundColor: isDark ? "#0b0f19" : "#eef1f6",
                backgroundImage: isDark
                  ? "radial-gradient(circle, #1e293b 1px, transparent 1px)"
                  : "radial-gradient(circle, #d8dee8 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            >
              {/* Floating Page Navigation Overlay */}
              {urlPratinjau && numPages > 1 && (
                <>
                  {/* Left Floating Arrow Button */}
                  <button
                    type="button"
                    onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                    disabled={pageNum === 1}
                    className={`absolute left-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full shadow-lg backdrop-blur-md border transition-all duration-300 hover:scale-110 active:scale-90 disabled:opacity-0 disabled:pointer-events-none ${
                      isDark 
                        ? "bg-slate-900/60 border-white/10 text-sky-400 hover:text-sky-300 hover:border-sky-500/30" 
                        : "bg-white/70 border-slate-200 text-[#004F9F] hover:text-[#00A5EC] hover:border-[#004F9F]/30"
                    }`}
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>

                  {/* Right Floating Arrow Button */}
                  <button
                    type="button"
                    onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                    disabled={pageNum === numPages}
                    className={`absolute right-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full shadow-lg backdrop-blur-md border transition-all duration-300 hover:scale-110 active:scale-90 disabled:opacity-0 disabled:pointer-events-none ${
                      isDark 
                        ? "bg-slate-900/60 border-white/10 text-sky-400 hover:text-sky-300 hover:border-sky-500/30" 
                        : "bg-white/70 border-slate-200 text-[#004F9F] hover:text-[#00A5EC] hover:border-[#004F9F]/30"
                    }`}
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>

                  {/* Bottom Floating Page Indicator */}
                  <div className={`absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest shadow-lg border backdrop-blur-md transition-all duration-300 hover:scale-105 ${
                    isDark 
                      ? "bg-[#0b1442]/90 border-sky-500/20 text-[#00A5EC] shadow-sky-500/5" 
                      : "bg-white/90 border-[#004F9F]/20 text-[#004F9F] shadow-[#004F9F]/5"
                  }`}>
                    Halaman {pageNum} dari {numPages}
                  </div>
                </>
              )}

              <div className="flex min-h-full w-fit min-w-full items-center justify-center">
                {!urlPratinjau ? (
                  <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
                    <span className={`flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-white/5 text-slate-500" : "bg-white text-slate-400 shadow-sm"}`}>
                      <FileText className="h-8 w-8" />
                    </span>
                    <span className={`text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-600"}`}>PDF belum tersedia</span>
                  </div>
                ) : docLoading ? (
                  <div className="m-auto flex flex-col items-center gap-3 text-slate-400">
                    <div className={`h-9 w-9 animate-spin rounded-full border-[3px] border-slate-300 ${isDark ? "border-t-[#00A5EC]" : "border-t-[#004F9F]"}`} />
                    <span className="text-xs font-bold">Memuat pratinjau...</span>
                  </div>
                ) : docError ? (
                  <div className="m-auto flex flex-col items-center gap-2 text-slate-400">
                    <FileText className="h-10 w-10" />
                    <span className="text-xs font-bold">Gagal memuat dokumen</span>
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    className={`rounded-2xl shadow-2xl ring-1 ring-black/5 ${
                      isDark ? "bg-[#161b22]" : "bg-white"
                    }`}
                  />
                )}
              </div>
            </div>
          </div>
          
          {/* Footer of mobile preview modal */}
          <div className={`flex shrink-0 items-center justify-end px-4 py-3 border-t ${
            isDark ? "border-white/5 bg-[#1a202c]/30" : "border-slate-100 bg-white"
          }`}>
            <button
              type="button"
              onClick={() => setShowMobilePreview(false)}
              className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] px-4 py-2 text-xs font-bold text-white shadow-md hover:-translate-y-0.5 active:scale-95"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    )}
  </>
  );
};

export default SuratPenerimaanModal;