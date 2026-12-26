package controllers

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"strconv"
	"strings"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/services"
	emailtemplates "sim-magang-backend/services/email_templates"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	MinAnggotaKelompok = 2
	MaxAnggotaKelompok = 5
)

// CekEmailTerpakai memastikan alamat email belum terdaftar di tabel users maupun
// terikat dalam pengajuan pendaftaran magang yang masih aktif/berjalan.
func CekEmailTerpakai(db *gorm.DB, rawEmail string, excludeKelompokID uint, excludeUserID uint) string {
	email := strings.TrimSpace(strings.ToLower(rawEmail))
	if email == "" {
		return "Alamat email wajib diisi"
	}

	var countUser int64
	qUser := db.Model(&models.User{}).Where("LOWER(email) = ?", email)
	if excludeUserID > 0 {
		qUser = qUser.Where("id != ?", excludeUserID)
	}
	qUser.Count(&countUser)
	if countUser > 0 {
		return fmt.Sprintf("Email '%s' sudah terdaftar di sistem", email)
	}

	var countPend int64
	qPend := db.Model(&models.PendaftaranMagang{}).
		Where("LOWER(email) = ? AND status_pendaftaran IN ('menunggu', 'revisi', 'diterima')", email)
	if excludeKelompokID > 0 {
		qPend = qPend.Where("(kelompok_id IS NULL OR kelompok_id != ?)", excludeKelompokID)
	}
	if excludeUserID > 0 {
		qPend = qPend.Where("(user_id IS NULL OR user_id != ?)", excludeUserID)
	}
	qPend.Count(&countPend)
	if countPend > 0 {
		return fmt.Sprintf("Email '%s' sedang digunakan dalam pengajuan magang lain yang masih aktif", email)
	}

	return ""
}

// HapusSemuaDrafKelompokUser membersihkan draf kelompok beserta seluruh berkasnya jika pendaftar membatalkan atau beralih ke mode individu.
func HapusSemuaDrafKelompokUser(db *gorm.DB, userID uint) {
	var drafts []models.KelompokPendaftaran
	if err := db.Preload("Anggota").
		Where("ketua_user_id = ? AND status_kelompok = 'draft'", userID).
		Find(&drafts).Error; err != nil || len(drafts) == 0 {
		return
	}

	var filesToDelete []string
	for _, k := range drafts {
		if k.FileSuratPengantar != "" {
			filesToDelete = append(filesToDelete, k.FileSuratPengantar)
		}
		if k.FileProposalMagang != "" {
			filesToDelete = append(filesToDelete, k.FileProposalMagang)
		}
		for _, a := range k.Anggota {
			if a.FileCV != "" {
				filesToDelete = append(filesToDelete, a.FileCV)
			}
			if a.FileTranskrip != "" {
				filesToDelete = append(filesToDelete, a.FileTranskrip)
			}
			if a.FilePortofolio != "" {
				filesToDelete = append(filesToDelete, a.FilePortofolio)
			}
			if a.FilePasFoto != "" {
				filesToDelete = append(filesToDelete, a.FilePasFoto)
			}
		}
		_ = db.Where("kelompok_id = ? AND status_pendaftaran = 'draft'", k.ID).Delete(&models.PendaftaranMagang{}).Error
		_ = db.Delete(&k).Error
	}
	hapusFileLama(filesToDelete...)
}

func generateKodeTimUnik(db *gorm.DB) string {
	hariPrefix := utils.SekarangWIB().Format("20060102")
	for i := 0; i < 10; i++ {
		kode := fmt.Sprintf("TIM-%s-%04d", hariPrefix, 1000+rand.Intn(9000))
		var cnt int64
		db.Model(&models.KelompokPendaftaran{}).Where("kode_tim = ?", kode).Count(&cnt)
		if cnt == 0 {
			return kode
		}
	}
	return fmt.Sprintf("TIM-%d", utils.SekarangWIB().UnixNano()%100000000)
}

func loadDraftKelompok(db *gorm.DB, ketuaUserID uint) (*models.KelompokPendaftaran, error) {
	var k models.KelompokPendaftaran
	err := db.Preload("Anggota", func(tx *gorm.DB) *gorm.DB {
		return tx.Order("urutan_anggota asc")
	}).Where("ketua_user_id = ? AND status_kelompok = 'draft'", ketuaUserID).
		Order("id desc").
		First(&k).Error
	if err != nil {
		return nil, err
	}
	return &k, nil
}

