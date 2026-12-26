// ==============================================================================
// CONTROLLER: Akun Peserta Controller
// DESKRIPSI: Mengelola pembuatan akun, penugasan mentor, reset kata sandi,
//            dan manajemen berkas dokumen peserta magang aktif.
// ROLE TERKAIT: [ROLE: ADMIN]
// ==============================================================================

package controllers

import (
	"errors"
	"fmt"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/services"
	emailtemplates "sim-magang-backend/services/email_templates"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// [ROLE: ADMIN]
// CreateAkunPeserta mengaktifkan peran peserta untuk pendaftar yang sudah berstatus 'diterima'.
// Endpoint: POST /api/manajemen/admin/pendaftaran/:id/buat-akun-peserta
func CreateAkunPeserta(c *gin.Context) {
	pendaftaranID := c.Param("id")

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Preload("User").First(&pendaftaran, pendaftaranID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran tidak ditemukan")
		return
	}

	if pendaftaran.StatusPendaftaran != "diterima" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Akun hanya bisa diaktifkan untuk pendaftaran yang sudah diterima")
		return
	}

	if pendaftaran.User.Role == "peserta" && pendaftaran.User.StatusAkun == "aktif" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Peserta ini sudah memiliki akun aktif")
		return
	}

	createdNew, plainPass, errAkun := aktifkanAtauBuatAkunPesertaTx(config.DB, &pendaftaran)
	if errAkun != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, errAkun.Error())
		return
	}
	if createdNew {
		_ = config.DB.Save(&pendaftaran).Error
	}

	var user models.User
	if err := config.DB.First(&user, pendaftaran.GetUserID()).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun pengguna pendaftar tidak ditemukan")
		return
	}

	go func() {
		subject := emailtemplates.SubjectAkunPesertaDibuat()
		pwdDesc := "Gunakan kata sandi akun pendaftaran Anda"
		if createdNew && plainPass != "" {
			pwdDesc = plainPass
		}
		body := emailtemplates.TemplateAkunPesertaDibuat(
			pendaftaran.NamaLengkap,
			pendaftaran.Email,
			pwdDesc,
		)

		if err := services.SendEmail(pendaftaran.Email, subject, body); err != nil {
			fmt.Println("Gagal mengirim email akun peserta:", err)
		}
	}()

	// Notifikasi in-app: peserta baru belum punya mentor pembimbing
	if pendaftaran.MentorID == nil {
		go services.KirimNotifikasiAdmin(
			"mentor_belum_ditugaskan",
			"Mentor belum ditugaskan",
			fmt.Sprintf("Akun %s sudah aktif, tetapi mentor pembimbing belum ditentukan.", pendaftaran.NamaLengkap),
			"pendaftaran_magangs", &pendaftaran.ID,
			"/admin/peserta",
			"tinggi", true,
		)
	}

	utils.SuccessResponse(c, http.StatusCreated, "Akun peserta berhasil diaktifkan dan notifikasi telah dikirim ke email", gin.H{
		"id":    user.ID,
		"nama":  user.Nama,
		"email": user.Email,
	})
}

