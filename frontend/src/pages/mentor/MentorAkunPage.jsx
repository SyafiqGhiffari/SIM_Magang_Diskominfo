import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import MentorLayout from "../../layouts/MentorLayout";
import { useManajemenTheme } from "../../context/useManajemenTheme";
import {
  getMe,
  gantiPasswordAdmin,
  uploadFotoAdmin,
  hapusFotoAdmin,
  updateProfilAdmin,
  requestGantiEmailManajemen,
  verifikasiGantiEmailManajemen,
  getRiwayatLoginPeserta,
} from "../../services/authService";
import { confirmDialog, toastSuccess, toastError } from "../../utils/swal";
import { getFileUrl } from "../../utils/fileUrl";
import { updateAuthUser } from "../../utils/authStorage";
import FotoProfilModal from "../../components/manajemen/shared/FotoProfilModal";
import GantiEmailModal from "../../components/manajemen/shared/akun/GantiEmailModal";
import TabProfilMentor from "../../components/manajemen/mentor/akun/tabs/TabProfilMentor";
import TabKeamanan from "../../components/manajemen/shared/akun/TabKeamanan";
import TabNotifikasiMentor from "../../components/manajemen/mentor/akun/tabs/TabNotifikasiMentor";
import {
  UserCheck,
  Camera,
  Trash2,
  Briefcase,
  Mail,
  RefreshCw,
  Lock,
  BellRing,
  Smartphone,
  Laptop,
  GraduationCap,
  Users,
  Layers,
} from "lucide-react";

