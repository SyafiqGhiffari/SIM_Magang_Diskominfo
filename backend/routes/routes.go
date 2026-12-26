// ==============================================================================
// SISTEM INFORMASI MANAJEMEN MAGANG (SIM MAGANG) - DISKOMINFO PONOROGO
// CENTRAL ROUTE DEFINITION (routes.go)
//
// File ini merupakan pusat konfigurasi seluruh endpoint API backend (Gin Framework).
// Rute diorganisasi secara modular berdasarkan domain dan hak akses (Role):
// 1. setupPublicRoutes      : Akses umum tanpa login (Landing Page, FAQ, Master Bidang)
// 2. setupAuthRoutes        : Autentikasi & profil terpadu (semua role pada tabel `users`)
// 3. setupPendaftaranRoutes : Alur formulir pendaftaran, revisi, status, & live chat
// 4. setupManajemenRoutes   : Alur manajemen internal (Admin, Mentor, Peserta)
// ==============================================================================

package routes

import (
	"sim-magang-backend/controllers"
	"sim-magang-backend/middlewares"

	"github.com/gin-gonic/gin"
)

// SetupRoutes menginisialisasi seluruh rute API aplikasi
func SetupRoutes(router *gin.Engine) {
	api := router.Group("/api")

	// 1. Rute Publik (Landing page, status admin chat, FAQ)
	setupPublicRoutes(api)

	// 2. Rute Autentikasi & Akun Terpadu (Pendaftar, Peserta, Mentor, Admin)
	setupAuthRoutes(api)

	// 3. Rute Portal Pendaftaran Magang (Formulir, Status, Chat)
	setupPendaftaranRoutes(api)

	// 4. Rute Portal Manajemen (Admin, Mentor, Peserta)
	setupManajemenRoutes(api)
}

// ==============================================================================
// 1. RUTE PUBLIK (AKSES TERBUKA TANPA AUTENTIKASI)
// ==============================================================================
func setupPublicRoutes(api *gin.RouterGroup) {
	api.GET("/chat/admin-status", controllers.GetAdminOnlineStatus)
	api.GET("/bidang", controllers.GetPublicBidang)
	api.GET("/landing", controllers.GetLandingPublik)

	api.GET("/faq", controllers.GetFaqPublik)
	api.POST("/faq/saran", controllers.SaranFaqPublik)
	api.POST("/faq/ask", controllers.KirimPertanyaanPublik)
}

// ==============================================================================
// 2. RUTE AUTENTIKASI & AKUN TERPADU (TABEL TUNGGAL `users`)
// ==============================================================================
func setupAuthRoutes(api *gin.RouterGroup) {
	authPublic := api.Group("/auth")
	{
		authPublic.POST("/register", controllers.Register)
		authPublic.POST("/login", controllers.Login)
		authPublic.POST("/forgot-password", controllers.RequestForgotPassword)
		authPublic.POST("/reset-password", controllers.ResetPassword)
	}

	authProtected := api.Group("/auth", middlewares.AuthMiddleware())
	{
		authProtected.POST("/logout", controllers.Logout)
		authProtected.POST("/ping", controllers.Ping)
		authProtected.PUT("/ganti-password", controllers.GantiPassword)
		authProtected.GET("/riwayat-login", controllers.GetRiwayatLogin)
		authProtected.GET("/me", controllers.GetProfilSaya)
		authProtected.PUT("/me", controllers.UpdateProfilSaya)
		authProtected.POST("/upload-foto", controllers.UploadFotoProfilSaya)
		authProtected.DELETE("/hapus-foto", controllers.HapusFotoProfilSaya)
		authProtected.POST("/request-ganti-email", controllers.RequestGantiEmail)
		authProtected.POST("/verifikasi-ganti-email", controllers.VerifikasiGantiEmail)
		authProtected.GET("/profile", func(c *gin.Context) {
			c.JSON(200, gin.H{
				"success": true,
				"message": "Profile berhasil diakses",
				"data": gin.H{
					"user_id": c.GetFloat64("user_id"),
					"email":   c.GetString("email"),
					"role":    c.GetString("role"),
				},
			})
		})
	}
}