// [ROLE: ADMIN]
// GetAllAkunPeserta mengambil daftar semua akun manajemen dengan role 'peserta',
// dilengkapi informasi pendaftaran magang dan mentor pembimbing terkait.
// Endpoint: GET /api/manajemen/admin/akun-peserta
func GetAllAkunPeserta(c *gin.Context) {
	var users []models.User
	if err := config.DB.Where("role = ?", "peserta").Order("created_at desc").Find(&users).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data akun peserta")
		return
	}

	var pendaftaranList []models.PendaftaranMagang
	config.DB.Preload("Mentor").Where("status_pendaftaran = 'diterima'").Find(&pendaftaranList)
	pendaftaranByAkun := map[uint]models.PendaftaranMagang{}
	for _, p := range pendaftaranList {
		if uid := p.GetUserID(); uid > 0 {
			pendaftaranByAkun[uid] = p
		}
	}

	type PesertaResp struct {
		ID              uint   `json:"id"`
		Nama            string `json:"nama"`
		Email           string `json:"email"`
		EmailLogin      string `json:"email_login"`
		EmailNotifikasi string `json:"email_notifikasi"`
		StatusAkun      string `json:"status_akun"`
		StatusMagang    string `json:"status_magang"`
		IsOnline        bool   `json:"is_online"`
		Bidang          string `json:"bidang"`
		Institusi       string `json:"institusi"`
		TanggalMulai    string `json:"tanggal_mulai"`
		TanggalSelesai  string `json:"tanggal_selesai"`
		MentorID        *uint  `json:"mentor_id"`
		MentorNama      string `json:"mentor_nama"`
		PendaftaranID   uint   `json:"pendaftaran_id"`
		FotoProfil      string `json:"foto_profil"`
		utils.TeamMeta
	}

	teamByUserID, teamByPendaftaranID := utils.BuildTeamMetaLookup(config.DB)
	hariIni := utils.TanggalHariIni()
	result := make([]PesertaResp, 0, len(users))
	for _, u := range users {
		emailDisplay := u.Email
		p, hasPendaftaran := pendaftaranByAkun[u.ID]
		if hasPendaftaran && p.Email != "" {
			if strings.Contains(u.Email, "@magang.") || u.Email != p.Email {
				// Sinkronkan email lama jika belum bentrok
				var conflict models.User
				if err := config.DB.Where("email = ? AND id != ?", p.Email, u.ID).First(&conflict).Error; err != nil {
					config.DB.Model(&u).Update("email", p.Email)
					emailDisplay = p.Email
				}
			}
		}

		tglSelesai := ""
		if hasPendaftaran {
			tglSelesai = p.TanggalSelesai
		}
		resp := PesertaResp{
			ID:              u.ID,
			Nama:            u.Nama,
			Email:           emailDisplay,
			EmailLogin:      emailDisplay,
			EmailNotifikasi: emailDisplay,
			StatusAkun:      u.StatusAkun,
			StatusMagang:    utils.StatusMagangEfektif(tglSelesai, u.StatusAkun, u.StatusMagang, hariIni),
			IsOnline:        u.IsOnline,
		}
		if hasPendaftaran {
			resp.Bidang = p.PosisiBidang
			resp.TanggalMulai = p.TanggalMulai
			resp.TanggalSelesai = p.TanggalSelesai
			resp.PendaftaranID = p.ID
			resp.FotoProfil = p.FilePasFoto
			if p.KategoriPendaftar == "mahasiswa" {
				resp.Institusi = p.AsalKampus
			} else {
				resp.Institusi = p.AsalSekolah
			}
			if p.Mentor != nil {
				resp.MentorID = &p.Mentor.ID
				resp.MentorNama = p.Mentor.Nama
			}
			if meta, ok := teamByPendaftaranID[p.ID]; ok {
				resp.TeamMeta = meta
			} else if meta, ok := teamByUserID[u.ID]; ok {
				resp.TeamMeta = meta
			}
		} else if meta, ok := teamByUserID[u.ID]; ok {
			resp.TeamMeta = meta
		}
		result = append(result, resp)
	}

	utils.SuccessResponse(c, http.StatusOK, "Data akun peserta berhasil diambil", result)
}


// [ROLE: ADMIN]
// GetDetailAkunPeserta mengambil data lengkap satu akun peserta untuk modal Detail di
// halaman Kelola Peserta (gabungan User + PendaftaranMagang).
// Endpoint: GET /api/manajemen/admin/akun-peserta/:id
func GetDetailAkunPeserta(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}
	if user.Role != "peserta" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Akun ini bukan akun peserta")
		return
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Preload("Kelompok").Preload("Mentor").Where("user_id = ?", user.ID).Order("id desc").First(&pendaftaran).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran terkait akun ini tidak ditemukan")
		return
	}

	teamByUserID, teamByPendaftaranID := utils.BuildTeamMetaLookup(config.DB)
	teamMeta, ok := teamByPendaftaranID[pendaftaran.ID]
	if !ok {
		teamMeta = teamByUserID[user.ID]
	}

	utils.SuccessResponse(c, http.StatusOK, "Detail akun peserta berhasil diambil", gin.H{
		"id":                 user.ID,
		"nama":               user.Nama,
		"email_login":        user.Email,
		"status_akun":        user.StatusAkun,
		"is_online":          user.IsOnline,
		"foto_profil":        user.FotoProfil,
		"kelompok_id":        teamMeta.KelompokID,
		"kode_tim":           teamMeta.KodeTim,
		"peran_kelompok":     teamMeta.PeranKelompok,
		"urutan_anggota":     teamMeta.UrutanAnggota,
		"jumlah_anggota_tim": teamMeta.JumlahAnggotaTim,
		"rekan_tim":          teamMeta.RekanTim,

		"pendaftaran": pendaftaran,
	})
}

type AssignMentorPesertaInput struct {
	MentorID      *uint `json:"mentor_id"`
	TerapkanKeTim bool  `json:"terapkan_ke_tim"`
}

// [ROLE: ADMIN]
// AssignMentorPeserta menetapkan / memetakan mentor pembimbing untuk peserta magang.
// Mendukung penugasan serentak ke seluruh anggota aktif dalam tim yang sama.
// Endpoint: PUT /api/manajemen/admin/akun-peserta/:id/mentor
func AssignMentorPeserta(c *gin.Context) {
	userID := c.Param("id")

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}
	if user.Role != "peserta" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Penugasan mentor ini khusus untuk akun peserta")
		return
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Where("user_id = ?", user.ID).Order("id desc").First(&pendaftaran).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran terkait akun ini tidak ditemukan")
		return
	}

	var input AssignMentorPesertaInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Input tidak valid")
		return
	}

	hariIni := utils.TanggalHariIni()
	if input.MentorID != nil && utils.StatusMagangEfektif(pendaftaran.TanggalSelesai, user.StatusAkun, user.StatusMagang, hariIni) == "selesai" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Peserta ini sudah selesai magang (alumni) atau tidak aktif sehingga tidak dapat ditugaskan mentor")
		return
	}

	targets := []models.PendaftaranMagang{pendaftaran}
	if input.TerapkanKeTim && pendaftaran.KelompokID != nil {
		var rekanTim []models.PendaftaranMagang
		config.DB.Preload("User").
			Where("kelompok_id = ? AND status_pendaftaran = 'diterima'", *pendaftaran.KelompokID).
			Order("urutan_anggota ASC, id ASC").
			Find(&rekanTim)

		filtered := make([]models.PendaftaranMagang, 0, len(rekanTim))
		for _, r := range rekanTim {
			if r.GetUserID() == 0 {
				continue
			}
			if utils.StatusMagangEfektif(r.TanggalSelesai, r.User.StatusAkun, r.User.StatusMagang, hariIni) == "selesai" {
				continue
			}
			filtered = append(filtered, r)
		}
		if len(filtered) > 0 {
			targets = filtered
		}
	}

	var mentor models.User
	if input.MentorID != nil {
		if err := config.DB.First(&mentor, *input.MentorID).Error; err != nil {
			utils.ErrorResponse(c, http.StatusNotFound, "Mentor tidak ditemukan")
			return
		}
		if mentor.Role != "mentor" {
			utils.ErrorResponse(c, http.StatusBadRequest, "Akun yang dipilih bukan mentor")
			return
		}
		if mentor.BidangID == nil {
			utils.ErrorResponse(c, http.StatusBadRequest, "Mentor ini belum ditugaskan ke bidang manapun")
			return
		}

		var bidangMentor models.BidangMagang
		if err := config.DB.First(&bidangMentor, *mentor.BidangID).Error; err != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memvalidasi bidang mentor")
			return
		}

		for _, t := range targets {
			if t.PosisiBidang != bidangMentor.Nama {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Mentor yang dipilih harus berasal dari bidang yang sama dengan peserta (%s)", t.PosisiBidang))
				return
			}
		}
	}

	var errKuota error
	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if input.MentorID != nil && mentor.KapasitasBimbingan > 0 {
			kursiTambahan := 0
			for _, t := range targets {
				if t.MentorID == nil || *t.MentorID != mentor.ID {
					kursiTambahan++
				}
			}
			if kursiTambahan > 0 {
				var countAktif int64
				tx.Table("pendaftaran_magangs p").
					Joins("LEFT JOIN users u ON u.id = p.user_id").
					Where("p.mentor_id = ? AND p.status_pendaftaran = 'diterima'", mentor.ID).
					Where(utils.FilterPendaftaranAktifSQL, hariIni).
					Count(&countAktif)

				if countAktif+int64(kursiTambahan) > int64(mentor.KapasitasBimbingan) {
					errKuota = fmt.Errorf(
						"Kuota bimbingan mentor %s tidak mencukupi untuk %d peserta tambahan (terisi %d/%d peserta). Silakan pilih mentor lain, matikan opsi seluruh tim, atau tambah kapasitas bimbingan mentor terlebih dahulu.",
						mentor.Nama, kursiTambahan, countAktif, mentor.KapasitasBimbingan,
					)
					return errKuota
				}
			}
		}

		targetIDs := make([]uint, 0, len(targets))
		for _, t := range targets {
			targetIDs = append(targetIDs, t.ID)
		}
		return tx.Model(&models.PendaftaranMagang{}).
			Where("id IN ?", targetIDs).
			Update("mentor_id", input.MentorID).Error
	}); err != nil {
		if errKuota != nil {
			utils.ErrorResponse(c, http.StatusBadRequest, errKuota.Error())
			return
		}
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui mentor pembimbing")
		return
	}

	// Kirim notifikasi ke email peserta dan mentor setiap kali
	// mentor pembimbing ditentukan/diganti
	if input.MentorID != nil {
		kodeTim := ""
		if pendaftaran.KelompokID != nil {
			var klp models.KelompokPendaftaran
			if err := config.DB.First(&klp, *pendaftaran.KelompokID).Error; err == nil {
				kodeTim = klp.KodeTim
			}
		}

		go func(m models.User, list []models.PendaftaranMagang, kode string) {
			for _, p := range list {
				if p.Email == "" {
					continue
				}
				subject := emailtemplates.SubjectMentorDitugaskan()
				body := emailtemplates.TemplateMentorDitugaskan(
					p.NamaLengkap,
					m.Nama,
					m.Jabatan,
					p.PosisiBidang,
				)
				if err := services.SendEmail(p.Email, subject, body); err != nil {
					fmt.Println("Gagal mengirim email penugasan mentor ke peserta:", err)
				}
			}

			first := list[0]
			institusi := first.AsalKampus
			if institusi == "" {
				institusi = first.AsalSekolah
			}
			jurusan := first.ProgramStudi
			if jurusan == "" {
				jurusan = first.JurusanSekolah
			}

			namaRingkas := first.NamaLengkap
			judulNotif := "Penugasan Peserta Bimbingan Baru"
			pesanNotif := fmt.Sprintf("Anda telah ditugaskan sebagai mentor pembimbing untuk peserta %s (%s - %s).", first.NamaLengkap, first.PosisiBidang, institusi)
			emailSubject := "Penugasan Peserta Bimbingan Baru: " + first.NamaLengkap

			if len(list) > 1 {
				names := make([]string, 0, len(list))
				for _, item := range list {
					if item.PeranKelompok == "ketua" {
						names = append(names, item.NamaLengkap+" (Ketua)")
					} else {
						names = append(names, item.NamaLengkap)
					}
				}
				labelTim := kode
				if labelTim == "" {
					labelTim = "Kelompok"
				}
				namaRingkas = fmt.Sprintf("Tim %s (%d peserta): %s", labelTim, len(list), strings.Join(names, ", "))
				judulNotif = fmt.Sprintf("Penugasan Tim Bimbingan Baru (%d Peserta)", len(list))
				pesanNotif = fmt.Sprintf("Anda telah ditugaskan sebagai mentor pembimbing untuk %s (%s - %s).", namaRingkas, first.PosisiBidang, institusi)
				emailSubject = fmt.Sprintf("Penugasan Tim Bimbingan Baru (%s — %d Peserta)", labelTim, len(list))
			}

			mID := m.ID
			refID := first.ID
			services.KirimNotifikasi(services.NotifikasiInput{
				TargetRole:   "mentor",
				TargetUserID: &mID,
				Tipe:         "penugasan_peserta_baru",
				Prioritas:    "tinggi",
				Judul:        judulNotif,
				Pesan:        pesanNotif,
				RefTabel:     "pendaftaran_magangs",
				RefID:        &refID,
				UrlTujuan:    "/mentor/presensi",
			})

			if m.Email != "" {
				body := emailtemplates.TemplatePenugasanMentorBaru(
					m.Nama,
					namaRingkas,
					institusi,
					jurusan,
					first.PosisiBidang,
					first.TanggalMulai,
					first.TanggalSelesai,
				)
				_ = services.SendEmail(m.Email, emailSubject, body)
			}
		}(mentor, targets, kodeTim)
	}

	pesan := "Mentor pembimbing berhasil diperbarui"
	if len(targets) > 1 {
		pesan = fmt.Sprintf("Mentor pembimbing berhasil diperbarui untuk %d anggota tim", len(targets))
	}
	utils.SuccessResponse(c, http.StatusOK, pesan, gin.H{
		"updated_count":   len(targets),
		"terapkan_ke_tim": len(targets) > 1,
	})
}

// CekPesertaBisaDihapus — dipakai CekUserBisaDihapus & DeleteUserManajemen untuk
// memvalidasi akun peserta sebelum dihapus. Peserta tidak boleh dihapus selama
// akunnya masih aktif ATAU masa magangnya masih berjalan.
func CekPesertaBisaDihapus(userID uint) (bool, []string) {
	var alasan []string

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		return false, []string{"akun tidak ditemukan"}
	}

	if user.StatusAkun == "aktif" {
		alasan = append(alasan, "akun masih berstatus aktif")
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Where("user_id = ?", userID).Order("id desc").First(&pendaftaran).Error; err == nil {
		mulai, err1 := time.Parse("2006-01-02", pendaftaran.TanggalMulai)
		selesai, err2 := time.Parse("2006-01-02", pendaftaran.TanggalSelesai)
		if err1 == nil && err2 == nil {
			today := time.Now()
			if !today.Before(mulai) && !today.After(selesai) {
				alasan = append(alasan, "peserta masih dalam masa magang yang sedang berjalan")
			}
		}
	}

	return len(alasan) == 0, alasan
}

// ── DOKUMEN BERKAS PROFIL / PENDAFTARAN PESERTA ─────────────────────────────

// simpanDokumenPeserta menyimpan berkas dokumen pendaftaran tambahan / perbaikan
func simpanDokumenPeserta(c *gin.Context, file *multipart.FileHeader, jenis string, pesertaID uint) (string, error) {
	if file == nil {
		return "", nil
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	if jenis == "file_pas_foto" {
		if ext != ".jpg" && ext != ".jpeg" && ext != ".png" {
			return "", errors.New("format pas foto harus berupa JPG, JPEG, atau PNG")
		}
		if file.Size > 2*1024*1024 {
			return "", errors.New("ukuran pas foto maksimal 2 MB")
		}
	} else {
		if ext != ".pdf" && ext != ".zip" && ext != ".rar" && ext != ".jpg" && ext != ".jpeg" && ext != ".png" {
			return "", errors.New("format berkas tidak didukung (harus PDF, gambar, atau ZIP)")
		}
		if file.Size > 2*1024*1024 {
			return "", errors.New("ukuran berkas maksimal 2 MB")
		}
	}

	uploadDir := filepath.Join("uploads", "dokumen-peserta", utils.SekarangWIB().Format("2006-01"))
	if err := os.MkdirAll(uploadDir, os.ModePerm); err != nil {
		return "", errors.New("gagal membuat folder penyimpanan dokumen")
	}

	fileName := fmt.Sprintf("%s_%d_%d%s", jenis, pesertaID, time.Now().Unix(), ext)
	filePath := filepath.Join(uploadDir, fileName)
	if err := c.SaveUploadedFile(file, filePath); err != nil {
		return "", errors.New("gagal menyimpan berkas dokumen")
	}
	return strings.ReplaceAll(filePath, "\\", "/"), nil
}

// [ROLE: PESERTA]
// UploadDokumenPeserta menangani pengunggahan berkas dokumen lampiran (CV, surat pengantar, transkrip, portofolio, pas foto, dll) langsung dari akun peserta.
// Endpoint: POST /api/manajemen/peserta/dokumen
func UploadDokumenPeserta(c *gin.Context) {
	pesertaID, ok := pesertaIDDariToken(c)
	if !ok {
		return
	}

	jenisDokumen := strings.TrimSpace(c.PostForm("jenis_dokumen"))
	if jenisDokumen == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Jenis dokumen wajib ditentukan")
		return
	}

	allowedJenis := map[string]bool{
		"file_cv":              true,
		"file_surat_pengantar": true,
		"file_transkrip":       true,
		"file_portofolio":      true,
		"file_pas_foto":        true,
		"file_proposal_magang": true,
	}

	if !allowedJenis[jenisDokumen] {
		utils.ErrorResponse(c, http.StatusBadRequest, "Jenis dokumen tidak valid")
		return
	}

	file, err := c.FormFile("file")
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Berkas dokumen wajib diunggah")
		return
	}

	savedPath, errSave := simpanDokumenPeserta(c, file, jenisDokumen, pesertaID)
	if errSave != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, errSave.Error())
		return
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Where("user_id = ?", pesertaID).Order("id desc").First(&pendaftaran).Error; err != nil {
		_ = os.Remove(savedPath)
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran magang tidak ditemukan")
		return
	}

	var oldFile string
	switch jenisDokumen {
	case "file_cv":
		oldFile = pendaftaran.FileCV
		pendaftaran.FileCV = savedPath
	case "file_surat_pengantar":
		oldFile = pendaftaran.FileSuratPengantar
		pendaftaran.FileSuratPengantar = savedPath
	case "file_transkrip":
		oldFile = pendaftaran.FileTranskrip
		pendaftaran.FileTranskrip = savedPath
	case "file_portofolio":
		oldFile = pendaftaran.FilePortofolio
		pendaftaran.FilePortofolio = savedPath
	case "file_pas_foto":
		oldFile = pendaftaran.FilePasFoto
		pendaftaran.FilePasFoto = savedPath
		// Sinkronkan selalu ke foto profil user peserta
		var user models.User
		if config.DB.First(&user, pesertaID).Error == nil {
			user.FotoProfil = savedPath
			config.DB.Save(&user)
		}
	case "file_proposal_magang":
		oldFile = pendaftaran.FileProposalMagang
		pendaftaran.FileProposalMagang = savedPath
	}

	if err := config.DB.Save(&pendaftaran).Error; err != nil {
		_ = os.Remove(savedPath)
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan berkas dokumen ke database")
		return
	}

	// Hapus file dokumen lama dari server jika diperbarui
	if oldFile != "" && oldFile != savedPath {
		cleanOld := strings.TrimPrefix(strings.ReplaceAll(oldFile, "\\", "/"), "/")
		if strings.HasPrefix(cleanOld, "uploads/") && !strings.Contains(cleanOld, "..") {
			_ = os.Remove(cleanOld)
		}
	}

	utils.SuccessResponse(c, http.StatusOK, "Dokumen berhasil diunggah", gin.H{
		"jenis_dokumen": jenisDokumen,
		"file_path":     savedPath,
	})
}