export const MentorAkunPage = () => {
  const { isDark } = useManajemenTheme();
  const dk = isDark;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [loginHistories, setLoginHistories] = useState([]);

  // ── Profil Form State ──
  const [profilForm, setProfilForm] = useState({
    nama: "",
    email: "",
    no_hp: "",
    nip: "",
    jabatan: "",
  });
  const [savingProfil, setSavingProfil] = useState(false);

  // ── Fetch Riwayat Login ──
  useEffect(() => {
    let isMounted = true;
    getRiwayatLoginPeserta()
      .then((res) => {
        if (isMounted && res.data?.data) {
          setLoginHistories(res.data.data);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  // ── Fetch Profile ──
  useEffect(() => {
    let isMounted = true;
    const loadProfile = async () => {
      try {
        const res = await getMe();
        if (isMounted) {
          const data = res.data?.data || null;
          setProfile(data);
          setProfilForm({
            nama: data?.nama || "",
            email: data?.email || "",
            no_hp: data?.no_hp || "",
            nip: data?.nip || "",
            jabatan: data?.jabatan || "",
          });
        }
      } catch {
        if (isMounted) {
          toastError("Gagal memuat profil akun mentor.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadProfile();
    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  // ── Pengecekan Perubahan Data Profil Per Kolom (Dirty State) ──
  const isProfilFieldChanged = useCallback(
    (fieldKey) => {
      if (!profile) return false;
      const cur = (profilForm[fieldKey] || "").trim();
      const orig = (profile[fieldKey] || "").trim();
      return cur !== orig;
    },
    [profilForm, profile]
  );

  const handleBatalProfilField = (fieldKey) => {
    if (!profile) return;
    setProfilForm((prev) => ({ ...prev, [fieldKey]: profile[fieldKey] || "" }));
  };

  // ── Simpan Pembaruan Profil Mentor ──
  const handleSimpanProfil = async (e) => {
    e.preventDefault();
    if (!profile) return;

    if (!profilForm.nama.trim()) {
      toastError("Nama lengkap resmi wajib diisi.");
      return;
    }

    const result = await confirmDialog({
      title: "Simpan Perubahan Akun?",
      text: "Informasi profil mentor Anda akan diperbarui.",
      confirmText: "Ya, Simpan",
      cancelText: "Batal",
      icon: "question",
    });

    if (!result.isConfirmed) return;

    setSavingProfil(true);
    try {
      const res = await updateProfilAdmin({
        nama: profilForm.nama.trim(),
        email: profile?.email || profilForm.email || "",
        no_hp: (profilForm.no_hp || "").trim(),
        nip: (profilForm.nip || "").trim(),
        jabatan: (profilForm.jabatan || "").trim(),
      });
      const updated = res.data?.data || res.data;
      setProfile((prev) => ({ ...prev, ...updated }));
      updateAuthUser(updated);
      window.dispatchEvent(new CustomEvent("sim_auth_user_updated"));
      window.dispatchEvent(new Event("storage"));
      toastSuccess("Informasi profil mentor berhasil diperbarui!");
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal memperbarui informasi akun.");
    } finally {
      setSavingProfil(false);
    }
  };

  // ── Tab State: "profil" | "keamanan" | "notifikasi" ──
  const [activeTab, setActiveTab] = useState("profil");

  // ── Password Form State ──
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordLastUpdated, setPasswordLastUpdated] = useState(null);

  // ── Realtime Password Strength & Requirement Verification ──
  const passwordStrength = useMemo(() => {
    const pwd = passwordForm.newPassword || "";
    const len = pwd.length;
    const hasMinLen = len >= 8;
    const hasUpper = /[A-Z]/.test(pwd);
    const hasLower = /[a-z]/.test(pwd);
    const hasUpperLower = hasUpper && hasLower;
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

    const criteriaMet = [hasMinLen, hasUpperLower, hasNumber, hasSpecial].filter(Boolean).length;

    if (!pwd) {
      return {
        score: 0,
        percent: 0,
        label: "Belum Diisi",
        statusText: "Belum Diisi",
        colorText: "text-slate-400 dark:text-slate-500",
        barColor: "bg-slate-200 dark:bg-white/10",
        activeBars: 0,
        hasMinLen: false,
        hasUpperLower: false,
        hasNumber: false,
        hasSpecial: false,
        len: 0,
      };
    }

    if (criteriaMet <= 1) {
      return {
        score: 1,
        percent: 25,
        label: "Lemah (Perlu Ditingkatkan)",
        statusText: "Lemah",
        colorText: "text-rose-500",
        barColor: "bg-rose-500",
        activeBars: 1,
        hasMinLen,
        hasUpperLower,
        hasNumber,
        hasSpecial,
        len,
      };
    }

    if (criteriaMet === 2) {
      return {
        score: 2,
        percent: 50,
        label: "Cukup (Bisa Ditingkatkan)",
        statusText: "Cukup",
        colorText: "text-amber-500",
        barColor: "bg-amber-500",
        activeBars: 2,
        hasMinLen,
        hasUpperLower,
        hasNumber,
        hasSpecial,
        len,
      };
    }

    if (criteriaMet === 3) {
      return {
        score: 3,
        percent: 75,
        label: "Kuat (Aman)",
        statusText: "Kuat (Aman)",
        colorText: "text-[#004F9F] dark:text-sky-400",
        barColor: "bg-[#004F9F] dark:bg-sky-500",
        activeBars: 3,
        hasMinLen,
        hasUpperLower,
        hasNumber,
        hasSpecial,
        len,
      };
    }

    return {
      score: 4,
      percent: 100,
      label: "Sangat Kuat (Sangat Aman)",
      statusText: "Sangat Kuat (Sangat Aman)",
      colorText: "text-emerald-600 dark:text-emerald-400",
      barColor: "bg-emerald-500 dark:bg-emerald-400",
      activeBars: 4,
      hasMinLen,
      hasUpperLower,
      hasNumber,
      hasSpecial,
      len,
    };
  }, [passwordForm.newPassword]);

  // ── Informasi Sesi Login & Perangkat Pengguna ──
  const deviceInfo = useMemo(() => {
    if (typeof window === "undefined") {
      return { device: "Perangkat Komputer", browser: "Browser Web", icon: Laptop };
    }
    const ua = navigator.userAgent || "";
    let device = "Laptop / Komputer Windows";
    let icon = Laptop;
    if (/android/i.test(ua)) {
      device = "Smartphone Android";
      icon = Smartphone;
    } else if (/iphone|ipad|ipod/i.test(ua)) {
      device = "Perangkat iOS (Apple)";
      icon = Smartphone;
    } else if (/windows/i.test(ua)) {
      device = "Laptop / Komputer Windows";
      icon = Laptop;
    } else if (/macintosh|mac os x/i.test(ua)) {
      device = "MacBook / iMac (macOS)";
      icon = Laptop;
    } else if (/linux/i.test(ua)) {
      device = "Perangkat Linux OS";
      icon = Laptop;
    }

    let browser = "Google Chrome";
    if (/edg/i.test(ua)) browser = "Microsoft Edge";
    else if (/firefox/i.test(ua)) browser = "Mozilla Firefox";
    else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = "Apple Safari";
    else if (/opera|opr/i.test(ua)) browser = "Opera Browser";

    return { device, browser, icon };
  }, []);

  const lastPasswordUpdateText = useMemo(() => {
    const rawTime = passwordLastUpdated || profile?.password_changed_at;
    if (rawTime) {
      try {
        const updateDate = new Date(rawTime);
        const now = new Date();
        const diffMs = now - updateDate;
        const diffMinutes = Math.floor(diffMs / 60000);
        if (diffMinutes < 1) return "Baru saja";
        if (diffMinutes < 60) return `${diffMinutes} menit yang lalu`;
        if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)} jam yang lalu`;
        const diffDays = Math.floor(diffMinutes / 1440);
        if (diffDays === 1) return "Kemarin";
        if (diffDays < 7) return `${diffDays} hari yang lalu`;
        if (diffDays < 30) return `${Math.floor(diffDays / 7)} minggu yang lalu`;
        const diffMonths = Math.floor(diffDays / 30);
        return `${diffMonths} bulan yang lalu`;
      } catch {
        return "Baru saja";
      }
    }
    return "Belum diubah";
  }, [profile?.password_changed_at, passwordLastUpdated]);

  const handleLupaPasswordClick = () => {
    confirmDialog({
      title: "Lupa Kata Sandi?",
      text: "Untuk mengatur ulang kata sandi pembimbing lapangan yang terlupa, Anda dapat menggunakan fitur 'Lupa Kata Sandi' pada halaman login atau menghubungi Administrator Diskominfo Ponorogo.",
      confirmText: "Mengerti",
      showCancelButton: false,
      icon: "info",
    });
  };

  // ── Simpan Ganti Password ──
  const handleGantiPassword = async (e) => {
    e.preventDefault();
    const { oldPassword, newPassword, confirmPassword } = passwordForm;

    if (!oldPassword) {
      toastError("Kata sandi lama wajib diisi.");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      toastError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword)) {
      toastError("Kata sandi baru harus memadukan kombinasi huruf besar dan kecil.");
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      toastError("Kata sandi baru harus mengandung minimal 1 angka (0-9).");
      return;
    }
    if (!/[^A-Za-z0-9]/.test(newPassword)) {
      toastError("Kata sandi baru harus mengandung minimal 1 simbol khusus (!@#$%^&*).");
      return;
    }
    if (newPassword !== confirmPassword) {
      toastError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    const result = await confirmDialog({
      title: "Perbarui Kata Sandi Mentor?",
      text: "Apakah Anda yakin ingin memperbarui kata sandi akun mentor Anda?",
      confirmText: "Ya, Perbarui Sandi",
      cancelText: "Batal",
      icon: "question",
    });

    if (!result.isConfirmed) return;

    setSavingPassword(true);
    try {
      const res = await gantiPasswordAdmin({
        oldPassword,
        newPassword,
        confirmPassword,
      });
      const newPwdTime = res?.data?.data?.password_changed_at || new Date().toISOString();
      setPasswordLastUpdated(newPwdTime);
      setProfile((prev) => (prev ? { ...prev, password_changed_at: newPwdTime } : prev));
      toastSuccess("Kata sandi berhasil diubah! Gunakan kata sandi baru untuk sesi login berikutnya.");
      setPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal mengubah kata sandi.");
    } finally {
      setSavingPassword(false);
    }
  };

  // ── Foto Profil & Crop Modal ──
  const [fotoLoading, setFotoLoading] = useState(false);
  const [fotoDeleteLoading, setFotoDeleteLoading] = useState(false);
  const [fotoModalLoading, setFotoModalLoading] = useState(false);
  const [fotoPreview, setFotoPreview] = useState(null);

  const [showFotoModal, setShowFotoModal] = useState(false);
  const [cropSrc, setCropSrc] = useState(null);
  const [cropZoom, setCropZoom] = useState(100);
  const [cropPos, setCropPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const cropFileInputRef = useRef(null);
  const cropImgRef = useRef(null);

  // ── Drag handler untuk crop ──
  const handleDragStart = (e) => {
    setIsDragging(true);
    const point = e.touches ? e.touches[0] : e;
    dragStart.current = {
      x: point.clientX - cropPos.x,
      y: point.clientY - cropPos.y,
    };
  };

  useEffect(() => {
    if (!isDragging) return;
    const move = (e) => {
      if (e.cancelable && e.type === "touchmove") e.preventDefault();
      const point = e.touches ? e.touches[0] : e;
      setCropPos({
        x: point.clientX - dragStart.current.x,
        y: point.clientY - dragStart.current.y,
      });
    };
    const up = () => setIsDragging(false);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
    };
  }, [isDragging]);

  const handleOpenCropModal = async () => {
    const existingLocal = fotoPreview;
    const existingServerPath = profile?.foto_profil
      ? getFileUrl(profile.foto_profil)
      : null;

    if (existingLocal) {
      setCropSrc(existingLocal);
      setCropZoom(100);
      setCropPos({ x: 0, y: 0 });
      setShowFotoModal(true);
      return;
    }

    if (existingServerPath) {
      try {
        setFotoModalLoading(true);
        const resp = await fetch(existingServerPath);
        const blob = await resp.blob();
        setCropSrc(URL.createObjectURL(blob));
        setCropZoom(100);
        setCropPos({ x: 0, y: 0 });
        setShowFotoModal(true);
      } catch {
        cropFileInputRef.current?.click();
      } finally {
        setFotoModalLoading(false);
      }
      return;
    }

    cropFileInputRef.current?.click();
  };

  const handleCropFileSelected = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const allowed = ["image/jpeg", "image/jpg", "image/png"];
    if (!allowed.includes(f.type)) {
      toastError("Format foto harus JPEG, JPG, atau PNG.");
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      toastError("Ukuran foto maksimal 2 MB.");
      return;
    }
    setCropSrc(URL.createObjectURL(f));
    setCropZoom(100);
    setCropPos({ x: 0, y: 0 });
    setShowFotoModal(true);
    e.target.value = "";
  };

  const handleSimpanPerubahanFoto = async () => {
    const img = cropImgRef.current;
    if (!img) return;
    try {
      const natW = img.naturalWidth;
      const natH = img.naturalHeight;

      if (!natW || !natH) {
        toastError("Gambar belum selesai dimuat, coba lagi sebentar.");
        return;
      }

      // Ambil ukuran sebenarnya dari crop box di layar (160px di mobile, 224px di desktop)
      const container = img.parentElement;
      const boxSize = container?.offsetWidth || 224;

      const outputSize = 512;
      const outputScale = outputSize / boxSize;
      const zoomRatio = cropZoom / 100;

      // Menghitung dimensi gambar berbasis object-contain (Math.min) agar 100% presisi sesuai tampilan pratinjau asli
      const scaleContain = Math.min(boxSize / natW, boxSize / natH);
      const renderedW = natW * scaleContain;
      const renderedH = natH * scaleContain;

      // Ukuran gambar setelah di-zoom dan diproyeksikan ke output canvas
      const drawW = renderedW * zoomRatio * outputScale;
      const drawH = renderedH * zoomRatio * outputScale;

      // Posisi X & Y di canvas dengan mempertimbangkan offset drag pengguna
      const drawX = (outputSize - drawW) / 2 + cropPos.x * outputScale;
      const drawY = (outputSize - drawH) / 2 + cropPos.y * outputScale;

      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outputSize, outputSize);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            toastError("Gagal memproses foto. Silakan coba unggah foto baru.");
            return;
          }
          const file = new File([blob], "foto-profil.jpg", { type: "image/jpeg" });
          setFotoPreview(URL.createObjectURL(blob));

          const formData = new FormData();
          formData.append("foto_profil", file);

          setFotoLoading(true);
          uploadFotoAdmin(formData)
            .then((res) => {
              const newPath = res.data?.data?.foto_profil;
              setProfile((prev) => (prev ? { ...prev, foto_profil: newPath } : prev));
              updateAuthUser({ foto_profil: newPath });
              window.dispatchEvent(new CustomEvent("sim_auth_user_updated"));
              window.dispatchEvent(new Event("storage"));
              setShowFotoModal(false);
              toastSuccess("Foto profil mentor berhasil diperbarui!");
              setReloadKey((k) => k + 1);
            })
            .catch((err) => {
              toastError(err.response?.data?.message || "Gagal mengunggah foto profil.");
            })
            .finally(() => {
              setFotoLoading(false);
            });
        },
        "image/jpeg",
        0.92
      );
    } catch {
      toastError("Terjadi kesalahan saat memproses gambar.");
    }
  };

  const handleHapusFoto = async () => {
    const result = await confirmDialog({
      title: "Hapus foto profil?",
      text: "Foto profil Anda akan dihapus dan kembali ke inisial nama default.",
      confirmText: "Ya, Hapus",
      danger: true,
      icon: "warning",
    });
    if (!result.isConfirmed) return;

    setFotoDeleteLoading(true);
    try {
      await hapusFotoAdmin();
      setFotoPreview(null);
      setProfile((prev) => (prev ? { ...prev, foto_profil: "" } : prev));
      updateAuthUser({ foto_profil: "" });
      window.dispatchEvent(new CustomEvent("sim_auth_user_updated"));
      window.dispatchEvent(new Event("storage"));
      if (showFotoModal) setShowFotoModal(false);
      toastSuccess("Foto profil berhasil dihapus.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal menghapus foto profil.");
    } finally {
      setFotoDeleteLoading(false);
    }
  };

  // ── Ganti Email Modal State & OTP Handlers ──
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailStep, setEmailStep] = useState("input");
  const [emailBaru, setEmailBaru] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const resendTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    };
  }, []);

  const startResendCooldown = () => {
    setResendCooldown(60);
    if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    resendTimerRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(resendTimerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleOpenEmailModal = () => {
    setEmailStep("input");
    setEmailBaru("");
    setOtpInput("");
    setEmailError("");
    setResendCooldown(0);
    if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    setShowEmailModal(true);
  };

  const handleNavigateToEmailCard = () => {
    setActiveTab("keamanan");
    setTimeout(() => {
      const el = document.getElementById("card-email-keamanan");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        el.classList.add(
          "ring-2",
          "ring-inset",
          "ring-[#004F9F]",
          "dark:ring-sky-400",
          "shadow-lg"
        );
        setTimeout(() => {
          el.classList.remove(
            "ring-2",
            "ring-inset",
            "ring-[#004F9F]",
            "dark:ring-sky-400",
            "shadow-lg"
          );
        }, 2500);
      }
    }, 150);
  };

  const handleBackToEmailInput = () => {
    setEmailStep("input");
    setEmailError("");
    setOtpInput("");
  };

  const handleRequestOtpEmail = async (e) => {
    e.preventDefault();
    setEmailError("");
    const currentEmail = profile?.email || "";
    if (emailBaru.trim().toLowerCase() === currentEmail.toLowerCase()) {
      setEmailError("Email baru tidak boleh sama dengan email saat ini.");
      return;
    }
    setEmailLoading(true);
    try {
      await requestGantiEmailManajemen({ email_baru: emailBaru.trim() });
      setEmailStep("otp");
      startResendCooldown();
    } catch (err) {
      setEmailError(err.response?.data?.message || "Gagal mengirim kode OTP.");
    } finally {
      setEmailLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setEmailError("");
    setEmailLoading(true);
    try {
      await requestGantiEmailManajemen({ email_baru: emailBaru.trim() });
      startResendCooldown();
      toastSuccess("Kode OTP berhasil dikirim ulang ke email baru Anda.");
    } catch (err) {
      setEmailError(err.response?.data?.message || "Gagal mengirim ulang kode OTP.");
    } finally {
      setEmailLoading(false);
    }
  };

  const handleVerifikasiOtpEmail = useCallback(
    async (e) => {
      if (e?.preventDefault) e.preventDefault();
      setEmailError("");
      setEmailLoading(true);
      try {
        const res = await verifikasiGantiEmailManajemen({ otp: otpInput });
        const newEmail = res.data?.data?.email || res.data?.email || emailBaru.trim();

        setProfile((prev) => {
          if (!prev) return prev;
          return { ...prev, email: newEmail };
        });

        updateAuthUser({ email: newEmail });
        window.dispatchEvent(new CustomEvent("sim_auth_user_updated"));
        window.dispatchEvent(new Event("storage"));

        setShowEmailModal(false);
        toastSuccess("Alamat email mentor berhasil diperbarui!");
      } catch (err) {
        setEmailError(err.response?.data?.message || "Kode OTP tidak valid atau sudah kedaluwarsa.");
      } finally {
        setEmailLoading(false);
      }
    },
    [emailBaru, otpInput]
  );

  // Otomatis verifikasi saat mengetik 6 digit OTP
  useEffect(() => {
    if (otpInput.length === 6 && emailStep === "otp" && !emailLoading) {
      const timeoutId = setTimeout(() => {
        handleVerifikasiOtpEmail({ preventDefault: () => {} });
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [otpInput, emailStep, emailLoading, handleVerifikasiOtpEmail]);

  const fotoSrc = fotoPreview || (profile?.foto_profil ? getFileUrl(profile.foto_profil) : null);
  const inisial = profile?.nama
    ? profile.nama
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "MN";

  const bidangNama = profile?.bidang?.nama || profile?.bidang_nama || "Semua Bidang";
  const jumlahBimbingan = profile?.jumlah_bimbingan ?? 0;

  const TABS = [
    { id: "profil", label: "Data Diri & Profil Mentor", icon: UserCheck },
    { id: "keamanan", label: "Keamanan & Kata Sandi", icon: Lock },
    { id: "notifikasi", label: "Pengaturan Notifikasi", icon: BellRing },
  ];

  return (
    <MentorLayout>
      <div className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-6 animate-[fadeslide_0.35s_ease-out]">
        {/* Header Title Bar */}
        <div className="min-w-0">
          <h2
            className={`text-lg sm:text-2xl font-black tracking-tight ${
              dk ? "text-slate-100" : "text-[#0B1442]"
            } dark:text-slate-100`}
          >
            Kelola Akun &amp; Profil Pembimbing Lapangan
          </h2>
          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs leading-normal sm:leading-relaxed text-slate-500 dark:text-slate-400">
            <span className="sm:hidden">Informasi profil dan pengaturan akun pembimbing lapangan (mentor).</span>
            <span className="hidden sm:inline">
              Perbarui foto profil, lihat informasi data kepegawaian mentor, dan kelola keamanan serta preferensi notifikasi bimbingan Anda.
            </span>
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400 text-xs">
            <RefreshCw className="w-8 h-8 animate-spin text-[#004F9F] mb-3" />
            Memuat informasi akun mentor...
          </div>
        ) : (
          <div className="w-full max-w-full space-y-4 sm:space-y-6">
            {/* ══════════════════════════════════════════════════════════════════════
                HERO PROFILE CARD (ROLE: MENTOR / PEMBIMBING LAPANGAN)
            ══════════════════════════════════════════════════════════════════════ */}
            <div
              className={`relative w-full max-w-full overflow-hidden rounded-2xl sm:rounded-3xl border shadow-xl transition-all duration-300 ${
                dk
                  ? "bg-gradient-to-br from-[#060D2A] via-[#0B1A4C] to-[#122B70] border-white/10"
                  : "bg-gradient-to-br from-[#060D2A] via-[#0B1A4C] to-[#003882] border-blue-900/40 text-white"
              }`}
            >
              {/* Ambient Glows & Radial Dot Matrix */}
              <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#00A5EC]/20 blur-3xl pointer-events-none" />
              <div className="absolute right-60 -bottom-16 h-40 w-40 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-10 h-36 w-36 rounded-full bg-white/5 blur-2xl pointer-events-none" />
              <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

              {/* Watermark Icon - Pojok Kanan */}
              <GraduationCap
                className="pointer-events-none absolute -right-6 sm:-right-4 -top-6 sm:-top-8 w-48 h-48 sm:w-64 sm:h-64 text-white opacity-[0.08] sm:opacity-[0.09] rotate-12"
                strokeWidth={1}
              />

              <div className="relative p-3.5 sm:p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 min-w-0">
                {/* ── SISI KIRI: Avatar + Identitas ── */}
                <div className="flex flex-row items-start sm:items-center gap-2.5 sm:gap-5 min-w-0 flex-1">
                  {/* Avatar Square with Hover Actions (Matching PesertaAkunPage) */}
                  <div
                    className="relative group shrink-0 self-start sm:self-auto cursor-pointer"
                    onClick={handleOpenCropModal}
                    title="Klik untuk ubah foto profil"
                  >
                    <div className="h-14 w-14 sm:h-22 sm:w-22 rounded-xl sm:rounded-2xl overflow-hidden ring-2 sm:ring-3 ring-white/30 shadow-xl bg-slate-800 flex items-center justify-center transition-all duration-300 group-hover:ring-sky-400">
                      {fotoSrc ? (
                        <img
                          src={fotoSrc}
                          alt={profile?.nama || "Foto Profil Mentor"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-xl sm:text-3xl font-black text-white bg-gradient-to-br from-[#0B1442] to-[#00A5EC] w-full h-full flex items-center justify-center">
                          {inisial}
                        </span>
                      )}
                    </div>

                    {/* Camera overlay on hover */}
                    <div className="absolute inset-0 rounded-xl sm:rounded-2xl bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                    </div>

                    {/* Corner Badge (Matching PesertaAkunPage) */}
                    {fotoSrc ? (
                      <div className="absolute -bottom-1 -right-1 sm:-bottom-1.5 sm:-right-1.5">
                        {/* Mobile: Ikon Kamera statis */}
                        <div className="sm:hidden h-5 w-5 rounded-full bg-[#004F9F] dark:bg-sky-500 ring-2 ring-white dark:ring-[#0B1A4C] flex items-center justify-center shadow-md pointer-events-none">
                          <Camera className="w-2.5 h-2.5 text-white" />
                        </div>

                        {/* Desktop: Tombol Hapus saat hover */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleHapusFoto();
                          }}
                          disabled={fotoDeleteLoading}
                          title="Hapus foto profil"
                          className="hidden sm:flex h-6 w-6 rounded-full bg-[#004F9F] dark:bg-sky-500 group-hover:bg-rose-600 hover:!bg-rose-700 text-white ring-2 ring-white dark:ring-[#0B1A4C] items-center justify-center shadow-md transition-all duration-200 hover:scale-115 active:scale-95 cursor-pointer z-10 disabled:opacity-50"
                        >
                          {fotoDeleteLoading ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Camera className="w-3.5 h-3.5 text-white group-hover:hidden transition-all" />
                              <Trash2 className="w-3.5 h-3.5 text-white hidden group-hover:block transition-all" />
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="absolute -bottom-1 -right-1 sm:-bottom-1.5 sm:-right-1.5 h-5 w-5 sm:h-6 sm:w-6 rounded-full bg-[#004F9F] dark:bg-sky-500 ring-2 ring-white dark:ring-[#0B1A4C] flex items-center justify-center shadow-md">
                        <Camera className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-white" />
                      </div>
                    )}
                  </div>

                  {/* Info User Ringkas */}
                  <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5">
                    {/* Badge Badges Top (Tanpa Icon) */}
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[9.5px] sm:text-[10.5px] font-bold tracking-wider uppercase bg-sky-500/20 text-sky-200 border border-sky-400/30 shadow-xs backdrop-blur-md">
                        PEMBIMBING LAPANGAN
                      </span>
                    </div>

                    {/* Nama Lengkap */}
                    <h3 className="text-base sm:text-xl lg:text-2xl font-extrabold text-white tracking-tight break-words leading-tight sm:leading-snug drop-shadow-sm">
                      {profile?.nama || "Nama Mentor"}
                    </h3>

                    {/* Detail Jabatan & Email Strip */}
                    <div className="flex items-center gap-2 sm:gap-4 flex-wrap text-[10.5px] sm:text-xs text-white/90">
                      {profile?.jabatan && (
                        <span className="flex items-center gap-1.5 truncate font-semibold text-blue-100/90">
                          <Briefcase className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span className="truncate">{profile.jabatan}</span>
                        </span>
                      )}
                      <span className="flex items-center gap-1.5 truncate font-medium text-blue-100/80">
                        <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        <span className="truncate">{profile?.email || "-"}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* ── SISI KANAN: Card Informasi Penugasan Pembimbing (Proporsi Lebih Luas untuk Bidang Penugasan) ── */}
                <div className="w-full lg:w-[420px] xl:w-[470px] rounded-xl sm:rounded-2xl bg-gradient-to-b from-white/15 to-white/5 dark:from-white/10 dark:to-white/[0.02] backdrop-blur-xl border border-white/20 dark:border-white/15 p-2.5 sm:p-3.5 shadow-lg shadow-black/10 shrink-0 text-white relative z-10 overflow-hidden space-y-2">
                  <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-sky-400/20 blur-xl pointer-events-none" />

                  {/* Header Box: Status Pulse + Status Pembimbing Aktif */}
                  <div className="relative flex items-center justify-between pb-0.5">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-white tracking-wide">
                        Status Akun
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 backdrop-blur-xs">
                      Aktif Bertugas
                    </span>
                  </div>

                  {/* 2 Item Informasi Penugasan & Bimbingan (Proporsi Grid 1.4fr : 1fr) */}
                  <div className="grid grid-cols-[1.4fr_1fr] gap-2 sm:gap-2.5">
                    {/* Item 1: Bidang Penugasan */}
                    <div className="p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-black/25 dark:bg-black/35 border border-white/10 backdrop-blur-xs flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0 text-sky-300 shadow-2xs">
                        <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-[7.5px] sm:text-[8.5px] font-bold text-blue-200/70 uppercase tracking-wider leading-none mb-0.5 truncate">
                          Bidang Penugasan
                        </span>
                        <span className="font-bold text-white text-[11px] sm:text-xs truncate block" title={bidangNama}>
                          {bidangNama}
                        </span>
                      </div>
                    </div>

                    {/* Item 2: Anak Bimbingan */}
                    <div className="p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-black/25 dark:bg-black/35 border border-white/10 backdrop-blur-xs flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0 text-sky-300 shadow-2xs">
                        <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-[7.5px] sm:text-[8.5px] font-bold text-blue-200/70 uppercase tracking-wider leading-none mb-0.5 truncate">
                          Bimbingan
                        </span>
                        <span className="font-bold text-white text-[11px] sm:text-xs truncate block">
                          {jumlahBimbingan} Peserta
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════════
                HORIZONTAL TAB NAVIGATION BAR (MATCHING PESERTA COMPACT & SLEEK 3-TAB GRID)
            ══════════════════════════════════════════════════════════════════════ */}
            <div
              className={`relative w-full max-w-2xl overflow-hidden rounded-xl sm:rounded-2xl border p-1 sm:p-1.5 shadow-xs transition-colors duration-300 ${
                dk
                  ? "border-white/10 bg-[#161b22]"
                  : "border-slate-200/80 bg-white"
              }`}
            >
              <div
                className={`pointer-events-none absolute -right-16 -top-16 h-36 w-36 rounded-full bg-gradient-to-br from-[#00A5EC] to-[#004F9F] blur-3xl ${
                  dk ? "opacity-10" : "opacity-[0.07]"
                }`}
              />

              <div className="relative flex sm:grid sm:grid-cols-3 w-full snap-x gap-1 sm:gap-1.5 overflow-x-auto sm:overflow-x-visible py-0.5 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`group/tab relative inline-flex shrink-0 sm:shrink sm:w-full snap-start cursor-pointer items-center justify-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl py-1.5 px-2.5 sm:py-2 sm:px-3 text-[11px] sm:text-xs font-bold transition-all duration-300 active:scale-[0.97] select-none overflow-hidden ${
                        isActive
                          ? "bg-gradient-to-r from-[#060D2A] via-[#0B1A4C] to-[#004F9F] text-white shadow-md shadow-[#004F9F]/25 dark:shadow-[#00A5EC]/20 ring-1 ring-sky-400/30 scale-[1.01] z-10"
                          : dk
                          ? "text-slate-400 hover:bg-white/[0.08] hover:text-slate-100 hover:-translate-y-0.5"
                          : "text-slate-600 hover:bg-slate-100/90 hover:text-[#0B1442] hover:-translate-y-0.5"
                      }`}
                    >
                      {/* Ambient active glow shimmer on background */}
                      {isActive && (
                        <div className="absolute inset-0 bg-gradient-to-r from-[#00A5EC]/20 via-sky-400/10 to-transparent pointer-events-none animate-pulse" />
                      )}

                      <span
                        className={`relative flex h-5.5 w-5.5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md sm:rounded-lg transition-all duration-300 ${
                          isActive
                            ? "bg-white/20 text-white shadow-inner scale-105"
                            : dk
                            ? "bg-white/[0.06] text-slate-400 group-hover/tab:bg-[#00A5EC]/20 group-hover/tab:text-[#00A5EC] group-hover/tab:scale-105 group-hover/tab:-rotate-3"
                            : "bg-slate-100 text-slate-500 group-hover/tab:bg-[#00A5EC]/15 group-hover/tab:text-[#004F9F] group-hover/tab:scale-105 group-hover/tab:-rotate-3"
                        }`}
                      >
                        <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={2.2} />
                      </span>

                      <span className="relative whitespace-nowrap transition-transform duration-300">
                        {tab.label}
                      </span>

                      {/* Active bottom indicator bar */}
                      {isActive && (
                        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 sm:w-10 h-0.5 rounded-full bg-gradient-to-r from-[#00A5EC] to-sky-300 shadow-[0_0_8px_rgba(0,165,236,0.9)] animate-[popIn_0.25s_cubic-bezier(0.16,1,0.3,1)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════════
                TAB CONTENTS
            ══════════════════════════════════════════════════════════════════════ */}
            <div
              key={activeTab}
              className="w-full animate-[tabEnter_0.35s_cubic-bezier(0.16,1,0.3,1)_both]"
            >
              {activeTab === "profil" && (
                <TabProfilMentor
                  dk={dk}
                  profile={profile}
                  profilForm={profilForm}
                  setProfilForm={setProfilForm}
                  isFieldChanged={isProfilFieldChanged}
                  handleBatalField={handleBatalProfilField}
                  handleSave={handleSimpanProfil}
                  saving={savingProfil}
                  onNavigateToKeamanan={handleNavigateToEmailCard}
                />
              )}

              {activeTab === "keamanan" && (
                <TabKeamanan
                  dk={dk}
                  profile={profile}
                  lastPasswordUpdateText={lastPasswordUpdateText}
                  passwordLastUpdated={passwordLastUpdated}
                  passwordForm={passwordForm}
                  setPasswordForm={setPasswordForm}
                  showOld={showOld}
                  setShowOld={setShowOld}
                  showNew={showNew}
                  setShowNew={setShowNew}
                  showConfirm={showConfirm}
                  setShowConfirm={setShowConfirm}
                  passwordStrength={passwordStrength}
                  savingPassword={savingPassword}
                  handleGantiPassword={handleGantiPassword}
                  handleLupaPasswordClick={handleLupaPasswordClick}
                  handleOpenGantiEmailModal={handleOpenEmailModal}
                  deviceInfo={deviceInfo}
                  loginHistories={loginHistories}
                />
              )}

              {activeTab === "notifikasi" && (
                <TabNotifikasiMentor dk={dk} profile={profile} />
              )}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════════
            MODAL CROP FOTO PROFIL (MATCHING PESERTA PROPS)
        ══════════════════════════════════════════════════════════════════════ */}
        <input
          type="file"
          ref={cropFileInputRef}
          onChange={handleCropFileSelected}
          accept="image/jpeg,image/jpg,image/png"
          className="hidden"
        />

        <FotoProfilModal
          dk={dk}
          divider={dk ? "border-white/10" : "border-slate-200"}
          sub={dk ? "text-slate-400" : "text-slate-500"}
          showFotoModal={showFotoModal}
          setShowFotoModal={setShowFotoModal}
          cropSrc={cropSrc}
          cropImgRef={cropImgRef}
          cropPos={cropPos}
          cropZoom={cropZoom}
          setCropZoom={setCropZoom}
          isDragging={isDragging}
          handleDragStart={handleDragStart}
          cropFileInputRef={cropFileInputRef}
          handleSimpanPerubahanFoto={handleSimpanPerubahanFoto}
          fotoModalLoading={fotoModalLoading || fotoLoading}
          handleHapusFoto={handleHapusFoto}
          hasExistingFoto={Boolean(profile?.foto_profil || fotoPreview)}
          fotoDeleteLoading={fotoDeleteLoading}
        />

        {/* ══════════════════════════════════════════════════════════════════════
            MODAL GANTI EMAIL & OTP VERIFICATION (MATCHING PESERTA PROPS)
        ══════════════════════════════════════════════════════════════════════ */}
        <GantiEmailModal
          dk={dk}
          userEmail={profile?.email || ""}
          showEmailModal={showEmailModal}
          setShowEmailModal={setShowEmailModal}
          emailStep={emailStep}
          emailBaru={emailBaru}
          setEmailBaru={setEmailBaru}
          otpInput={otpInput}
          setOtpInput={setOtpInput}
          emailLoading={emailLoading}
          emailError={emailError}
          handleRequestOtpEmail={handleRequestOtpEmail}
          handleVerifikasiOtpEmail={handleVerifikasiOtpEmail}
          handleBackToEmailInput={handleBackToEmailInput}
          resendCooldown={resendCooldown}
          handleResendOtp={handleResendOtp}
        />
      </div>
    </MentorLayout>
  );
};

export default MentorAkunPage;