// ==============================================================================
// 3. RUTE PENDAFTARAN MAGANG (CALON PESERTA / PENDAFTAR)
// ==============================================================================
func setupPendaftaranRoutes(api *gin.RouterGroup) {
	pendaftaran := api.Group("/pendaftaran")

	// Alias kompatibilitas endpoint tamu pendaftaran
	pendaftaran.POST("/register", controllers.Register)
	pendaftaran.POST("/login", controllers.Login)
	pendaftaran.POST("/forgot-password", controllers.RequestForgotPassword)
	pendaftaran.POST("/reset-password", controllers.ResetPassword)

	auth := pendaftaran.Group("", middlewares.AuthMiddleware())
	{
		// Alias kompatibilitas profil & sesi
		auth.POST("/logout", controllers.Logout)
		auth.POST("/ping", controllers.Ping)
		auth.PUT("/ganti-password", controllers.GantiPassword)
		auth.GET("/riwayat-login", controllers.GetRiwayatLogin)
		auth.GET("/me", controllers.GetProfilSaya)
		auth.PUT("/update-profil", controllers.UpdateProfilSaya)
		auth.POST("/upload-foto", controllers.UploadFotoProfilSaya)
		auth.DELETE("/hapus-foto", controllers.HapusFotoProfilSaya)
		auth.POST("/request-ganti-email", controllers.RequestGantiEmail)
		auth.POST("/verifikasi-ganti-email", controllers.VerifikasiGantiEmail)

		// Formulir & Pengajuan Magang (khusus calon pendaftar)
		pendaftarOnly := auth.Group("", middlewares.RoleMiddleware("pendaftar"))
		{
			pendaftarOnly.POST("/magang", controllers.CreatePendaftaranMagang)
			pendaftarOnly.PUT("/magang/revisi", controllers.RevisiDokumenPendaftaranMagang)

			kelompok := pendaftarOnly.Group("/kelompok")
			{
				kelompok.GET("/draft", controllers.GetDraftKelompok)
				kelompok.POST("/draft/info", controllers.SaveDraftInfoKelompok)
				kelompok.POST("/draft/anggota/:urutan", controllers.SaveDraftAnggotaKelompok)
				kelompok.POST("/ajukan", controllers.AjukanKelompok)
				kelompok.DELETE("/draft", controllers.DeleteDraftKelompok)
				kelompok.PUT("/revisi", controllers.RevisiDokumenKelompok)
			}
		}

		// Status pendaftaran, heartbeat & live chat (tetap dapat dibaca bila baru saja diterima)
		pendaftarAtauPeserta := auth.Group("", middlewares.RoleMiddleware("pendaftar", "peserta"))
		{
			pendaftarAtauPeserta.GET("/magang/status", controllers.GetStatusPendaftaranSaya)
			pendaftarAtauPeserta.PUT("/denyut", controllers.PesertaDenyut)

			chat := pendaftarAtauPeserta.Group("/chat")
			{
				chat.POST("/session", controllers.GetOrCreateChatSession)
				chat.GET("/messages", controllers.GetChatMessages)
				chat.POST("/message", controllers.SendChatMessage)
				chat.GET("/unread", controllers.GetChatUnreadCount)
				chat.GET("/faq", controllers.GetPublicFAQ)
				chat.GET("/quick-actions", controllers.GetQuickActions)
				chat.POST("/quick-action/:id", controllers.UseQuickAction)
				chat.POST("/saran/:id", controllers.BukaSaranFAQ)
				chat.POST("/faq/:id/feedback", controllers.KirimFeedbackFAQ)
				chat.POST("/lampiran", controllers.PesertaKirimLampiran)
			}
		}
	}
}

