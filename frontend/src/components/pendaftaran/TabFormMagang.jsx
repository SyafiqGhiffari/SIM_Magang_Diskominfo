import { useCallback, useEffect, useRef, useState } from "react";
import { confirmDialog, toastSuccess, toastError } from "../../utils/swal";
import { Sparkles, FileText, Lock, Trash2, Users } from "lucide-react";
import StepPilihKategori from "./form-magang/StepPilihKategori";
import StepDataDiri from "./form-magang/StepDataDiri";
import StepDataPendidikan from "./form-magang/StepDataPendidikan";
import StepDataMagang from "./form-magang/StepDataMagang";
import StepDokumen from "./form-magang/StepDokumen";
import TeamStepInfoKolektif from "./form-magang/TeamStepInfoKolektif";
import TeamStepPersonel from "./form-magang/TeamStepPersonel";
import TeamStepRingkasan from "./form-magang/TeamStepRingkasan";
import {
  getDraftKelompok,
  ajukanKelompok,
  deleteDraftKelompok,
} from "../../services/pendaftaranService";
import {
  MIN_JEDA_MULAI_MAGANG_HARI,
  validateTanggalLahir,
  validatePeriodeMagang,
} from "../../utils/dateValidation";

const CheckIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
  </svg>
);

const StepIndicator = ({ dk, step, stepLabels, onStepClick }) => {
  return (
    <div className="flex items-start w-full">
      {stepLabels.map((label, i) => {
        const isDone = i < step;
        const isActive = i === step;
        const isLast = i === stepLabels.length - 1;

        return (
          <div key={label} className={`flex items-center ${isLast ? "flex-none" : "flex-1"}`}>
            <button
              type="button"
              onClick={() => onStepClick && onStepClick(i)}
              className="flex flex-col items-center gap-2.5 shrink-0 cursor-pointer group focus:outline-none transition-transform"
              title={`Buka langkah ${i + 1}: ${label}`}
            >
              <div className="relative flex h-11 w-11 items-center justify-center">
                {isActive && (
                  <span className="absolute inset-0 rounded-full bg-[#00A5EC]/30 animate-ping" />
                )}
                <div
                  className={`relative flex h-11 w-11 items-center justify-center rounded-full text-sm font-extrabold transition-all duration-300 group-hover:scale-105 ${
                    isDone
                      ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-lg shadow-emerald-500/30"
                      : isActive
                      ? "bg-gradient-to-br from-[#004F9F] to-[#0B1442] text-white shadow-lg shadow-[#004F9F]/40 scale-110 ring-4 ring-[#00A5EC]/20"
                      : dk
                      ? "bg-white/5 border-2 border-white/10 text-slate-500 group-hover:border-white/30"
                      : "bg-white border-2 border-slate-200 text-slate-400 group-hover:border-slate-400"
                  }`}
                >
                  {isDone ? <CheckIcon /> : i + 1}
                </div>
              </div>
              <span
                className={`text-[10px] font-black uppercase tracking-wide whitespace-nowrap transition-colors duration-300 ${
                  isDone
                    ? "text-emerald-500"
                    : isActive
                    ? "text-[#004F9F] dark:text-sky-400"
                    : dk
                    ? "text-slate-600 group-hover:text-slate-400"
                    : "text-slate-400 group-hover:text-slate-600"
                }`}
              >
                {label}
              </span> 
            </button>

            {!isLast && (
              <div className={`flex-1 h-[3px] mx-1.5 mt-[-24px] rounded-full overflow-hidden ${dk ? "bg-white/10" : "bg-slate-200"}`}>
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-700 ease-out rounded-full"
                  style={{ width: isDone ? "100%" : "0%" }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// Skeleton placeholder yang tampil sekilas saat berpindah step
const StepLoadingSkeleton = ({ dk, surface }) => (
  <div className={`relative overflow-hidden rounded-2xl border p-6 md:p-8 shadow-xl ${surface}`}>
    <div className="flex items-start justify-between gap-3 mb-6">
      <div className="space-y-2">
        <div className={`h-4 w-40 rounded-full ${dk ? "bg-white/10" : "bg-slate-200"} animate-pulse`} />
        <div className={`h-3 w-56 rounded-full ${dk ? "bg-white/5" : "bg-slate-100"} animate-pulse`} />
      </div>
      <div className={`h-6 w-20 rounded-full ${dk ? "bg-white/10" : "bg-slate-200"} animate-pulse`} />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="space-y-2">
          <div className={`h-3 w-24 rounded-full ${dk ? "bg-white/10" : "bg-slate-200"} animate-pulse`} />
          <div className={`h-11 w-full rounded-xl ${dk ? "bg-white/5" : "bg-slate-100"} animate-pulse`} />
        </div>
      ))}
    </div>

    <div className="flex items-center justify-center gap-2 py-2">
      <div
        className={`h-4 w-4 rounded-full border-2 animate-spin ${
          dk ? "border-[#00A5EC]/25 border-t-[#00A5EC]" : "border-[#004F9F]/25 border-t-[#004F9F]"
        }`}
      />
      <span className={`text-xs font-semibold ${dk ? "text-slate-400" : "text-slate-500"}`}>Memuat langkah berikutnya...</span>
    </div>
  </div>
);

const TabFormMagang = ({
  dk, surface, txt, sub, inputCls, bidangOptions, bidangLoading, refreshBidang,
  bidangUpdatedAt,
  scrollContainerRef,
  hasRegistered, isRevisi: isRevisiProp, handleTabChange,
  kirimPendaftaranMagang, fetchStatus,
  user, status,
}) => {
  const isRevisi = isRevisiProp !== undefined ? isRevisiProp : status?.status_pendaftaran?.toLowerCase().includes("revisi");
  const formRootRef = useRef(null);
  const formCardTopRef = useRef(null);
  const stepTimerRef = useRef(null);
  const hasSteppedRef = useRef(false);
  const [step, setStep] = useState(0);
  const [stepLoading, setStepLoading] = useState(false);
  const [mode, setMode] = useState("individu");
  const [jumlahAnggota, setJumlahAnggota] = useState(2);
  const [draftKelompok, setDraftKelompok] = useState(null);
  const [activeMemberUrutan, setActiveMemberUrutan] = useState(2);
  const [kategori, setKategori] = useState(
    () => status?.kategori_pendaftar || ""
  );
  const [form, setForm] = useState(() => ({
    nama_lengkap: status?.nama_lengkap || user?.nama || "",
    email: status?.email || user?.email || "",
    nomor_hp: status?.nomor_hp || status?.no_hp || user?.no_hp || "",
    alamat_lengkap: status?.alamat_lengkap || "",
    tempat_lahir: status?.tempat_lahir || "",
    tanggal_lahir: status?.tanggal_lahir ? status.tanggal_lahir.split("T")[0] : "",
    jenis_kelamin: status?.jenis_kelamin || "Laki-laki",
    npm_nim: status?.npm_nim || "",
    asal_kampus: status?.asal_kampus || user?.institusi || "",
    fakultas: status?.fakultas || "",
    program_studi: status?.program_studi || "",
    semester: status?.semester || "",
    nisn: status?.nisn || "",
    asal_sekolah: status?.asal_sekolah || user?.institusi || "",
    kelas: status?.kelas || "",
    jurusan_sekolah: status?.jurusan_sekolah || "",
    posisi_bidang: status?.posisi_bidang || "",
    tanggal_mulai: status?.tanggal_mulai ? status.tanggal_mulai.split("T")[0] : "",
    tanggal_selesai: status?.tanggal_selesai ? status.tanggal_selesai.split("T")[0] : "",
  }));
  const [files, setFiles] = useState({
    cv: null, surat_pengantar: null, transkrip: null,
    portofolio: null, pas_foto: null, proposal_magang: null,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Pulihkan draf pendaftaran kelompok yang belum selesai jika ada
  useEffect(() => {
    if (hasRegistered || isRevisi) return;
    let active = true;
    getDraftKelompok()
      .then((res) => {
        if (!active || !res?.data) return;
        const draf = res.data;
        setDraftKelompok(draf);
        setMode("kelompok");
        if (draf.kategori_pendaftar) setKategori(draf.kategori_pendaftar);
        if (draf.jumlah_anggota >= 2) setJumlahAnggota(draf.jumlah_anggota);

        const anggotaList = draf.anggota || [];
        const hasKetua = anggotaList.some((a) => a.urutan_anggota === 1);
        const total = draf.jumlah_anggota || 2;
        let firstMissingMember = null;
        for (let u = 2; u <= total; u += 1) {
          if (!anggotaList.some((a) => a.urutan_anggota === u)) {
            firstMissingMember = u;
            break;
          }
        }

        hasSteppedRef.current = true;
        if (!hasKetua) {
          setStep(2);
        } else if (firstMissingMember !== null) {
          setActiveMemberUrutan(firstMissingMember);
          setStep(3);
        } else {
          setStep(4);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasRegistered, isRevisi]);

  // Sinkronisasi data saat user atau status dimuat
  const syncKey = `${status?.id || ""}_${status?.kategori_pendaftar || ""}_${user?.id || ""}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (status?.kategori_pendaftar && !kategori) {
      setKategori(status.kategori_pendaftar);
    }
    setForm((prev) => ({
      nama_lengkap: prev.nama_lengkap || status?.nama_lengkap || user?.nama || "",
      email: prev.email || status?.email || user?.email || "",
      nomor_hp: prev.nomor_hp || status?.nomor_hp || status?.no_hp || user?.no_hp || "",
      alamat_lengkap: prev.alamat_lengkap || status?.alamat_lengkap || "",
      tempat_lahir: prev.tempat_lahir || status?.tempat_lahir || "",
      tanggal_lahir: prev.tanggal_lahir || (status?.tanggal_lahir ? status.tanggal_lahir.split("T")[0] : ""),
      jenis_kelamin: prev.jenis_kelamin || status?.jenis_kelamin || "Laki-laki",
      npm_nim: prev.npm_nim || status?.npm_nim || "",
      asal_kampus: prev.asal_kampus || status?.asal_kampus || user?.institusi || "",
      fakultas: prev.fakultas || status?.fakultas || "",
      program_studi: prev.program_studi || status?.program_studi || "",
      semester: prev.semester || status?.semester || "",
      nisn: prev.nisn || status?.nisn || "",
      asal_sekolah: prev.asal_sekolah || status?.asal_sekolah || user?.institusi || "",
      kelas: prev.kelas || status?.kelas || "",
      jurusan_sekolah: prev.jurusan_sekolah || status?.jurusan_sekolah || "",
      posisi_bidang: prev.posisi_bidang || status?.posisi_bidang || "",
      tanggal_mulai: prev.tanggal_mulai || (status?.tanggal_mulai ? status.tanggal_mulai.split("T")[0] : ""),
      tanggal_selesai: prev.tanggal_selesai || (status?.tanggal_selesai ? status.tanggal_selesai.split("T")[0] : ""),
    }));
  }

  const scrollFormToFormTop = useCallback((behavior = "smooth") => {
    const target = formCardTopRef.current;
    const scroller =
      scrollContainerRef?.current ||
      formRootRef.current?.closest("main");
    if (!target) return;

    const gap = 16;
    if (scroller && typeof scroller.scrollTo === "function") {
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const top = Math.max(0, scroller.scrollTop + (targetRect.top - scrollerRect.top) - gap);
      scroller.scrollTo({ top, behavior });
    } else if (typeof window !== "undefined") {
      const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - gap);
      window.scrollTo({ top, behavior });
    }
  }, [scrollContainerRef]);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current) clearTimeout(stepTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasSteppedRef.current || stepLoading) return;
    const rafId = requestAnimationFrame(() => {
      scrollFormToFormTop("instant");
    });
    return () => cancelAnimationFrame(rafId);
  }, [step, activeMemberUrutan, stepLoading, mode, scrollFormToFormTop]);

  const runStepTransition = useCallback((applyFn) => {
    hasSteppedRef.current = true;
    if (stepTimerRef.current) clearTimeout(stepTimerRef.current);
    scrollFormToFormTop("smooth");
    setError("");
    setStepLoading(true);
    stepTimerRef.current = setTimeout(() => {
      applyFn();
      setStepLoading(false);
    }, 320);
  }, [scrollFormToFormTop]);

  // Pindah step dengan jeda loading skeleton agar setiap perpindahan terasa halus.
  const goToStep = (targetStep, draftOverride = null) => {
    const activeDraft = draftOverride || draftKelompok;
    if (mode === "kelompok") {
      if (targetStep >= 1 && !kategori) {
        toastError("Pilih kategori pendaftar terlebih dahulu.");
        return;
      }
      if (targetStep >= 2 && !activeDraft?.id) {
        toastError("Simpan informasi & berkas kolektif tim pada Langkah 2 terlebih dahulu.");
        return;
      }
      if (targetStep >= 3) {
        const hasKetua = (activeDraft?.anggota || []).some((a) => a.urutan_anggota === 1);
        if (!hasKetua) {
          toastError("Simpan data & berkas Ketua Tim pada Langkah 3 terlebih dahulu.");
          return;
        }
      }
      if (targetStep >= 4) {
        const anggotaCount = (activeDraft?.anggota || []).filter(
          (a) => a.urutan_anggota >= 1 && a.urutan_anggota <= jumlahAnggota
        ).length;
        if (anggotaCount < jumlahAnggota) {
          toastError("Lengkapi data seluruh anggota tim terlebih dahulu.");
          return;
        }
      }
    }
    runStepTransition(() => setStep(targetStep));
  };

  const handleModeChange = async (nextMode) => {
    if (nextMode === mode) return;
    if (nextMode === "individu" && draftKelompok?.id) {
      const ok = await confirmDialog({
        title: "Beralih ke Pendaftaran Mandiri?",
        text: "Draf pendaftaran kelompok Anda beserta berkas yang belum diajukan akan dihapus.",
        confirmText: "Ya, Hapus Draf & Beralih",
        icon: "warning",
        danger: true,
      });
      if (!ok.isConfirmed) return;
      try {
        await deleteDraftKelompok();
        setDraftKelompok(null);
      } catch (err) {
        toastError(err.response?.data?.message || "Gagal menghapus draf kelompok.");
        return;
      }
    }
    setMode(nextMode);
    setStep(0);
    setError("");
  };

  const handleResetDraftKelompok = async () => {
    if (!draftKelompok?.id) return;
    const ok = await confirmDialog({
      title: "Batalkan & Hapus Draf Tim?",
      text: "Seluruh data anggota dan berkas sementara di draf kelompok ini akan dihapus permanen.",
      confirmText: "Ya, Hapus Draf",
      icon: "warning",
      danger: true,
    });
    if (!ok.isConfirmed) return;
    try {
      await deleteDraftKelompok();
      setDraftKelompok(null);
      setStep(0);
      toastSuccess("Draf pendaftaran kelompok berhasil dihapus");
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal menghapus draf kelompok.");
    }
  };

  const handleAdvanceMemberAfterSave = (savedUrutan, latestDraft) => {
    const targetDraft = latestDraft || draftKelompok;
    const total = targetDraft?.jumlah_anggota || jumlahAnggota;
    if (savedUrutan === 1) {
      runStepTransition(() => {
        setActiveMemberUrutan(2);
        setStep(3);
      });
      return;
    }
    if (savedUrutan < total) {
      runStepTransition(() => setActiveMemberUrutan(savedUrutan + 1));
      return;
    }
    runStepTransition(() => setStep(4));
  };

  const handleSubmitKelompok = async () => {
    setError("");
    if (refreshBidang) await refreshBidang(true);

    const confirmRes = await confirmDialog({
      title: `Ajukan Pendaftaran Tim (${jumlahAnggota} Orang)?`,
      text: "Pastikan seluruh data tim, bidang penempatan, dan berkas sudah benar. Data akan dikunci selama proses verifikasi admin.",
      confirmText: "Ya, Ajukan Tim Sekarang",
      icon: "question",
    });
    if (!confirmRes.isConfirmed) return;

    setLoading(true);
    try {
      await ajukanKelompok();
      setDraftKelompok(null);
      await fetchStatus();
      if (refreshBidang) refreshBidang(true);
      toastSuccess("Pendaftaran tim berhasil diajukan");
      handleTabChange("dashboard");
    } catch (err) {
      if (refreshBidang) refreshBidang(true);
      const errorMsg = err.response?.data?.message || "Gagal mengajukan pendaftaran kelompok.";
      setError(errorMsg);
      toastError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSetKategori = (newKategori) => {
    setKategori(newKategori);
    setForm(p => ({
      ...p,
      npm_nim: "", asal_kampus: "", fakultas: "", program_studi: "", semester: "",
      nisn: "", asal_sekolah: "", kelas: "", jurusan_sekolah: "",
    }));
    setFiles(p => ({ ...p, proposal_magang: null }));
  };

  const handleFileChange = (key, file) => {
    if (file && file.size > 2 * 1024 * 1024) {
      toastError("Ukuran file maksimal 2 MB.");
      return;
    }
    setFiles(p => ({ ...p, [key]: file }));
  };

  const handleSubmit = async () => {
    setError("");

    const tglLahirCheck = validateTanggalLahir(form.tanggal_lahir);
    if (!tglLahirCheck.valid) {
      toastError(tglLahirCheck.message);
      goToStep(1);
      return;
    }

    const periodeCheck = validatePeriodeMagang(form.tanggal_mulai, form.tanggal_selesai, {
      minStartDays: MIN_JEDA_MULAI_MAGANG_HARI,
    });
    if (!periodeCheck.valid) {
      toastError(periodeCheck.message || "Periode magang wajib diisi dengan minimal durasi 1 bulan (30 hari).");
      goToStep(3);
      return;
    }

    const result = await confirmDialog({
      title: "Kirim permohonan magang?",
      text: "Pastikan data dan dokumen sudah benar. Data tidak dapat diubah setelah dikirim.",
      confirmText: "Ya, Kirim",
      icon: "question",
    });
    if (!result.isConfirmed) return;

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("kategori_pendaftar", kategori);
      Object.entries(form).forEach(([k, v]) => fd.append(k, v || ""));
      Object.entries(files).forEach(([k, v]) => { if (v) fd.append(`file_${k}`, v); });

      await kirimPendaftaranMagang(fd);
      await fetchStatus();
      toastSuccess("Pendaftaran berhasil dikirim");
      handleTabChange("dashboard");
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Gagal mengirim pendaftaran.";
      setError(errorMsg);
      toastError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (hasRegistered && !isRevisi) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className={`text-2xl font-black tracking-tight ${txt}`}>Ajukan Permohonan Magang</h2>
          <p className={`mt-1.5 text-xs ${sub}`}>Formulir pengajuan permohonan magang Diskominfo Kabupaten Ponorogo.</p>
        </div>
        <div className={`rounded-2xl border p-8 sm:p-12 text-center shadow-sm ${surface} flex flex-col items-center justify-center`}>
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl shadow-inner ${dk ? "bg-white/5 border border-white/10" : "bg-slate-100 border border-slate-200"}`}>
            <Lock className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className={`mt-5 text-base sm:text-lg font-black tracking-tight ${txt}`}>Formulir Terkunci</h3>
          <p className={`mt-2 text-xs sm:text-[13px] leading-relaxed max-w-md mx-auto ${sub}`}>
            Berkas pendaftaran magang Anda sudah diajukan dan saat ini sedang dalam proses verifikasi. Silakan pantau perkembangan status verifikasi Anda melalui halaman Dashboard.
          </p>
          <button
            type="button"
            onClick={() => handleTabChange("dashboard")}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300 cursor-pointer"
          >
            <span>Kembali ke Dashboard</span>
          </button>
        </div>
      </div>
    );
  }

  const stepLabels =
    mode === "kelompok"
      ? ["Pendaftar & Tim", "Info & Berkas Tim", "Data Ketua", "Anggota Tim", "Ringkasan Tim"]
      : ["Pendaftar", "Data Diri", "Data Pendidikan", "Data Magang", "Dokumen"];

  return (
    <div ref={formRootRef} className="space-y-6 sm:space-y-8">
      <div className={`rounded-2xl overflow-hidden border shadow-xl shadow-[#0B1442]/10 ${dk ? "border-white/5" : "border-slate-200/80"}`}>
        <div className="relative bg-gradient-to-r from-[#030712] via-[#0B1442] to-[#1E3A8A] p-7 text-white">
          {/* Glow Ambient Lights */}
          <div className="absolute right-12 bottom-[-20px] w-64 h-64 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none animate-pulse" />
          <div className="absolute left-[20%] top-[-20px] w-48 h-48 rounded-full bg-indigo-500/20 blur-2xl pointer-events-none" />
          <FileText className="absolute right-8 top-1/2 -translate-y-1/2 w-28 h-28 opacity-[0.06] text-sky-400 pointer-events-none transform rotate-6" strokeWidth={1} />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-[#00A5EC] mb-2.5 bg-white/5 border border-white/10 rounded-full px-3 py-1 backdrop-blur-md">
              <Sparkles className="w-3 h-3 text-[#00A5EC] animate-pulse" />
              <span>{mode === "kelompok" ? "Formulir Pendaftaran Kelompok" : "Formulir Pendaftaran"}</span>
            </div>

            <h2 className="text-3xl font-black tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,165,236,0.2)]">Ajukan Permohonan Magang</h2>
            <p className="text-xs text-white/70 mt-2 font-sans max-w-xl leading-relaxed">
              Lengkapi setiap langkah dengan data yang benar untuk menyelesaikan proses pendaftaran magang Anda di Diskominfo Kabupaten Ponorogo.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-sm px-3.5 py-1.5 text-[10px] font-extrabold text-white border border-white/15 shadow-inner">
                Langkah {step + 1} dari {stepLabels.length}: <span className="text-[#00A5EC] font-black">{stepLabels[step]}</span>
              </div>
              {mode === "kelompok" && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#00A5EC]/20 border border-[#00A5EC]/30 px-3 py-1.5 text-[10px] font-extrabold text-[#7fe2ff]">
                  <Users className="w-3 h-3" />
                  Mode Tim · {jumlahAnggota} Orang
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={`p-5 ${surface}`}>
          <StepIndicator dk={dk} step={step} stepLabels={stepLabels} onStepClick={goToStep} />
        </div>
      </div>

      {mode === "kelompok" && draftKelompok?.id && (
        <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          dk ? "border-[#00A5EC]/25 bg-[#00A5EC]/10 text-sky-300" : "border-sky-200 bg-sky-50 text-[#004F9F]"
        }`}>
          <div className="text-xs">
            <span className="font-extrabold">Draf Tim Aktif ({draftKelompok.kode_tim})</span>
            <span className="mx-1.5">·</span>
            <span>Progres disimpan bertahap per personel di server.</span>
          </div>
          <button
            type="button"
            onClick={handleResetDraftKelompok}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
              dk ? "bg-red-500/20 text-red-300 hover:bg-red-500/30" : "bg-white text-red-600 border border-red-200 hover:bg-red-50"
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Batalkan Draf Tim
          </button>
        </div>
      )}

      <div ref={formCardTopRef} className="scroll-mt-4">
        {stepLoading ? (
          <div className="animate-[fadeslide_0.25s_ease-out]">
            <StepLoadingSkeleton dk={dk} surface={surface} />
          </div>
        ) : mode === "kelompok" ? (
        <div key={`tim_${step}_${activeMemberUrutan}`} className="animate-[fadeslide_0.35s_ease-out]">
          {step === 0 && (
            <StepPilihKategori
              dk={dk}
              surface={surface}
              txt={txt}
              sub={sub}
              kategori={kategori}
              setKategori={handleSetKategori}
              mode={mode}
              onModeChange={handleModeChange}
              jumlahAnggota={jumlahAnggota}
              setJumlahAnggota={setJumlahAnggota}
              onNext={() => goToStep(1)}
            />
          )}
          {step === 1 && (
            <TeamStepInfoKolektif
              dk={dk}
              surface={surface}
              txt={txt}
              sub={sub}
              inputCls={inputCls}
              kategori={kategori}
              jumlahAnggota={jumlahAnggota}
              bidangOptions={bidangOptions}
              bidangLoading={bidangLoading}
              refreshBidang={refreshBidang}
              bidangUpdatedAt={bidangUpdatedAt}
              user={user}
              draft={draftKelompok}
              onSavedDraft={(d) => setDraftKelompok(d)}
              onBack={() => goToStep(0)}
              onNext={(savedDraft) => goToStep(2, savedDraft)}
            />
          )}
          {step === 2 && (
            <TeamStepPersonel
              dk={dk}
              surface={surface}
              txt={txt}
              sub={sub}
              inputCls={inputCls}
              kategori={kategori}
              jumlahAnggota={jumlahAnggota}
              isKetuaStep
              activeUrutan={1}
              draft={draftKelompok}
              user={user}
              onSavedDraft={(d) => setDraftKelompok(d)}
              onAdvanceAfterSave={(urutan, latestDraft) => handleAdvanceMemberAfterSave(urutan, latestDraft)}
              onBack={() => goToStep(1)}
            />
          )}
          {step === 3 && (
            <TeamStepPersonel
              dk={dk}
              surface={surface}
              txt={txt}
              sub={sub}
              inputCls={inputCls}
              kategori={kategori}
              jumlahAnggota={jumlahAnggota}
              isKetuaStep={false}
              activeUrutan={activeMemberUrutan}
              draft={draftKelompok}
              user={user}
              onSavedDraft={(d) => setDraftKelompok(d)}
              onAdvanceAfterSave={(urutan, latestDraft) => handleAdvanceMemberAfterSave(urutan, latestDraft)}
              onBack={() => {
                if (activeMemberUrutan > 2) {
                  runStepTransition(() => setActiveMemberUrutan((u) => Math.max(2, u - 1)));
                } else {
                  goToStep(2);
                }
              }}
            />
          )}
          {step === 4 && (
            <TeamStepRingkasan
              dk={dk}
              surface={surface}
              txt={txt}
              sub={sub}
              draft={draftKelompok}
              jumlahAnggota={jumlahAnggota}
              bidangOptions={bidangOptions}
              refreshBidang={refreshBidang}
              bidangUpdatedAt={bidangUpdatedAt}
              error={error}
              loading={loading}
              onEditInfo={() => goToStep(1)}
              onEditMember={(urutan) => {
                if (urutan === 1) {
                  goToStep(2);
                } else {
                  runStepTransition(() => {
                    setActiveMemberUrutan(urutan);
                    setStep(3);
                  });
                }
              }}
              onBack={() => {
                runStepTransition(() => {
                  setActiveMemberUrutan(jumlahAnggota);
                  setStep(3);
                });
              }}
              onSubmit={handleSubmitKelompok}
            />
          )}
        </div>
      ) : (
        <div key={step} className="animate-[fadeslide_0.35s_ease-out]">
          {step === 0 && (
            <StepPilihKategori
              dk={dk}
              surface={surface}
              txt={txt}
              sub={sub}
              kategori={kategori}
              setKategori={handleSetKategori}
              mode={mode}
              onModeChange={handleModeChange}
              jumlahAnggota={jumlahAnggota}
              setJumlahAnggota={setJumlahAnggota}
              onNext={() => goToStep(1)}
            />
          )}
          {step === 1 && (
            <StepDataDiri dk={dk} surface={surface} txt={txt} sub={sub} inputCls={inputCls} kategori={kategori} form={form} setForm={setForm} onNext={() => goToStep(2)} onBack={() => goToStep(0)} />
          )}
          {step === 2 && (
            <StepDataPendidikan dk={dk} surface={surface} txt={txt} sub={sub} inputCls={inputCls} kategori={kategori} form={form} setForm={setForm} onNext={() => goToStep(3)} onBack={() => goToStep(1)} />
          )}
          {step === 3 && (
            <StepDataMagang dk={dk} surface={surface} txt={txt} sub={sub} inputCls={inputCls} bidangOptions={bidangOptions} bidangLoading={bidangLoading} refreshBidang={refreshBidang} bidangUpdatedAt={bidangUpdatedAt} kategori={kategori} form={form} setForm={setForm} onNext={() => goToStep(4)} onBack={() => goToStep(2)} />
          )}
          {step === 4 && (
            <StepDokumen dk={dk} surface={surface} txt={txt} sub={sub} kategori={kategori} files={files} onFileChange={handleFileChange} onSubmit={handleSubmit} onBack={() => goToStep(3)} error={error} loading={loading} hasRegistered={hasRegistered} onKembaliDashboard={() => handleTabChange("dashboard")} />
          )}
        </div>
      )}
      </div>

      <style>{`
        @keyframes fadeslide {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default TabFormMagang;