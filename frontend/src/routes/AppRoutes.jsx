import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import LoginPage from "../pages/auth/LoginPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "../pages/auth/ResetPasswordPage";
import DashboardPage from "../pages/admin/DashboardPage";
import FaqPage from "../pages/admin/FaqPage";
import AnalitikFaqPage from "../pages/admin/AnalitikFaqPage";
import KelolaAkunPage from "../pages/admin/KelolaAkunPage";
import BidangPage from "../pages/admin/BidangPage";
import MentorPage from "../pages/admin/MentorPage";
import PesertaPage from "../pages/admin/PesertaPage";
import PendaftaranPage from "../pages/admin/PendaftaranPage";
import SuratPenerimaanPage from "../pages/admin/SuratPenerimaanPage";
import TemplateSuratPage from "../pages/admin/TemplateSuratPage";
import JamKerjaLiburPage from "../pages/admin/JamKerjaLiburPage";
import DataPresensiPage from "../pages/admin/DataPresensiPage";
import RekapPresensiPage from "../pages/admin/RekapPresensiPage";
import KelolaSertifikatPage from "../pages/admin/KelolaSertifikatPage";
import TemplateSertifikatPage from "../pages/admin/TemplateSertifikatPage";
import PengaturanLandingPage from "../pages/admin/PengaturanLandingPage";
import RekapNilaiAdminPage from "../pages/admin/RekapNilaiAdminPage";
import PengaturanBobotPenilaianPage from "../pages/admin/PengaturanBobotPenilaianPage";
import TemplateRaporPage from "../pages/admin/TemplateRaporPage";
import MentorDashboardPage from "../pages/mentor/MentorDashboardPage";
import MentorAkunPage from "../pages/mentor/MentorAkunPage";
import DaftarPesertaMentorPage from "../pages/mentor/DaftarPesertaMentorPage";
import PresensiBimbinganPage from "../pages/mentor/PresensiBimbinganPage";
import VerifikasiIzinPage from "../pages/mentor/VerifikasiIzinPage";
import KelolaMateriMentorPage from "../pages/mentor/KelolaMateriMentorPage";
import KelolaTugasMentorPage from "../pages/mentor/KelolaTugasMentorPage";
import ReviewTugasMentorPage from "../pages/mentor/ReviewTugasMentorPage";
import LaporanAkhirMentorPage from "../pages/mentor/LaporanAkhirMentorPage";
import PenilaianMentorPage from "../pages/mentor/PenilaianMentorPage";
import RekapPenilaianMentorPage from "../pages/mentor/RekapPenilaianMentorPage";
import PesertaDashboardPage from "../pages/peserta/PesertaDashboardPage";
import PesertaPresensiLogbookPage from "../pages/peserta/PesertaPresensiLogbookPage";
import PesertaRiwayatPage from "../pages/peserta/PesertaRiwayatPage";
import PengajuanIzinPage from "../pages/peserta/PengajuanIzinPage";
import PesertaMateriPage from "../pages/peserta/PesertaMateriPage";
import PesertaTugasPage from "../pages/peserta/PesertaTugasPage";
import PesertaLaporanAkhirPage from "../pages/peserta/PesertaLaporanAkhirPage";
import TranskripNilaiPesertaPage from "../pages/peserta/TranskripNilaiPesertaPage";
import PesertaSertifikatPage from "../pages/peserta/PesertaSertifikatPage";
import PesertaAkunPage from "../pages/peserta/PesertaAkunPage";
import BantuanPage from "../pages/admin/BantuanPage";
import LandingLayout from "../components/landingPage/Layout";
import LandingPage from "../pages/landingPage/LandingPage";
import TentangPage from "../pages/landingPage/TentangPage";
import ProgramMagangPage from "../pages/landingPage/ProgramMagangPage";
import PersyaratanPage from "../pages/landingPage/PersyaratanPage";
import LandingFaqPage from "../pages/landingPage/FaqPage";
import KontakPage from "../pages/landingPage/KontakPage";
import RegisterPage from "../pages/auth/RegisterPage";
import DashboardPendaftaran from "../pages/pendaftaran/DashboardPendaftaran";
import { getToken, getRole, getHomePathByRole } from "../utils/authStorage";

const AuthRoute = ({ children }) => {
  const token = getToken();
  const role = getRole();
  if (token) return <Navigate to={getHomePathByRole(role)} replace />;
  return children;
};