// ==============================================================================
// 4. RUTE MANAJEMEN INTERNAL (ADMIN, MENTOR, PESERTA)
// ==============================================================================
func setupManajemenRoutes(api *gin.RouterGroup) {
	manajemen := api.Group("/manajemen")

	// Alias kompatibilitas endpoint tamu manajemen
	manajemen.POST("/register", controllers.RegisterManajemen)
	manajemen.POST("/login", controllers.Login)
	manajemen.POST("/forgot-password", controllers.RequestForgotPassword)
	manajemen.POST("/reset-password", controllers.ResetPassword)

	auth := manajemen.Group("", middlewares.AuthMiddleware(), middlewares.RoleMiddleware("admin", "mentor", "peserta"))
	{
		// Alias kompatibilitas profil & sesi
		auth.POST("/logout", controllers.Logout)
		auth.POST("/ping", controllers.Ping)
		auth.PUT("/ganti-password", controllers.GantiPassword)
		auth.GET("/riwayat-login", controllers.GetRiwayatLogin)
		auth.GET("/me", controllers.GetProfilSaya)
		auth.PUT("/me", controllers.UpdateProfilSaya)
		auth.POST("/upload-foto", controllers.UploadFotoProfilSaya)
		auth.DELETE("/hapus-foto", controllers.HapusFotoProfilSaya)
		auth.POST("/request-ganti-email", controllers.RequestGantiEmail)
		auth.POST("/verifikasi-ganti-email", controllers.VerifikasiGantiEmail)

		// Data Referensi Umum
		auth.GET("/template-rapor/aktif", controllers.GetTemplateRaporAktif)
		auth.GET("/hari-libur", controllers.GetAllHariLibur)
		auth.GET("/jam-kerja", controllers.GetAllJamKerja)

		// Modul Notifikasi In-App Bersama
		setupNotifikasiRoutes(auth)

		// Sub-Modul Role Mentor
		setupMentorRoutes(auth)

		// Sub-Modul Role Peserta Magang
		setupPesertaRoutes(auth)

		// Sub-Modul Role Admin / Pengelola Sistem
		setupAdminRoutes(auth)
	}
}

// ==============================================================================
// 5. SUB-MODUL NOTIFIKASI IN-APP (BERSAMA)
// ==============================================================================
func setupNotifikasiRoutes(rg *gin.RouterGroup) {
	notif := rg.Group("/notifikasi")
	{
		notif.GET("", controllers.GetNotifikasiSaya)
		notif.GET("/unread-count", controllers.GetUnreadNotifikasiCount)
		notif.PUT("/:id/baca", controllers.BacaNotifikasi)
		notif.PUT("/semua/baca", controllers.BacaSemuaNotifikasi)
		notif.DELETE("/semua/hapus", controllers.HapusSemuaNotifikasi)
		notif.DELETE("/:id", controllers.HapusNotifikasi)
		notif.POST("/test", controllers.KirimNotifikasiTest)
	}
}

// ==============================================================================
// 6. SUB-MODUL ROLE MENTOR PEMBIMBING
// ==============================================================================
func setupMentorRoutes(rg *gin.RouterGroup) {
	mentor := rg.Group("/mentor", middlewares.RoleMiddleware("mentor"))
	{
		mentor.GET("/dashboard", func(c *gin.Context) {
			c.JSON(200, gin.H{"success": true, "message": "Dashboard mentor berhasil diakses"})
		})

		mentor.GET("/antrean/hitungan", controllers.GetHitunganAntreanMentor)
		mentor.GET("/peserta", controllers.GetPesertaBimbinganSaya)

		mentor.GET("/presensi", controllers.GetPresensiMentor)
		mentor.GET("/presensi/statistik", controllers.GetStatistikPresensiMentor)
		mentor.PUT("/presensi/:id/verifikasi-mode", controllers.VerifikasiModePresensiMentor)
		mentor.PUT("/presensi/:id", controllers.UpdatePresensiMentor)
		mentor.GET("/jadwal-mode-kerja", controllers.GetJadwalModeKerjaMentor)
		mentor.PUT("/jadwal-mode-kerja", controllers.SimpanJadwalModeKerjaMentor)
		mentor.GET("/pengajuan-izin", controllers.GetPengajuanIzinMentor)
		mentor.GET("/pengajuan-izin/statistik", controllers.GetStatistikPengajuanIzinMentor)
		mentor.PUT("/pengajuan-izin/:id", controllers.ProsesPengajuanIzinMentor)

		mentor.GET("/penilaian", controllers.GetPesertaBimbinganPenilaian)
		mentor.GET("/penilaian/:peserta_id", controllers.GetDetailPenilaianPeserta)
		mentor.POST("/penilaian/:peserta_id", controllers.SimpanPenilaianPeserta)

		mentor.GET("/materi", controllers.GetMateriMentor)
		mentor.GET("/materi/kategori", controllers.GetKategoriMateri)
		mentor.POST("/materi/kategori", controllers.CreateKategoriMateri)
		mentor.PUT("/materi/kategori/:id", controllers.UpdateKategoriMateri)
		mentor.DELETE("/materi/kategori/:id", controllers.DeleteKategoriMateri)
		mentor.GET("/materi/peserta-bimbingan", controllers.GetPesertaBimbinganUntukMateri)
		mentor.POST("/materi", controllers.CreateMateriMentor)
		mentor.PUT("/materi/:id", controllers.UpdateMateriMentor)
		mentor.DELETE("/materi/:id", controllers.DeleteMateriMentor)

		mentor.GET("/tugas", controllers.GetTugasMentor)
		mentor.GET("/tugas/peserta-bimbingan", controllers.GetPesertaBimbinganUntukTugas)
		mentor.POST("/tugas", controllers.CreateTugasMentor)
		mentor.PUT("/tugas/:id", controllers.UpdateTugasMentor)
		mentor.DELETE("/tugas/:id", controllers.DeleteTugasMentor)
		mentor.GET("/tugas/:id/pengumpulan", controllers.GetPengumpulanTugasMentor)
		mentor.POST("/tugas/pengumpulan/:pengumpulan_id/review", controllers.ReviewPengumpulanTugasMentor)
		mentor.POST("/tugas/nilai-nol", controllers.SetNilaiNolTugasMentor)

		mentor.GET("/laporan-akhir", controllers.GetLaporanAkhirMentor)
		mentor.POST("/laporan-akhir/:pendaftaran_id/verifikasi", controllers.VerifikasiLaporanAkhirMentor)
		mentor.POST("/laporan-akhir/:pendaftaran_id/pengingat", controllers.KirimPengingatLaporanMentor)
	}
}

// ==============================================================================
// 7. SUB-MODUL ROLE PESERTA MAGANG
// ==============================================================================
func setupPesertaRoutes(rg *gin.RouterGroup) {
	peserta := rg.Group("/peserta", middlewares.RoleMiddleware("peserta"))
	{
		peserta.GET("/dashboard", controllers.GetDashboardPeserta)
		peserta.GET("/presensi/hari-ini", controllers.GetStatusPresensiHariIni)
		peserta.GET("/presensi/riwayat", controllers.GetRiwayatPresensiSaya)
		peserta.GET("/pengajuan-izin", controllers.GetPengajuanIzinSaya)
		peserta.GET("/penilaian", controllers.GetNilaiSaya)
		peserta.GET("/sertifikat", controllers.GetSertifikatPesertaSaya)
		peserta.GET("/logbook", controllers.GetLogbookPeserta)
		peserta.GET("/materi", controllers.GetMateriPeserta)
		peserta.GET("/tugas", controllers.GetTugasPeserta)
		peserta.GET("/laporan-akhir", controllers.GetLaporanAkhirPeserta)
		peserta.POST("/laporan-akhir", controllers.UploadLaporanAkhirPeserta)
		peserta.POST("/upload-dokumen", controllers.UploadDokumenPeserta)

		aktif := peserta.Group("", middlewares.MagangAktifMiddleware())
		{
			aktif.POST("/presensi/masuk", controllers.PresensiMasuk)
			aktif.POST("/presensi/pulang", controllers.PresensiPulang)
			aktif.POST("/pengajuan-izin", controllers.BuatPengajuanIzin)
			aktif.DELETE("/pengajuan-izin/:id", controllers.BatalkanPengajuanIzin)
			aktif.PUT("/logbook/:id", controllers.UpdateLogbookPeserta)
			aktif.POST("/tugas/:id/kumpul", controllers.KumpulTugasPeserta)
			aktif.POST("/tugas/:id/kumpul-kuis", controllers.KumpulKuisPeserta)
		}
	}
}

// ==============================================================================
// 8. SUB-MODUL ROLE ADMIN / PENGELOLA SISTEM
// ==============================================================================
func setupAdminRoutes(rg *gin.RouterGroup) {
	admin := rg.Group("/admin", middlewares.RoleMiddleware("admin"))
	{
		admin.GET("/dashboard", func(c *gin.Context) {
			c.JSON(200, gin.H{"success": true, "message": "Dashboard admin berhasil diakses"})
		})

		admin.GET("/dashboard/ringkasan", controllers.GetRingkasanDashboardAdmin)
		admin.GET("/antrean/hitungan", controllers.AdminHitunganAntrean)
		admin.GET("/bantuan/hitungan", controllers.AdminHitunganBantuan)

		// Kelola Akun Manajemen (Admin, Mentor, Peserta)
		admin.GET("/akun", controllers.GetAllUserManajemen)
		admin.POST("/akun", controllers.RegisterManajemen)
		admin.PUT("/akun/:id", controllers.UpdateUserManajemen)
		admin.PUT("/akun/:id/status", controllers.UpdateStatusUserManajemen)
		admin.PUT("/akun/:id/bidang", controllers.AssignBidangMentor)
		admin.GET("/mentor/:id/peserta", controllers.GetPesertaBimbinganMentor)
		admin.POST("/akun/:id/foto", controllers.UploadFotoUserManajemen)
		admin.GET("/akun/:id/cek-hapus", controllers.CekUserBisaDihapus)
		admin.DELETE("/akun/:id", controllers.DeleteUserManajemen)

		// Master Data Bidang Magang
		admin.GET("/bidang", controllers.GetAllBidang)
		admin.POST("/bidang", controllers.CreateBidang)
		admin.PUT("/bidang/:id", controllers.UpdateBidang)
		admin.PATCH("/bidang/:id/toggle-status", controllers.ToggleStatusBidang)
		admin.GET("/bidang/:id/cek-hapus", controllers.CekBidangBisaDihapus)
		admin.DELETE("/bidang/:id", controllers.DeleteBidang)

		// Pengaturan Jam Kerja & Hari Libur Kalender
		admin.GET("/jam-kerja", controllers.GetAllJamKerja)
		admin.PUT("/jam-kerja/:id", controllers.UpdateJamKerja)
		admin.GET("/hari-libur", controllers.GetAllHariLibur)
		admin.POST("/hari-libur", controllers.CreateHariLibur)
		admin.PUT("/hari-libur/:id", controllers.UpdateHariLibur)
		admin.DELETE("/hari-libur/:id", controllers.DeleteHariLibur)
		admin.POST("/hari-libur/sync-nasional", controllers.SyncHariLiburNasional)

		// Monitoring & Rekapitulasi Presensi Peserta
		admin.GET("/presensi", controllers.GetAllPresensi)
		admin.GET("/presensi/statistik", controllers.GetStatistikPresensi)
		admin.GET("/presensi/opsi-filter", controllers.GetOpsiFilterPresensi)
		admin.GET("/presensi/rekap", controllers.GetRekapPresensi)
		admin.GET("/presensi/rekap/matriks", controllers.GetMatriksPresensi)
		admin.GET("/presensi/rekap/:peserta_id", controllers.GetRekapPeserta)
		admin.GET("/presensi/:id", controllers.GetPresensi)

		// Pengaturan Standar Bobot & Rekap Penilaian
		admin.GET("/pengaturan-penilaian", controllers.GetPengaturanPenilaian)
		admin.PUT("/pengaturan-penilaian", controllers.UpdatePengaturanPenilaian)
		admin.GET("/penilaian", controllers.GetAllRekapPenilaianAdmin)
		admin.GET("/penilaian/:peserta_id", controllers.GetDetailPenilaianPeserta)

		// Desain & Manajemen Template Rapor Transkrip
		admin.GET("/template-rapor", controllers.GetAllTemplateRapor)
		admin.GET("/template-rapor/aktif", controllers.GetTemplateRaporAktif)
		admin.GET("/template-rapor/:id", controllers.GetTemplateRapor)
		admin.POST("/template-rapor", controllers.CreateTemplateRapor)
		admin.PUT("/template-rapor/:id", controllers.UpdateTemplateRapor)
		admin.DELETE("/template-rapor/:id", controllers.DeleteTemplateRapor)
		admin.PUT("/template-rapor/:id/default", controllers.SetDefaultTemplateRapor)
		admin.POST("/template-rapor/:id/duplikat", controllers.DuplikatTemplateRapor)
		admin.POST("/template-rapor/:id/upload/:jenis", controllers.UploadFileTemplateRapor)
		admin.DELETE("/template-rapor/:id/upload/:jenis", controllers.DeleteFileTemplateRapor)

		// Seleksi & Verifikasi Berkas Pendaftaran Magang
		admin.GET("/pendaftaran", controllers.GetAllPendaftaranMagang)
		admin.GET("/pendaftaran/:id", controllers.GetDetailPendaftaranMagang)
		admin.PUT("/pendaftaran/:id/status", controllers.UpdateStatusPendaftaranMagang)

		// Pengelolaan Akun Peserta Magang (Setelah Diterima)
		admin.POST("/pendaftaran/:id/buat-akun-peserta", controllers.CreateAkunPeserta)
		admin.GET("/akun-peserta", controllers.GetAllAkunPeserta)
		admin.GET("/akun-peserta/:id", controllers.GetDetailAkunPeserta)
		admin.PUT("/akun-peserta/:id/mentor", controllers.AssignMentorPeserta)

		// Pembuatan & Pengiriman Surat Penerimaan
		admin.GET("/surat-penerimaan", controllers.GetAllSuratPenerimaan)
		admin.GET("/surat-penerimaan/:id", controllers.GetSuratPenerimaan)
		admin.GET("/surat-penerimaan/:id/unduh", controllers.DownloadSuratPenerimaan)
		admin.POST("/surat-penerimaan", controllers.CreateSuratPenerimaan)
		admin.POST("/surat-penerimaan/upload-tte", controllers.UploadSuratPenerimaanTTE)
		admin.POST("/surat-penerimaan/srikandi", controllers.UploadSuratPenerimaanTTE)
		admin.POST("/surat-penerimaan/:id/kirim-email", controllers.KirimUlangEmailSuratPenerimaan)
		admin.POST("/surat-penerimaan/pratinjau", controllers.PratinjauSuratPenerimaan)
		admin.PUT("/surat-penerimaan/:id", controllers.UpdateSuratPenerimaan)
		admin.DELETE("/surat-penerimaan/:id", controllers.DeleteSuratPenerimaan)

		// Pengaturan & Desain Tata Letak Surat Penerimaan
		admin.GET("/pengaturan-surat", controllers.GetPengaturanSuratPenerimaan)
		admin.PUT("/pengaturan-surat", controllers.UpdatePengaturanSuratPenerimaan)
		admin.POST("/pengaturan-surat/upload/:jenis", controllers.UploadFilePengaturanSurat)
		admin.DELETE("/pengaturan-surat/upload/:jenis", controllers.DeleteFilePengaturanSurat)
		admin.GET("/template-surat", controllers.GetAllTemplateSurat)
		admin.GET("/template-surat/bawaan", controllers.GetTataLetakBawaanSurat)
		admin.GET("/template-surat/:id", controllers.GetTemplateSurat)
		admin.POST("/template-surat", controllers.CreateTemplateSurat)
		admin.PUT("/template-surat/:id", controllers.UpdateTemplateSurat)
		admin.DELETE("/template-surat/:id", controllers.DeleteTemplateSurat)
		admin.POST("/template-surat/:id/duplikat", controllers.DuplikatTemplateSurat)
		admin.GET("/template-surat/:id/pratinjau", controllers.PratinjauTemplateSurat)
		admin.GET("/template-surat/:id/peta", controllers.PetaTemplateSurat)
		admin.POST("/template-surat/:id/upload/:jenis", controllers.UploadFileTemplateSurat)
		admin.DELETE("/template-surat/:id/upload/:jenis", controllers.DeleteFileTemplateSurat)

		// Kelola & Terbitkan E-Sertifikat Magang
		admin.GET("/sertifikat", controllers.GetAllSertifikat)
		admin.POST("/sertifikat", controllers.CreateSertifikat)
		admin.PUT("/sertifikat/:id", controllers.UpdateSertifikat)
		admin.DELETE("/sertifikat/:id", controllers.DeleteSertifikat)
		admin.GET("/pengaturan-sertifikat", controllers.GetPengaturanSertifikat)
		admin.PUT("/pengaturan-sertifikat", controllers.UpdatePengaturanSertifikat)
		admin.POST("/pengaturan-sertifikat/upload/:jenis", controllers.UploadFilePengaturanSertifikat)
		admin.DELETE("/pengaturan-sertifikat/upload/:jenis", controllers.DeleteFilePengaturanSertifikat)
		admin.GET("/template-sertifikat", controllers.GetAllTemplateSertifikat)
		admin.GET("/template-sertifikat/:id", controllers.GetTemplateSertifikat)
		admin.POST("/template-sertifikat", controllers.CreateTemplateSertifikat)
		admin.PUT("/template-sertifikat/:id", controllers.UpdateTemplateSertifikat)
		admin.DELETE("/template-sertifikat/:id", controllers.DeleteTemplateSertifikat)
		admin.POST("/template-sertifikat/:id/upload/:jenis", controllers.UploadFileTemplateSertifikat)
		admin.DELETE("/template-sertifikat/:id/upload/:jenis", controllers.DeleteFileTemplateSertifikat)

		// Kelola Tampilan & Konten Landing Page Publik
		admin.GET("/pengaturan-landing", controllers.GetPengaturanLanding)
		admin.PUT("/pengaturan-landing", controllers.UpdatePengaturanLanding)
		admin.POST("/pengaturan-landing/upload/:jenis", controllers.UploadFilePengaturanLanding)
		admin.DELETE("/pengaturan-landing/upload/:jenis", controllers.DeleteFilePengaturanLanding)
		admin.GET("/hero-slide", controllers.GetHeroSlides)
		admin.POST("/hero-slide", controllers.CreateHeroSlide)
		admin.PUT("/hero-slide/:id", controllers.UpdateHeroSlide)
		admin.DELETE("/hero-slide/:id", controllers.DeleteHeroSlide)
		admin.GET("/bidang-tampilan", controllers.GetTampilanBidang)
		admin.PUT("/bidang-tampilan/:id", controllers.UpdateTampilanBidang)
		admin.GET("/landing-konten/:jenis", controllers.GetKontenLanding)
		admin.POST("/landing-konten/:jenis", controllers.CreateKontenLanding)
		admin.PUT("/landing-konten/:jenis/urutan", controllers.UrutkanKontenLanding)
		admin.PUT("/landing-konten-item/:id", controllers.UpdateKontenLanding)
		admin.DELETE("/landing-konten-item/:id", controllers.DeleteKontenLanding)
		admin.GET("/landing-menu", controllers.GetMenuLanding)
		admin.PUT("/landing-menu/urutan", controllers.UrutkanMenuLanding)
		admin.PUT("/landing-menu/:id", controllers.UpdateMenuLanding)

		// Customer Service Chat Support (Admin Helpdesk)
		admin.GET("/chat/sessions", controllers.AdminGetChatSessions)
		admin.GET("/chat/session/:id/messages", controllers.AdminGetSessionMessages)
		admin.POST("/chat/session/:id/reply", controllers.AdminReplyChatSession)
		admin.PUT("/chat/session/:id/close", controllers.AdminCloseChatSession)
		admin.POST("/chat/session/:id/lampiran", controllers.AdminKirimLampiran)
		admin.PUT("/chat/session/:id/sematkan", controllers.AdminSematkanSesi)
		admin.PUT("/chat/session/:id/tandai-belum-dibaca", controllers.AdminTandaiBelumDibaca)
		admin.DELETE("/chat/pesan/:id", controllers.AdminHapusPesan)

		// Manajemen Basis Pengetahuan FAQ
		admin.GET("/faq", controllers.AdminGetFAQ)
		admin.POST("/faq", controllers.AdminCreateFAQ)
		admin.GET("/faq/pratinjau", controllers.AdminPratinjauQuickAction)
		admin.GET("/faq/analitik", controllers.AdminAnalitikFaq)
		admin.GET("/faq/ekspor", controllers.AdminEksporFaqCSV)
		admin.GET("/faq/contoh-impor", controllers.AdminContohImporCSV)
		admin.POST("/faq/massal", controllers.AdminAksiMassalFAQ)
		admin.POST("/faq/impor", controllers.AdminImporFaqCSV)
		admin.PUT("/faq/urutan", controllers.AdminReorderFAQ)
		admin.PUT("/faq/:id", controllers.AdminUpdateFAQ)
		admin.DELETE("/faq/:id", controllers.AdminDeleteFAQ)

		// Pengelolaan Pertanyaan Masuk Pengunjung (Inbox Bahan FAQ Baru)
		admin.GET("/pertanyaan-faq", controllers.AdminGetPertanyaanFaq)
		admin.PUT("/pertanyaan-faq/:id", controllers.AdminUpdatePertanyaanFaq)
		admin.POST("/pertanyaan-faq/:id/balas", controllers.AdminBalasPertanyaanFaq)
		admin.DELETE("/pertanyaan-faq/:id", controllers.AdminDeletePertanyaanFaq)
	}
}