// [ROLE: PENDAFTAR]
// GetDraftKelompok mengambil draf pengajuan berkelompok yang sedang disiapkan oleh ketua tim.
// Endpoint: GET /api/pendaftaran/kelompok/draft
func GetDraftKelompok(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	kelompok, err := loadDraftKelompok(config.DB, userID)
	if err != nil {
		utils.SuccessResponse(c, http.StatusOK, "Belum ada draf pendaftaran kelompok", nil)
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Draf pendaftaran kelompok berhasil dimuat", kelompok)
}

// [ROLE: PENDAFTAR]
// SaveDraftInfoKelompok menyimpan atau memperbarui langkah awal pengajuan kelompok:
// kategori, jumlah anggota (2-5), bidang & periode, asal institusi, dan berkas kolektif (surat pengantar + proposal).
// Endpoint: POST /api/pendaftaran/kelompok/draft/info
func SaveDraftInfoKelompok(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var existingSubmitted models.PendaftaranMagang
	if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", userID).First(&existingSubmitted).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Anda sudah pernah mengirim pendaftaran magang")
		return
	}

	if dibuka, alasan := PendaftaranSedangDibuka(); !dibuka {
		if alasan == "" {
			alasan = "Pendaftaran magang sedang ditutup"
		}
		utils.ErrorResponse(c, http.StatusForbidden, alasan)
		return
	}

	kategori := strings.TrimSpace(c.PostForm("kategori_pendaftar"))
	if kategori != "mahasiswa" && kategori != "siswa" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Kategori pendaftar harus mahasiswa atau siswa")
		return
	}

	jumlahAnggota, errJumlah := strconv.Atoi(strings.TrimSpace(c.PostForm("jumlah_anggota")))
	if errJumlah != nil || jumlahAnggota < MinAnggotaKelompok || jumlahAnggota > MaxAnggotaKelompok {
		utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Jumlah personel tim harus antara %d hingga %d orang", MinAnggotaKelompok, MaxAnggotaKelompok))
		return
	}

	asalInstitusi := strings.TrimSpace(c.PostForm("asal_institusi"))
	if asalInstitusi == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Asal kampus/sekolah wajib diisi")
		return
	}

	posisiBidang := strings.TrimSpace(c.PostForm("posisi_bidang"))
	tanggalMulai := strings.TrimSpace(c.PostForm("tanggal_mulai"))
	tanggalSelesai := strings.TrimSpace(c.PostForm("tanggal_selesai"))
	if posisiBidang == "" || tanggalMulai == "" || tanggalSelesai == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Bidang penempatan dan periode magang wajib diisi")
		return
	}

	validMulai, validSelesai, errPeriode := utils.ValidatePeriodeMagang(tanggalMulai, tanggalSelesai, true)
	if errPeriode != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, errPeriode.Error())
		return
	}

	var bidangTarget models.BidangMagang
	if err := config.DB.Where("nama = ?", posisiBidang).First(&bidangTarget).Error; err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Bidang magang yang dipilih tidak ditemukan")
		return
	}
	if !bidangTarget.IsActive {
		utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Pendaftaran untuk bidang '%s' saat ini sedang ditutup", bidangTarget.Nama))
		return
	}
	if bidangTarget.Kuota > 0 {
		terpesan := utils.HitungKursiBidangTerpesan(config.DB, bidangTarget.Nama, 0, 0)
		sisa := int64(bidangTarget.Kuota) - terpesan
		if sisa < int64(jumlahAnggota) {
			if sisa <= 0 {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Kuota bidang '%s' saat ini sudah penuh/terpesan (%d/%d). Silakan pilih bidang lain.", bidangTarget.Nama, terpesan, bidangTarget.Kuota))
			} else {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Sisa kuota bidang '%s' hanya tersedia %d kursi, tidak mencukupi untuk tim berjumlah %d orang.", bidangTarget.Nama, sisa, jumlahAnggota))
			}
			return
		}
	}

	existingDraft, errDraft := loadDraftKelompok(config.DB, userID)
	hasDraft := errDraft == nil && existingDraft != nil

	suratRequired := !hasDraft || strings.TrimSpace(existingDraft.FileSuratPengantar) == ""
	proposalRequired := kategori == "mahasiswa" && (!hasDraft || strings.TrimSpace(existingDraft.FileProposalMagang) == "")

	suratHeader, err := validateUploadedFile(c, "file_surat_pengantar", suratRequired, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	proposalHeader, err := validateUploadedFile(c, "file_proposal_magang", proposalRequired, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	var newFiles []string
	var oldFilesToDelete []string

	fileSurat := ""
	fileProposal := ""
	if hasDraft {
		fileSurat = existingDraft.FileSuratPengantar
		fileProposal = existingDraft.FileProposalMagang
	}

	if suratHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, suratHeader, "file_surat_pengantar", "surat_pengantar")
		if errSave != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newFiles = append(newFiles, saved)
		if fileSurat != "" {
			oldFilesToDelete = append(oldFilesToDelete, fileSurat)
		}
		fileSurat = saved
	}

	if proposalHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, proposalHeader, "file_proposal_magang", "proposal")
		if errSave != nil {
			cleanupUploadedFiles(newFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newFiles = append(newFiles, saved)
		if fileProposal != "" {
			oldFilesToDelete = append(oldFilesToDelete, fileProposal)
		}
		fileProposal = saved
	}

	// Bersihkan proposal jika pengguna mengganti kategori ke siswa dan mengklik hapus
	if kategori == "siswa" && c.PostForm("hapus_file_proposal_magang") == "true" && fileProposal != "" {
		oldFilesToDelete = append(oldFilesToDelete, fileProposal)
		fileProposal = ""
	}

	var resultID uint
	errTx := config.DB.Transaction(func(tx *gorm.DB) error {
		var k models.KelompokPendaftaran
		if hasDraft {
			k = *existingDraft
		} else {
			k = models.KelompokPendaftaran{
				KodeTim:        generateKodeTimUnik(tx),
				KetuaUserID:    userID,
				StatusKelompok: "draft",
			}
		}

		kategoriChanged := hasDraft && k.KategoriPendaftar != kategori
		k.KategoriPendaftar = kategori
		k.AsalInstitusi = asalInstitusi
		k.PosisiBidang = bidangTarget.Nama
		k.TanggalMulai = validMulai
		k.TanggalSelesai = validSelesai
		k.JumlahAnggota = jumlahAnggota
		k.FileSuratPengantar = fileSurat
		k.FileProposalMagang = fileProposal

		if hasDraft {
			if err := tx.Save(&k).Error; err != nil {
				return err
			}
		} else {
			if err := tx.Create(&k).Error; err != nil {
				return err
			}
		}

		// Pangkas anggota draf yang melebihi jumlah baru
		var excess []models.PendaftaranMagang
		tx.Where("kelompok_id = ? AND status_pendaftaran = 'draft' AND urutan_anggota > ?", k.ID, jumlahAnggota).Find(&excess)
		for _, ex := range excess {
			for _, f := range []string{ex.FileCV, ex.FileTranskrip, ex.FilePortofolio, ex.FilePasFoto} {
				if f != "" {
					oldFilesToDelete = append(oldFilesToDelete, f)
				}
			}
			_ = tx.Delete(&ex).Error
		}

		// Sinkronkan metadata bersama ke anggota draf yang sudah tersimpan
		syncUpdates := map[string]interface{}{
			"kategori_pendaftar":   k.KategoriPendaftar,
			"posisi_bidang":        k.PosisiBidang,
			"tanggal_mulai":        k.TanggalMulai,
			"tanggal_selesai":      k.TanggalSelesai,
			"file_surat_pengantar": k.FileSuratPengantar,
			"file_proposal_magang": k.FileProposalMagang,
		}
		if kategori == "mahasiswa" {
			syncUpdates["asal_kampus"] = asalInstitusi
			if kategoriChanged {
				syncUpdates["nisn"] = ""
				syncUpdates["asal_sekolah"] = ""
				syncUpdates["kelas"] = ""
				syncUpdates["jurusan_sekolah"] = ""
			}
		} else {
			syncUpdates["asal_sekolah"] = asalInstitusi
			if kategoriChanged {
				syncUpdates["npm_nim"] = ""
				syncUpdates["asal_kampus"] = ""
				syncUpdates["fakultas"] = ""
				syncUpdates["program_studi"] = ""
				syncUpdates["semester"] = ""
			}
		}
		if err := tx.Model(&models.PendaftaranMagang{}).
			Where("kelompok_id = ? AND status_pendaftaran = 'draft'", k.ID).
			Updates(syncUpdates).Error; err != nil {
			return err
		}

		resultID = k.ID
		return nil
	})
	if errTx != nil {
		cleanupUploadedFiles(newFiles...)
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan informasi draf kelompok")
		return
	}

	hapusFileLama(oldFilesToDelete...)

	freshDraft, _ := loadDraftKelompok(config.DB, userID)
	if freshDraft == nil {
		var fallback models.KelompokPendaftaran
		config.DB.Preload("Anggota", func(tx *gorm.DB) *gorm.DB { return tx.Order("urutan_anggota asc") }).First(&fallback, resultID)
		freshDraft = &fallback
	}

	utils.SuccessResponse(c, http.StatusOK, "Informasi tim & berkas kolektif berhasil disimpan", freshDraft)
}

// [ROLE: PENDAFTAR]
// SaveDraftAnggotaKelompok menyimpan data diri, pendidikan, dan berkas pribadi untuk satu personel tim
// (urutan = 1 untuk Ketua Tim, urutan = 2..5 untuk Anggota) ke dalam draf kelompok.
// Endpoint: POST /api/pendaftaran/kelompok/draft/anggota/:urutan
func SaveDraftAnggotaKelompok(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	urutan, errUrutan := strconv.Atoi(strings.TrimSpace(c.Param("urutan")))
	if errUrutan != nil || urutan < 1 || urutan > MaxAnggotaKelompok {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nomor urut anggota tidak valid")
		return
	}

	kelompok, errDraft := loadDraftKelompok(config.DB, userID)
	if errDraft != nil || kelompok == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Lengkapi informasi tim dan bidang penempatan terlebih dahulu")
		return
	}
	if urutan > kelompok.JumlahAnggota {
		utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Nomor urut melebihi jumlah anggota tim (%d orang)", kelompok.JumlahAnggota))
		return
	}

	var existingMember models.PendaftaranMagang
	hasMember := config.DB.Where("kelompok_id = ? AND urutan_anggota = ? AND status_pendaftaran = 'draft'", kelompok.ID, urutan).
		First(&existingMember).Error == nil

	namaLengkap := strings.TrimSpace(c.PostForm("nama_lengkap"))
	email := strings.TrimSpace(strings.ToLower(c.PostForm("email")))
	nomorHP := strings.TrimSpace(c.PostForm("nomor_hp"))
	alamatLengkap := strings.TrimSpace(c.PostForm("alamat_lengkap"))
	tempatLahir := strings.TrimSpace(c.PostForm("tempat_lahir"))
	tanggalLahir := strings.TrimSpace(c.PostForm("tanggal_lahir"))
	jenisKelamin := strings.TrimSpace(c.PostForm("jenis_kelamin"))

	if namaLengkap == "" || email == "" || nomorHP == "" || alamatLengkap == "" ||
		tempatLahir == "" || tanggalLahir == "" || jenisKelamin == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Data diri anggota belum lengkap")
		return
	}
	if !strings.Contains(email, "@") || !strings.Contains(email, ".") {
		utils.ErrorResponse(c, http.StatusBadRequest, "Format email tidak valid")
		return
	}
	validTglLahir, errLahir := utils.ValidateTanggalLahir(tanggalLahir)
	if errLahir != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, errLahir.Error())
		return
	}
	if !digitOnlyRegex.MatchString(nomorHP) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nomor HP harus berupa angka")
		return
	}

	// Cek duplikasi email dengan anggota lain di dalam tim yang sama
	for _, a := range kelompok.Anggota {
		if a.UrutanAnggota != urutan && strings.EqualFold(strings.TrimSpace(a.Email), email) {
			utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Email '%s' sudah dipakai oleh personel lain di dalam tim ini", email))
			return
		}
	}

	if urutan == 1 {
		if msg := CekEmailTerpakai(config.DB, email, kelompok.ID, userID); msg != "" {
			utils.ErrorResponse(c, http.StatusBadRequest, msg)
			return
		}
	} else {
		var ketuaUser models.User
		if config.DB.Select("id, email").First(&ketuaUser, userID).Error == nil {
			if strings.EqualFold(strings.TrimSpace(ketuaUser.Email), email) {
				utils.ErrorResponse(c, http.StatusBadRequest, "Email anggota tidak boleh sama dengan email akun Ketua Tim")
				return
			}
		}
		if msg := CekEmailTerpakai(config.DB, email, kelompok.ID, 0); msg != "" {
			utils.ErrorResponse(c, http.StatusBadRequest, msg)
			return
		}
	}

	kategori := kelompok.KategoriPendaftar
	npmNim := strings.TrimSpace(c.PostForm("npm_nim"))
	asalKampus := strings.TrimSpace(c.PostForm("asal_kampus"))
	fakultas := strings.TrimSpace(c.PostForm("fakultas"))
	programStudi := strings.TrimSpace(c.PostForm("program_studi"))
	semester := strings.TrimSpace(c.PostForm("semester"))

	nisn := strings.TrimSpace(c.PostForm("nisn"))
	asalSekolah := strings.TrimSpace(c.PostForm("asal_sekolah"))
	kelas := strings.TrimSpace(c.PostForm("kelas"))
	jurusanSekolah := strings.TrimSpace(c.PostForm("jurusan_sekolah"))

	if kategori == "mahasiswa" {
		if asalKampus == "" {
			asalKampus = kelompok.AsalInstitusi
		}
		if npmNim == "" || asalKampus == "" || fakultas == "" || programStudi == "" {
			utils.ErrorResponse(c, http.StatusBadRequest, "Data pendidikan mahasiswa belum lengkap")
			return
		}
		if semester != "" {
			semesterInt, errSem := strconv.Atoi(semester)
			if errSem != nil || semesterInt < 1 || semesterInt > 14 {
				utils.ErrorResponse(c, http.StatusBadRequest, "Semester harus angka antara 1-14")
				return
			}
		}
		for _, a := range kelompok.Anggota {
			if a.UrutanAnggota != urutan && strings.TrimSpace(a.NpmNim) != "" && strings.EqualFold(strings.TrimSpace(a.NpmNim), npmNim) {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("NPM/NIM '%s' duplikat dengan personel lain dalam tim ini", npmNim))
				return
			}
		}
	} else {
		if asalSekolah == "" {
			asalSekolah = kelompok.AsalInstitusi
		}
		if nisn == "" || asalSekolah == "" || kelas == "" || jurusanSekolah == "" {
			utils.ErrorResponse(c, http.StatusBadRequest, "Data pendidikan siswa belum lengkap")
			return
		}
		for _, a := range kelompok.Anggota {
			if a.UrutanAnggota != urutan && strings.TrimSpace(a.Nisn) != "" && strings.EqualFold(strings.TrimSpace(a.Nisn), nisn) {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("NISN '%s' duplikat dengan personel lain dalam tim ini", nisn))
				return
			}
		}
	}

	pasFotoRequired := !hasMember || strings.TrimSpace(existingMember.FilePasFoto) == ""
	cvHeader, err := validateUploadedFile(c, "file_cv", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	transkripHeader, err := validateUploadedFile(c, "file_transkrip", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	portofolioHeader, err := validateUploadedFile(c, "file_portofolio", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	pasFotoHeader, err := validateUploadedFile(c, "file_pas_foto", pasFotoRequired, imageExtensions, imageMimeTypes, imageLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	var newFiles []string
	var oldFiles []string

	fileCV := existingMember.FileCV
	fileTranskrip := existingMember.FileTranskrip
	filePortofolio := existingMember.FilePortofolio
	filePasFoto := existingMember.FilePasFoto

	if cvHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, cvHeader, "file_cv", "cv")
		if errSave != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newFiles = append(newFiles, saved)
		if fileCV != "" {
			oldFiles = append(oldFiles, fileCV)
		}
		fileCV = saved
	} else if c.PostForm("hapus_file_cv") == "true" && fileCV != "" {
		oldFiles = append(oldFiles, fileCV)
		fileCV = ""
	}

	if transkripHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, transkripHeader, "file_transkrip", "transkrip")
		if errSave != nil {
			cleanupUploadedFiles(newFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newFiles = append(newFiles, saved)
		if fileTranskrip != "" {
			oldFiles = append(oldFiles, fileTranskrip)
		}
		fileTranskrip = saved
	} else if c.PostForm("hapus_file_transkrip") == "true" && fileTranskrip != "" {
		oldFiles = append(oldFiles, fileTranskrip)
		fileTranskrip = ""
	}

	if portofolioHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, portofolioHeader, "file_portofolio", "portofolio")
		if errSave != nil {
			cleanupUploadedFiles(newFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newFiles = append(newFiles, saved)
		if filePortofolio != "" {
			oldFiles = append(oldFiles, filePortofolio)
		}
		filePortofolio = saved
	} else if c.PostForm("hapus_file_portofolio") == "true" && filePortofolio != "" {
		oldFiles = append(oldFiles, filePortofolio)
		filePortofolio = ""
	}

	if pasFotoHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, pasFotoHeader, "file_pas_foto", "pas_foto")
		if errSave != nil {
			cleanupUploadedFiles(newFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newFiles = append(newFiles, saved)
		if filePasFoto != "" {
			oldFiles = append(oldFiles, filePasFoto)
		}
		filePasFoto = saved
	}

	var member models.PendaftaranMagang
	if hasMember {
		member = existingMember
	}

	kelompokID := kelompok.ID
	member.KelompokID = &kelompokID
	member.UrutanAnggota = urutan
	if urutan == 1 {
		uidCopy := userID
		member.UserID = &uidCopy
		member.PeranKelompok = "ketua"
	} else {
		member.UserID = nil
		member.PeranKelompok = "anggota"
	}
	member.KategoriPendaftar = kategori
	member.NamaLengkap = namaLengkap
	member.Email = email
	member.NomorHP = nomorHP
	member.AlamatLengkap = alamatLengkap
	member.TempatLahir = tempatLahir
	member.TanggalLahir = validTglLahir
	member.JenisKelamin = jenisKelamin
	member.NpmNim = npmNim
	member.AsalKampus = asalKampus
	member.Fakultas = fakultas
	member.ProgramStudi = programStudi
	member.Semester = semester
	member.Nisn = nisn
	member.AsalSekolah = asalSekolah
	member.Kelas = kelas
	member.JurusanSekolah = jurusanSekolah
	member.PosisiBidang = kelompok.PosisiBidang
	member.TanggalMulai = kelompok.TanggalMulai
	member.TanggalSelesai = kelompok.TanggalSelesai
	member.FileSuratPengantar = kelompok.FileSuratPengantar
	member.FileProposalMagang = kelompok.FileProposalMagang
	member.FileCV = fileCV
	member.FileTranskrip = fileTranskrip
	member.FilePortofolio = filePortofolio
	member.FilePasFoto = filePasFoto
	member.StatusPendaftaran = "draft"

	if err := config.DB.Save(&member).Error; err != nil {
		cleanupUploadedFiles(newFiles...)
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan data anggota tim")
		return
	}

	hapusFileLama(oldFiles...)

	freshDraft, _ := loadDraftKelompok(config.DB, userID)
	utils.SuccessResponse(c, http.StatusOK, fmt.Sprintf("Data personel ke-%d berhasil disimpan ke draf", urutan), freshDraft)
}

// [ROLE: PENDAFTAR]
// AjukanKelompok memfinalisasi draf kelompok secara atomik (dengan row-level lock kuota bidang)
// sehingga seluruh personel tim masuk antrean verifikasi admin bersamaan.
// Endpoint: POST /api/pendaftaran/kelompok/ajukan
func AjukanKelompok(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var existingSubmitted models.PendaftaranMagang
	if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", userID).First(&existingSubmitted).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Anda sudah pernah mengirim pendaftaran magang")
		return
	}

	if dibuka, alasan := PendaftaranSedangDibuka(); !dibuka {
		if alasan == "" {
			alasan = "Pendaftaran magang sedang ditutup"
		}
		utils.ErrorResponse(c, http.StatusForbidden, alasan)
		return
	}

	var kelompokFinal models.KelompokPendaftaran
	var ketuaRecord models.PendaftaranMagang

	var httpErrStatus int
	var httpErrMsg string

	errTx := config.DB.Transaction(func(tx *gorm.DB) error {
		var k models.KelompokPendaftaran
		if err := tx.Preload("Anggota", func(q *gorm.DB) *gorm.DB {
			return q.Order("urutan_anggota asc")
		}).Where("ketua_user_id = ? AND status_kelompok = 'draft'", userID).
			Order("id desc").First(&k).Error; err != nil {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = "Draf pendaftaran kelompok tidak ditemukan"
			return err
		}

		if len(k.Anggota) != k.JumlahAnggota {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = fmt.Sprintf("Data anggota belum lengkap (%d dari %d personel terisi)", len(k.Anggota), k.JumlahAnggota)
			return fmt.Errorf("%s", httpErrMsg)
		}

		if strings.TrimSpace(k.FileSuratPengantar) == "" {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = "Surat pengantar kolektif wajib diunggah sebelum mengajukan"
			return fmt.Errorf("%s", httpErrMsg)
		}
		if k.KategoriPendaftar == "mahasiswa" && strings.TrimSpace(k.FileProposalMagang) == "" {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = "Proposal magang wajib diunggah untuk kategori mahasiswa"
			return fmt.Errorf("%s", httpErrMsg)
		}

		validMulai, validSelesai, errPer := utils.ValidatePeriodeMagang(k.TanggalMulai, k.TanggalSelesai, true)
		if errPer != nil {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = errPer.Error()
			return errPer
		}
		k.TanggalMulai = validMulai
		k.TanggalSelesai = validSelesai

		seenEmails := map[string]bool{}
		for idx, a := range k.Anggota {
			expectedUrutan := idx + 1
			if a.UrutanAnggota != expectedUrutan {
				httpErrStatus = http.StatusBadRequest
				httpErrMsg = fmt.Sprintf("Data personel ke-%d belum lengkap", expectedUrutan)
				return fmt.Errorf("%s", httpErrMsg)
			}
			if strings.TrimSpace(a.FilePasFoto) == "" {
				httpErrStatus = http.StatusBadRequest
				httpErrMsg = fmt.Sprintf("Pas foto personel ke-%d (%s) wajib diunggah", expectedUrutan, a.NamaLengkap)
				return fmt.Errorf("%s", httpErrMsg)
			}
			em := strings.ToLower(strings.TrimSpace(a.Email))
			if seenEmails[em] {
				httpErrStatus = http.StatusBadRequest
				httpErrMsg = fmt.Sprintf("Terdapat duplikasi email '%s' di dalam daftar tim", em)
				return fmt.Errorf("%s", httpErrMsg)
			}
			seenEmails[em] = true

			exclUID := uint(0)
			if a.UrutanAnggota == 1 {
				exclUID = userID
			}
			if msg := CekEmailTerpakai(tx, em, k.ID, exclUID); msg != "" {
				httpErrStatus = http.StatusBadRequest
				httpErrMsg = msg
				return fmt.Errorf("%s", msg)
			}
		}

		// Kunci baris bidang dengan SELECT ... FOR UPDATE untuk mencegah race condition kuota
		var bidangTarget models.BidangMagang
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("nama = ?", k.PosisiBidang).
			First(&bidangTarget).Error; err != nil {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = "Bidang magang yang dipilih tidak ditemukan"
			return err
		}
		if !bidangTarget.IsActive {
			httpErrStatus = http.StatusBadRequest
			httpErrMsg = fmt.Sprintf("Pendaftaran untuk bidang '%s' saat ini sedang ditutup", bidangTarget.Nama)
			return fmt.Errorf("%s", httpErrMsg)
		}
		if bidangTarget.Kuota > 0 {
			terpesan := utils.HitungKursiBidangTerpesan(tx, bidangTarget.Nama, 0, 0)
			sisa := int64(bidangTarget.Kuota) - terpesan
			if sisa < int64(k.JumlahAnggota) {
				httpErrStatus = http.StatusConflict
				if sisa <= 0 {
					httpErrMsg = fmt.Sprintf("Mohon maaf, kuota bidang '%s' baru saja penuh (%d/%d terpakai). Silakan pilih bidang penempatan lain.", bidangTarget.Nama, terpesan, bidangTarget.Kuota)
				} else {
					httpErrMsg = fmt.Sprintf("Mohon maaf, kuota bidang '%s' baru saja berubah. Sisa kuota saat ini tinggal %d kursi, sedangkan tim Anda membutuhkan %d kursi.", bidangTarget.Nama, sisa, k.JumlahAnggota)
				}
				return fmt.Errorf("%s", httpErrMsg)
			}
		}

		k.StatusKelompok = "menunggu"
		if err := tx.Save(&k).Error; err != nil {
			httpErrStatus = http.StatusInternalServerError
			httpErrMsg = "Gagal mengirim pengajuan kelompok"
			return err
		}

		for i := range k.Anggota {
			k.Anggota[i].StatusPendaftaran = "menunggu"
			k.Anggota[i].PosisiBidang = k.PosisiBidang
			k.Anggota[i].TanggalMulai = k.TanggalMulai
			k.Anggota[i].TanggalSelesai = k.TanggalSelesai
			k.Anggota[i].FileSuratPengantar = k.FileSuratPengantar
			k.Anggota[i].FileProposalMagang = k.FileProposalMagang
			if err := tx.Save(&k.Anggota[i]).Error; err != nil {
				httpErrStatus = http.StatusInternalServerError
				httpErrMsg = "Gagal memperbarui status anggota tim"
				return err
			}
			if k.Anggota[i].UrutanAnggota == 1 {
				ketuaRecord = k.Anggota[i]
			}
		}

		kelompokFinal = k
		return nil
	})

	if errTx != nil {
		if httpErrStatus == 0 {
			httpErrStatus = http.StatusInternalServerError
		}
		if httpErrMsg == "" {
			httpErrMsg = "Gagal mengajukan pendaftaran kelompok"
		}
		utils.ErrorResponse(c, httpErrStatus, httpErrMsg)
		return
	}

	// Email konfirmasi ke Ketua Tim + notifikasi in-app & email ke seluruh admin
	go func(kf models.KelompokPendaftaran, kr models.PendaftaranMagang) {
		err := services.SendEmail(
			kr.Email,
			"Pendaftaran Kelompok Magang Berhasil Dikirim",
			emailtemplates.TemplatePendaftaranKelompokBerhasil(kr.NamaLengkap, kf.KodeTim, kf.PosisiBidang, kf.JumlahAnggota),
		)
		if err != nil {
			log.Println("Gagal mengirim email pendaftaran kelompok:", err)
		}

		services.KirimNotifikasiAdmin(
			"pendaftaran_baru",
			"Pendaftaran Kelompok Baru",
			fmt.Sprintf("Tim %s (%s - %d orang) mendaftar di bidang %s.", kf.KodeTim, kr.NamaLengkap, kf.JumlahAnggota, kf.PosisiBidang),
			"pendaftaran_magangs", &kr.ID,
			fmt.Sprintf("/admin/pendaftaran?id=%d", kr.ID),
			"tinggi", false,
		)

		subject := fmt.Sprintf("Pendaftaran Kelompok Baru (%d Orang): %s - %s", kf.JumlahAnggota, kr.NamaLengkap, kf.PosisiBidang)
		body := emailtemplates.TemplatePendaftaranKelompokBaruAdmin(
			kr.NamaLengkap, kf.KodeTim, kf.KategoriPendaftar, kf.AsalInstitusi,
			kf.PosisiBidang, kf.TanggalMulai, kf.TanggalSelesai, kf.JumlahAnggota, kr.ID,
		)
		services.KirimEmailKeSemuaAdmin(subject, body)
	}(kelompokFinal, ketuaRecord)

	utils.SuccessResponse(c, http.StatusCreated, "Pendaftaran magang kelompok berhasil dikirim", kelompokFinal)
}

// [ROLE: PENDAFTAR]
// DeleteDraftKelompok membatalkan dan menghapus draf pengajuan kelompok beserta file sementara yang diunggah.
// Endpoint: DELETE /api/pendaftaran/kelompok/draft
func DeleteDraftKelompok(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	HapusSemuaDrafKelompokUser(config.DB, userID)
	utils.SuccessResponse(c, http.StatusOK, "Draf pendaftaran kelompok berhasil dihapus", nil)
}

// [ROLE: PENDAFTAR]
// RevisiDokumenKelompok menangani unggahan perbaikan berkas kolektif dan/atau berkas per anggota
// oleh Ketua Tim ketika pengajuan kelompok berstatus 'revisi'.
// Endpoint: PUT /api/pendaftaran/kelompok/revisi
func RevisiDokumenKelompok(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var ketua models.PendaftaranMagang
	if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", userID).
		Order("id desc").First(&ketua).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran tidak ditemukan")
		return
	}
	if ketua.KelompokID == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Pendaftaran ini bukan pendaftaran kelompok")
		return
	}

	var kelompok models.KelompokPendaftaran
	if err := config.DB.Preload("Anggota", func(tx *gorm.DB) *gorm.DB {
		return tx.Order("urutan_anggota asc")
	}).First(&kelompok, *ketua.KelompokID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data kelompok tidak ditemukan")
		return
	}

	if kelompok.StatusKelompok != "revisi" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Dokumen hanya dapat diperbaiki jika status pendaftaran revisi")
		return
	}
	if kelompok.BatasRevisiPada != nil && utils.SekarangWIB().After(*kelompok.BatasRevisiPada) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Batas waktu perbaikan berkas telah berakhir sehingga dokumen tidak dapat direvisi lagi")
		return
	}

	// Validasi semua berkas yang diunggah terlebih dahulu (kolektif & per anggota)
	suratHeader, err := validateUploadedFile(c, "file_surat_pengantar", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	proposalHeader, err := validateUploadedFile(c, "file_proposal_magang", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	type revItem struct {
		fieldName string
		folder    string
		isImage   bool
	}
	personalDocDefs := []revItem{
		{"file_cv", "cv", false},
		{"file_transkrip", "transkrip", false},
		{"file_portofolio", "portofolio", false},
		{"file_pas_foto", "pas_foto", true},
	}

	type parsedMemberUpload struct {
		memberID uint
		field    string
		folder   string
		path     string
	}
	hasAnyUpload := suratHeader != nil || proposalHeader != nil

	// Validasi header per anggota terlebih dahulu sebelum menulis file ke disk
	type pendingSave struct {
		memberID uint
		field    string
		folder   string
		formKey  string
	}
	var pendingSaves []pendingSave

	for _, a := range kelompok.Anggota {
		for _, def := range personalDocDefs {
			formKey := fmt.Sprintf("member_%d_%s", a.ID, def.fieldName)
			exts, mimes, label := pdfExtensions, pdfMimeTypes, pdfLabel
			if def.isImage {
				exts, mimes, label = imageExtensions, imageMimeTypes, imageLabel
			}
			hdr, errVal := validateUploadedFile(c, formKey, false, exts, mimes, label)
			if errVal != nil {
				utils.ErrorResponse(c, http.StatusBadRequest, errVal.Error())
				return
			}
			if hdr != nil {
				hasAnyUpload = true
				pendingSaves = append(pendingSaves, pendingSave{
					memberID: a.ID,
					field:    def.fieldName,
					folder:   def.folder,
					formKey:  formKey,
				})
			}
		}
	}

	if !hasAnyUpload {
		utils.ErrorResponse(c, http.StatusBadRequest, "Tidak ada dokumen revisi yang diunggah")
		return
	}

	var newUploadedFiles []string
	var oldFilesToDelete []string

	newSurat := ""
	newProposal := ""
	if suratHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, suratHeader, "file_surat_pengantar", "surat_pengantar")
		if errSave != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newUploadedFiles = append(newUploadedFiles, saved)
		if kelompok.FileSuratPengantar != "" {
			oldFilesToDelete = append(oldFilesToDelete, kelompok.FileSuratPengantar)
		}
		newSurat = saved
	}
	if proposalHeader != nil {
		saved, errSave := saveUploadedFileFromHeader(c, proposalHeader, "file_proposal_magang", "proposal")
		if errSave != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newUploadedFiles = append(newUploadedFiles, saved)
		if kelompok.FileProposalMagang != "" {
			oldFilesToDelete = append(oldFilesToDelete, kelompok.FileProposalMagang)
		}
		newProposal = saved
	}

	savedPerMember := make([]parsedMemberUpload, 0, len(pendingSaves))
	for _, ps := range pendingSaves {
		hdr, _ := c.FormFile(ps.formKey)
		saved, errSave := saveUploadedFileFromHeader(c, hdr, ps.formKey, ps.folder)
		if errSave != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, errSave.Error())
			return
		}
		newUploadedFiles = append(newUploadedFiles, saved)
		savedPerMember = append(savedPerMember, parsedMemberUpload{
			memberID: ps.memberID,
			field:    ps.field,
			folder:   ps.folder,
			path:     saved,
		})
	}

	catatanPeserta := c.PostForm("catatan")

	errTx := config.DB.Transaction(func(tx *gorm.DB) error {
		if newSurat != "" {
			kelompok.FileSuratPengantar = newSurat
		}
		if newProposal != "" {
			kelompok.FileProposalMagang = newProposal
		}
		kelompok.StatusKelompok = "menunggu"
		kelompok.CatatanAdmin = ""
		kelompok.CatatanPeserta = catatanPeserta
		kelompok.RevisiDimintaPada = nil
		kelompok.BatasRevisiPada = nil
		kelompok.PengingatRevisiTerakhir = ""

		if err := tx.Save(&kelompok).Error; err != nil {
			return err
		}

		// Map upload baru per memberID -> field -> path
		memberUploadMap := map[uint]map[string]string{}
		for _, su := range savedPerMember {
			if memberUploadMap[su.memberID] == nil {
				memberUploadMap[su.memberID] = map[string]string{}
			}
			memberUploadMap[su.memberID][su.field] = su.path
		}

		for i := range kelompok.Anggota {
			m := &kelompok.Anggota[i]
			existingDetail := map[string]verifikasiEntry{}
			if m.DetailVerifikasi != "" {
				_ = json.Unmarshal([]byte(m.DetailVerifikasi), &existingDetail)
			}

			if newSurat != "" {
				m.FileSuratPengantar = newSurat
				delete(existingDetail, "file_surat_pengantar")
			}
			if newProposal != "" {
				m.FileProposalMagang = newProposal
				delete(existingDetail, "file_proposal_magang")
			}
			if uploads, ok := memberUploadMap[m.ID]; ok {
				for field, newPath := range uploads {
					switch field {
					case "file_cv":
						if m.FileCV != "" {
							oldFilesToDelete = append(oldFilesToDelete, m.FileCV)
						}
						m.FileCV = newPath
					case "file_transkrip":
						if m.FileTranskrip != "" {
							oldFilesToDelete = append(oldFilesToDelete, m.FileTranskrip)
						}
						m.FileTranskrip = newPath
					case "file_portofolio":
						if m.FilePortofolio != "" {
							oldFilesToDelete = append(oldFilesToDelete, m.FilePortofolio)
						}
						m.FilePortofolio = newPath
					case "file_pas_foto":
						if m.FilePasFoto != "" {
							oldFilesToDelete = append(oldFilesToDelete, m.FilePasFoto)
						}
						m.FilePasFoto = newPath
					}
					delete(existingDetail, field)
				}
			}

			updatedDetailJSON, errJSON := json.Marshal(existingDetail)
			if errJSON != nil {
				updatedDetailJSON = []byte("{}")
			}

			m.StatusPendaftaran = "menunggu"
			m.CatatanAdmin = ""
			m.DetailVerifikasi = string(updatedDetailJSON)
			m.CatatanPeserta = catatanPeserta
			m.RevisiDimintaPada = nil
			m.BatasRevisiPada = nil
			m.PengingatRevisiTerakhir = ""

			if err := tx.Save(m).Error; err != nil {
				return err
			}
		}
		return nil
	})

	if errTx != nil {
		cleanupUploadedFiles(newUploadedFiles...)
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan revisi dokumen kelompok")
		return
	}

	hapusFileLama(oldFilesToDelete...)

	go func(kf models.KelompokPendaftaran, kr models.PendaftaranMagang, ctt string) {
		services.KirimNotifikasiAdmin(
			"revisi_dokumen",
			"Revisi dokumen tim diterima",
			fmt.Sprintf("Tim %s (%s) mengirim ulang dokumen revisi dan menunggu verifikasi ulang.", kf.KodeTim, kr.NamaLengkap),
			"pendaftaran_magangs", &kr.ID,
			fmt.Sprintf("/admin/pendaftaran?id=%d", kr.ID),
			"tinggi", true,
		)
		_ = services.SendEmail(kr.Email, "Revisi Berkas Pendaftaran Kelompok Berhasil Dikirim", emailtemplates.TemplateRevisiDokumenBerhasil(kr.NamaLengkap))
		subject := fmt.Sprintf("Berkas Revisi Kelompok Masuk (%s): %s - %s", kf.KodeTim, kr.NamaLengkap, kf.PosisiBidang)
		body := emailtemplates.TemplateRevisiDokumenMasukAdmin(kr.NamaLengkap, kf.KategoriPendaftar, kf.PosisiBidang, ctt, kr.ID)
		services.KirimEmailKeSemuaAdmin(subject, body)
	}(kelompok, ketua, catatanPeserta)

	utils.SuccessResponse(c, http.StatusOK, "Revisi dokumen kelompok berhasil dikirim dan menunggu review ulang admin", kelompok)
}