const RoleDashboardRedirect = () => {
  const token = getToken();
  const role = getRole();
  if (!token) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathByRole(role)} replace />;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Landing Page Publik */}
      <Route element={<LandingLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/tentang" element={<TentangPage />} />
        <Route path="/program-magang" element={<ProgramMagangPage />} />
        <Route path="/persyaratan" element={<PersyaratanPage />} />
        <Route path="/faq" element={<LandingFaqPage />} />
        <Route path="/kontak" element={<KontakPage />} />
      </Route>

      {/* Autentikasi Terpadu */}
      <Route path="/login" element={<AuthRoute><LoginPage /></AuthRoute>} />
      <Route path="/register" element={<AuthRoute><RegisterPage /></AuthRoute>} />
      <Route path="/pilih-pendaftaran" element={<Navigate to="/register" replace />} />
      <Route path="/forgot-password" element={<AuthRoute><ForgotPasswordPage /></AuthRoute>} />
      <Route path="/reset-password" element={<AuthRoute><ResetPasswordPage /></AuthRoute>} />

      {/* Portal Pendaftaran */}
      <Route path="/pendaftaran" element={<ProtectedRoute allowedRoles={["pendaftar", "peserta"]}><DashboardPendaftaran /></ProtectedRoute>} />
      <Route path="/dashboard" element={<RoleDashboardRedirect />} />
      <Route path="/form-pendaftaran" element={<ProtectedRoute allowedRoles={["pendaftar", "peserta"]}><Navigate to="/pendaftaran?tab=form" replace /></ProtectedRoute>} />
      <Route path="/status" element={<ProtectedRoute allowedRoles={["pendaftar", "peserta"]}><Navigate to="/pendaftaran" replace /></ProtectedRoute>} />
      <Route path="/revisi-dokumen" element={<ProtectedRoute allowedRoles={["pendaftar", "peserta"]}><Navigate to="/pendaftaran?tab=revisi" replace /></ProtectedRoute>} />

      {/* Admin — hanya role admin yang boleh akses */}
      <Route path="/admin" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardPage /></ProtectedRoute>} /> 
      <Route path="/admin/bantuan" element={<ProtectedRoute allowedRoles={["admin"]}><BantuanPage /></ProtectedRoute>} />
      <Route path="/admin/faq" element={<ProtectedRoute allowedRoles={["admin"]}><FaqPage /></ProtectedRoute>} />
      <Route path="/admin/analitik-faq" element={<AnalitikFaqPage />} />
      <Route path="/admin/akun" element={<ProtectedRoute allowedRoles={["admin"]}><KelolaAkunPage /></ProtectedRoute>} />
      <Route path="/admin/kelola-akun" element={<Navigate to="/admin/akun" replace />} />
      <Route path="/admin/bidang" element={<ProtectedRoute allowedRoles={["admin"]}><BidangPage /></ProtectedRoute>} />
      <Route path="/admin/mentor" element={<ProtectedRoute allowedRoles={["admin"]}><MentorPage /></ProtectedRoute>} />
      <Route path="/admin/peserta" element={<ProtectedRoute allowedRoles={["admin"]}><PesertaPage /></ProtectedRoute>} />
      <Route path="/admin/pendaftaran" element={<ProtectedRoute allowedRoles={["admin"]}><PendaftaranPage /></ProtectedRoute>} />
      <Route path="/admin/surat-penerimaan" element={<ProtectedRoute allowedRoles={["admin"]}><SuratPenerimaanPage /></ProtectedRoute>} />
      <Route path="/admin/surat-penerimaan/template" element={<ProtectedRoute allowedRoles={["admin"]}><TemplateSuratPage /></ProtectedRoute>} />
      <Route path="/admin/jam-kerja" element={<ProtectedRoute allowedRoles={["admin"]}><JamKerjaLiburPage /></ProtectedRoute>} />
      <Route path="/admin/presensi/rekap" element={<ProtectedRoute allowedRoles={["admin"]}><RekapPresensiPage /></ProtectedRoute>} />
      <Route path="/admin/presensi" element={<ProtectedRoute allowedRoles={["admin"]}><DataPresensiPage /></ProtectedRoute>} />
      <Route path="/admin/penilaian" element={<ProtectedRoute allowedRoles={["admin"]}><RekapNilaiAdminPage /></ProtectedRoute>} />
      <Route path="/admin/penilaian/bobot" element={<ProtectedRoute allowedRoles={["admin"]}><PengaturanBobotPenilaianPage /></ProtectedRoute>} />
      <Route path="/admin/penilaian/template" element={<ProtectedRoute allowedRoles={["admin"]}><TemplateRaporPage /></ProtectedRoute>} />
      <Route path="/admin/sertifikat" element={<ProtectedRoute allowedRoles={["admin"]}><KelolaSertifikatPage /></ProtectedRoute>} />
      <Route path="/admin/sertifikat/template" element={<ProtectedRoute allowedRoles={["admin"]}><TemplateSertifikatPage /></ProtectedRoute>} />
      <Route path="/admin/pengaturan-landing" element={<Navigate to="/admin/landing/identitas" replace />} />
      <Route path="/admin/landing" element={<Navigate to="/admin/landing/identitas" replace />} />
      <Route path="/admin/landing/:bagian" element={<ProtectedRoute allowedRoles={["admin"]}><PengaturanLandingPage /></ProtectedRoute>} />

      {/* Mentor — hanya role mentor yang boleh akses */}
      <Route path="/mentor" element={<ProtectedRoute allowedRoles={["mentor"]}><MentorDashboardPage /></ProtectedRoute>} />
      <Route path="/mentor/akun" element={<ProtectedRoute allowedRoles={["mentor"]}><MentorAkunPage /></ProtectedRoute>} />
      <Route path="/mentor/peserta" element={<ProtectedRoute allowedRoles={["mentor"]}><DaftarPesertaMentorPage /></ProtectedRoute>} />
      <Route path="/mentor/presensi" element={<ProtectedRoute allowedRoles={["mentor"]}><PresensiBimbinganPage /></ProtectedRoute>} />
      <Route path="/mentor/pengajuan-izin" element={<ProtectedRoute allowedRoles={["mentor"]}><VerifikasiIzinPage /></ProtectedRoute>} />
      <Route path="/mentor/verifikasi-izin" element={<Navigate to="/mentor/pengajuan-izin" replace />} />
      <Route path="/mentor/izin" element={<Navigate to="/mentor/pengajuan-izin" replace />} />
      <Route path="/mentor/materi" element={<ProtectedRoute allowedRoles={["mentor"]}><KelolaMateriMentorPage /></ProtectedRoute>} />
      <Route path="/mentor/materi/kategori" element={<Navigate to="/mentor/materi" replace />} />
      <Route path="/mentor/tugas" element={<ProtectedRoute allowedRoles={["mentor"]}><KelolaTugasMentorPage /></ProtectedRoute>} />
      <Route path="/mentor/tugas/review" element={<ProtectedRoute allowedRoles={["mentor"]}><ReviewTugasMentorPage /></ProtectedRoute>} />
      <Route path="/mentor/tugas/penyerahan" element={<Navigate to="/mentor/tugas/review" replace />} />
      <Route path="/mentor/laporan-akhir" element={<ProtectedRoute allowedRoles={["mentor"]}><LaporanAkhirMentorPage /></ProtectedRoute>} />
      <Route path="/mentor/penilaian" element={<ProtectedRoute allowedRoles={["mentor"]}><PenilaianMentorPage /></ProtectedRoute>} />
      <Route path="/mentor/penilaian/rekap" element={<ProtectedRoute allowedRoles={["mentor"]}><RekapPenilaianMentorPage /></ProtectedRoute>} />

      {/* Peserta — hanya role peserta yang boleh akses */}
      <Route path="/peserta" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaDashboardPage /></ProtectedRoute>} />
      <Route path="/peserta/akun" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaAkunPage /></ProtectedRoute>} />
      
      {/* Presensi, Logbook & Izin */}
      <Route path="/peserta/presensi" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaPresensiLogbookPage /></ProtectedRoute>} />
      <Route path="/peserta/riwayat-aktivitas" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaRiwayatPage /></ProtectedRoute>} />
      <Route path="/peserta/riwayat" element={<Navigate to="/peserta/riwayat-aktivitas" replace />} />
      <Route path="/peserta/logbook" element={<Navigate to="/peserta/riwayat-aktivitas" replace />} />
      <Route path="/peserta/presensi/logbook" element={<Navigate to="/peserta/presensi" replace />} />
      <Route path="/peserta/pengajuan-izin" element={<ProtectedRoute allowedRoles={["peserta"]}><PengajuanIzinPage /></ProtectedRoute>} />
      <Route path="/peserta/izin" element={<Navigate to="/peserta/pengajuan-izin" replace />} />
      
      {/* Pembelajaran: Materi & Tugas */}
      <Route path="/peserta/pembelajaran/materi" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaMateriPage /></ProtectedRoute>} />
      <Route path="/peserta/pembelajaran/tugas" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaTugasPage /></ProtectedRoute>} />
      <Route path="/peserta/materi" element={<Navigate to="/peserta/pembelajaran/materi" replace />} />
      <Route path="/peserta/tugas" element={<Navigate to="/peserta/pembelajaran/tugas" replace />} />

      {/* Penilaian Akhir: Laporan, Rapor, Sertifikat */}
      <Route path="/peserta/penilaian/laporan" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaLaporanAkhirPage /></ProtectedRoute>} />
      <Route path="/peserta/penilaian/rapor" element={<ProtectedRoute allowedRoles={["peserta"]}><TranskripNilaiPesertaPage /></ProtectedRoute>} />
      <Route path="/peserta/penilaian/sertifikat" element={<ProtectedRoute allowedRoles={["peserta"]}><PesertaSertifikatPage /></ProtectedRoute>} />
      <Route path="/peserta/penilaian" element={<Navigate to="/peserta/penilaian/rapor" replace />} />
      <Route path="/peserta/sertifikat" element={<Navigate to="/peserta/penilaian/sertifikat" replace />} />
      <Route path="/peserta/laporan-akhir" element={<Navigate to="/peserta/penilaian/laporan" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRoutes;