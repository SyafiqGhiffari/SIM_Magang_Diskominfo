// ==============================================================================
// CONTROLLER: PENDAFTARAN MAGANG CONTROLLER
// DESKRIPSI : Pengelolaan formulir dan berkas pendaftaran magang bagi calon peserta,
//             peninjauan dan verifikasi checklist berkas oleh admin, serta otomatisasi
//             pembuatan akun magang saat pendaftar dinyatakan diterima.
// ROLE TERKAIT: [ROLE: PENDAFTAR], [ROLE: ADMIN]
// ==============================================================================

package controllers

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/services"
	emailtemplates "sim-magang-backend/services/email_templates"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Struktur satu entri status verifikasi per-dokumen (dipakai untuk parse/serialize JSON DetailVerifikasi)
type verifikasiEntry struct {
	Status string `json:"status"`
	Note   string `json:"note"`
}

// Fungsi untuk mengambil user_id dari context yang disimpan oleh middleware
func getUserIDFromContext(c *gin.Context) (uint, bool) {
	userIDValue, exists := c.Get("user_id")
	if !exists {
		return 0, false
	}

	switch v := userIDValue.(type) {
	case float64:
		return uint(v), true
	case uint:
		return v, true
	case int:
		return uint(v), true
	default:
		return 0, false
	}
}

// Fungsi untuk validasi file saja, belum menyimpan file ke folder uploads
const maxFileSize = 2 * 1024 * 1024 // 2 MB

var digitOnlyRegex = regexp.MustCompile(`^[0-9]+$`)

var pdfExtensions = map[string]bool{".pdf": true}
var imageExtensions = map[string]bool{".jpg": true, ".jpeg": true, ".png": true}

var pdfMimeTypes = map[string]bool{"application/pdf": true}
var imageMimeTypes = map[string]bool{"image/jpeg": true, "image/png": true}

const pdfLabel = "PDF"
const imageLabel = "JPG, JPEG, atau PNG"

func validateUploadedFile(c *gin.Context, fieldName string, required bool, allowedExt map[string]bool, allowedMime map[string]bool, allowedLabel string) (*multipart.FileHeader, error) {
	file, err := c.FormFile(fieldName)

	if err != nil {
		if required {
			return nil, errors.New("file " + fieldName + " wajib diunggah")
		}
		return nil, nil
	}

	if file.Size > maxFileSize {
		return nil, errors.New("ukuran file " + fieldName + " maksimal 2 MB")
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	if !allowedExt[ext] {
		return nil, errors.New("format file " + fieldName + " harus " + allowedLabel)
	}

	// --- Cek isi file lewat magic bytes, bukan hanya ekstensi ---
	src, err := file.Open()
	if err != nil {
		return nil, errors.New("gagal membaca file " + fieldName)
	}
	defer src.Close()

	buf := make([]byte, 512)
	n, _ := src.Read(buf)
	contentType := http.DetectContentType(buf[:n])

	if !allowedMime[contentType] {
		return nil, errors.New("isi file " + fieldName + " tidak sesuai format yang diklaim (harus " + allowedLabel + ")")
	}

	return file, nil
}

// Fungsi untuk menyimpan file setelah semua file dinyatakan valid
func saveUploadedFileFromHeader(c *gin.Context, file *multipart.FileHeader, fieldName string, folderName string) (string, error) {
	if file == nil {
		return "", nil
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))

	uploadDir := filepath.Join("uploads", "pendaftaran", folderName)

	if err := os.MkdirAll(uploadDir, os.ModePerm); err != nil {
		return "", errors.New("gagal membuat folder upload")
	}

	fileName := fmt.Sprintf("%d_%s%s", time.Now().UnixNano(), fieldName, ext)
	filePath := filepath.Join(uploadDir, fileName)

	if err := c.SaveUploadedFile(file, filePath); err != nil {
		return "", errors.New("gagal menyimpan file " + fieldName)
	}

	return strings.ReplaceAll(filePath, "\\", "/"), nil
}

// Fungsi untuk menghapus file jika proses berikutnya gagal
func cleanupUploadedFiles(filePaths ...string) {
	for _, path := range filePaths {
		if path != "" {
			_ = os.Remove(path)
		}
	}
}

// hapusFileLama menghapus file fisik lama dari folder uploads.
// Aman dipanggil dengan string kosong, path duplikat, atau path di luar uploads
// (path di luar folder uploads sengaja diabaikan demi keamanan).
func hapusFileLama(paths ...string) {
	for _, p := range paths {
		p = strings.TrimSpace(strings.ReplaceAll(p, "\\", "/"))
		if p == "" {
			continue
		}
		p = strings.TrimPrefix(p, "/")

		// Proteksi: hanya boleh menghapus di dalam folder uploads
		if !strings.HasPrefix(p, "uploads/") || strings.Contains(p, "..") {
			continue
		}
		if info, err := os.Stat(p); err != nil || info.IsDir() {
			continue
		}
		_ = os.Remove(p)
	}
}

// gantiFile menghapus pathLama HANYA jika benar-benar diganti file baru yang berbeda.
func gantiFile(pathLama, pathBaru string) {
	lama := strings.ReplaceAll(strings.TrimSpace(pathLama), "\\", "/")
	baru := strings.ReplaceAll(strings.TrimSpace(pathBaru), "\\", "/")
	if lama == "" || baru == "" || lama == baru {
		return
	}
	hapusFileLama(lama)
}

// [ROLE: PENDAFTAR]
// CreatePendaftaranMagang mengirim formulir pendaftaran magang baru beserta dokumen persyaratan (CV, surat pengantar, transkrip, portofolio, pas foto, proposal).
// Endpoint: POST /api/pendaftaran/magang
func CreatePendaftaranMagang(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var existingPendaftaran models.PendaftaranMagang
	if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", userID).First(&existingPendaftaran).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Anda sudah pernah mengirim pendaftaran magang")
		return
	}

	// Tolak pengiriman jika admin sedang menutup pendaftaran atau di luar periode.
	if dibuka, alasan := PendaftaranSedangDibuka(); !dibuka {
		if alasan == "" {
			alasan = "Pendaftaran magang sedang ditutup"
		}
		utils.ErrorResponse(c, http.StatusForbidden, alasan)
		return
	}

	kategoriPendaftar := c.PostForm("kategori_pendaftar")
	if kategoriPendaftar != "mahasiswa" && kategoriPendaftar != "siswa" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Kategori pendaftar harus mahasiswa atau siswa")
		return
	}

	// Data Diri (wajib untuk kedua kategori)
	namaLengkap := c.PostForm("nama_lengkap")
	email := c.PostForm("email")
	nomorHP := c.PostForm("nomor_hp")
	alamatLengkap := c.PostForm("alamat_lengkap")
	tempatLahir := c.PostForm("tempat_lahir")
	tanggalLahir := c.PostForm("tanggal_lahir")
	jenisKelamin := c.PostForm("jenis_kelamin")

	if namaLengkap == "" || email == "" || nomorHP == "" || alamatLengkap == "" ||
		tempatLahir == "" || tanggalLahir == "" || jenisKelamin == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Data diri belum lengkap")
		return
	}

	validTglLahir, errLahir := utils.ValidateTanggalLahir(tanggalLahir)
	if errLahir != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, errLahir.Error())
		return
	}
	tanggalLahir = validTglLahir

	if !digitOnlyRegex.MatchString(nomorHP) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nomor HP harus berupa angka")
		return
	}

	if msg := CekEmailTerpakai(config.DB, email, 0, userID); msg != "" {
		utils.ErrorResponse(c, http.StatusBadRequest, msg)
		return
	}

	// Data Pendidikan (kondisional per kategori)
	npmNim := c.PostForm("npm_nim")
	asalKampus := c.PostForm("asal_kampus")
	fakultas := c.PostForm("fakultas")
	programStudi := c.PostForm("program_studi")
	semester := c.PostForm("semester")

	nisn := c.PostForm("nisn")
	asalSekolah := c.PostForm("asal_sekolah")
	kelas := c.PostForm("kelas")
	jurusanSekolah := c.PostForm("jurusan_sekolah")

	if kategoriPendaftar == "mahasiswa" {
		if npmNim == "" || asalKampus == "" || fakultas == "" || programStudi == "" {
			utils.ErrorResponse(c, http.StatusBadRequest, "Data pendidikan mahasiswa belum lengkap")
			return
		}
		if semester != "" {
			semesterInt, err := strconv.Atoi(semester)
			if err != nil || semesterInt < 1 || semesterInt > 14 {
				utils.ErrorResponse(c, http.StatusBadRequest, "Semester harus angka antara 1-14")
				return
			}
		}
	} else {
		if nisn == "" || asalSekolah == "" || kelas == "" {
			utils.ErrorResponse(c, http.StatusBadRequest, "Data pendidikan siswa belum lengkap")
			return
		}
	}

	// Data Magang (wajib untuk kedua kategori)
	posisiBidang := c.PostForm("posisi_bidang")
	tanggalMulai := c.PostForm("tanggal_mulai")
	tanggalSelesai := c.PostForm("tanggal_selesai")

	if posisiBidang == "" || tanggalMulai == "" || tanggalSelesai == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Data magang belum lengkap")
		return
	}

	validMulai, validSelesai, errPeriode := utils.ValidatePeriodeMagang(tanggalMulai, tanggalSelesai, true)
	if errPeriode != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, errPeriode.Error())
		return
	}
	tanggalMulai = validMulai
	tanggalSelesai = validSelesai

	// Validasi bidang dan kuota penerimaan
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
		if terpesan >= int64(bidangTarget.Kuota) {
			utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Mohon maaf, kuota bidang '%s' saat ini sudah penuh/terpesan (%d/%d kursi). Silakan pilih bidang penempatan lain.", bidangTarget.Nama, terpesan, bidangTarget.Kuota))
			return
		}
	}

	// Dokumen: Surat Pengantar & Pas Foto wajib untuk kedua kategori.
	// CV, Transkrip/Rapor, Portofolio opsional untuk kedua kategori.
	// Proposal Magang wajib untuk mahasiswa, opsional untuk siswa.
	proposalRequired := kategoriPendaftar == "mahasiswa"

	// 1. Validasi semua file terlebih dahulu
	cvHeader, err := validateUploadedFile(c, "file_cv", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	suratPengantarHeader, err := validateUploadedFile(c, "file_surat_pengantar", true, pdfExtensions, pdfMimeTypes, pdfLabel)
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

	pasFotoHeader, err := validateUploadedFile(c, "file_pas_foto", true, imageExtensions, imageMimeTypes, imageLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	proposalHeader, err := validateUploadedFile(c, "file_proposal_magang", proposalRequired, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	// 2. Jika semua file valid, baru simpan ke folder uploads
	fileCV, err := saveUploadedFileFromHeader(c, cvHeader, "file_cv", "cv")
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	fileSuratPengantar, err := saveUploadedFileFromHeader(c, suratPengantarHeader, "file_surat_pengantar", "surat_pengantar")
	if err != nil {
		cleanupUploadedFiles(fileCV)
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	fileTranskrip, err := saveUploadedFileFromHeader(c, transkripHeader, "file_transkrip", "transkrip")
	if err != nil {
		cleanupUploadedFiles(fileCV, fileSuratPengantar)
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	filePortofolio, err := saveUploadedFileFromHeader(c, portofolioHeader, "file_portofolio", "portofolio")
	if err != nil {
		cleanupUploadedFiles(fileCV, fileSuratPengantar, fileTranskrip)
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	filePasFoto, err := saveUploadedFileFromHeader(c, pasFotoHeader, "file_pas_foto", "pas_foto")
	if err != nil {
		cleanupUploadedFiles(fileCV, fileSuratPengantar, fileTranskrip, filePortofolio)
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	fileProposalMagang, err := saveUploadedFileFromHeader(c, proposalHeader, "file_proposal_magang", "proposal")
	if err != nil {
		cleanupUploadedFiles(fileCV, fileSuratPengantar, fileTranskrip, filePortofolio, filePasFoto)
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	uidCopy := userID
	pendaftaran := models.PendaftaranMagang{
		UserID:            &uidCopy,
		PeranKelompok:     "individu",
		UrutanAnggota:     1,
		KategoriPendaftar: kategoriPendaftar,

		NamaLengkap:   namaLengkap,
		NpmNim:        npmNim,
		Email:         strings.TrimSpace(strings.ToLower(email)),
		NomorHP:       nomorHP,
		AlamatLengkap: alamatLengkap,
		TempatLahir:   tempatLahir,
		TanggalLahir:  tanggalLahir,
		JenisKelamin:  jenisKelamin,

		AsalKampus:   asalKampus,
		Fakultas:     fakultas,
		ProgramStudi: programStudi,
		Semester:     semester,

		Nisn:           nisn,
		AsalSekolah:    asalSekolah,
		Kelas:          kelas,
		JurusanSekolah: jurusanSekolah,

		PosisiBidang:   posisiBidang,
		TanggalMulai:   tanggalMulai,
		TanggalSelesai: tanggalSelesai,

		FileCV:             fileCV,
		FileSuratPengantar: fileSuratPengantar,
		FileTranskrip:      fileTranskrip,
		FilePortofolio:     filePortofolio,
		FilePasFoto:        filePasFoto,
		FileProposalMagang: fileProposalMagang,

		StatusPendaftaran: "menunggu",
	}

	var txHttpStatus int
	var txHttpErr string
	errCreateTx := config.DB.Transaction(func(tx *gorm.DB) error {
		var bidangLock models.BidangMagang
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("nama = ?", posisiBidang).
			First(&bidangLock).Error; err != nil {
			txHttpStatus = http.StatusBadRequest
			txHttpErr = "Bidang magang yang dipilih tidak ditemukan"
			return err
		}
		if !bidangLock.IsActive {
			txHttpStatus = http.StatusBadRequest
			txHttpErr = fmt.Sprintf("Pendaftaran untuk bidang '%s' saat ini sedang ditutup", bidangLock.Nama)
			return fmt.Errorf("%s", txHttpErr)
		}
		if bidangLock.Kuota > 0 {
			terpesan := utils.HitungKursiBidangTerpesan(tx, bidangLock.Nama, 0, 0)
			if terpesan >= int64(bidangLock.Kuota) {
				txHttpStatus = http.StatusConflict
				txHttpErr = fmt.Sprintf("Mohon maaf, kuota bidang '%s' baru saja penuh (%d/%d terpakai). Silakan pilih bidang penempatan lain.", bidangLock.Nama, terpesan, bidangLock.Kuota)
				return fmt.Errorf("%s", txHttpErr)
			}
		}

		if err := tx.Create(&pendaftaran).Error; err != nil {
			txHttpStatus = http.StatusInternalServerError
			txHttpErr = "Gagal menyimpan pendaftaran magang"
			return err
		}
		return nil
	})
	if errCreateTx != nil {
		cleanupUploadedFiles(fileCV, fileSuratPengantar, fileTranskrip, filePortofolio, filePasFoto, fileProposalMagang)
		if txHttpStatus == 0 {
			txHttpStatus = http.StatusInternalServerError
		}
		if txHttpErr == "" {
			txHttpErr = "Gagal menyimpan pendaftaran magang"
		}
		utils.ErrorResponse(c, txHttpStatus, txHttpErr)
		return
	}

	// Bersihkan draf kelompok bila pendaftar sebelumnya sempat memulai mode kelompok
	HapusSemuaDrafKelompokUser(config.DB, userID)

	go func() {
		err := services.SendEmail(
			pendaftaran.Email,
			"Pendaftaran Magang Berhasil Dikirim",
			emailtemplates.TemplatePendaftaranBerhasil(pendaftaran.NamaLengkap),
		)
		if err != nil {
			log.Println("Gagal mengirim email pendaftaran:", err)
		}
	}()

	// Notifikasi in-app & email untuk admin: "Pendaftaran Magang Baru"
	go services.KirimNotifikasiAdmin(
		"pendaftaran_baru",
		"Pendaftaran Magang Baru",
		fmt.Sprintf("%s (%s) mendaftar untuk bidang %s.",
			pendaftaran.NamaLengkap, pendaftaran.KategoriPendaftar, pendaftaran.PosisiBidang),
		"pendaftaran_magangs", &pendaftaran.ID,
		fmt.Sprintf("/admin/pendaftaran?id=%d", pendaftaran.ID),
		"tinggi", false,
	)

	go func(p models.PendaftaranMagang) {
		institusi := p.AsalKampus
		if institusi == "" {
			institusi = p.AsalSekolah
		}
		jurusan := p.ProgramStudi
		if jurusan == "" {
			jurusan = p.JurusanSekolah
		}
		subject := fmt.Sprintf("Pendaftaran Magang Baru: %s - %s", p.NamaLengkap, p.PosisiBidang)
		body := emailtemplates.TemplatePendaftaranMagangBaruAdmin(
			p.NamaLengkap,
			p.KategoriPendaftar,
			institusi,
			jurusan,
			p.NomorHP,
			p.PosisiBidang,
			p.TanggalMulai,
			p.TanggalSelesai,
			p.ID,
		)
		services.KirimEmailKeSemuaAdmin(subject, body)
	}(pendaftaran)

	utils.SuccessResponse(c, http.StatusCreated, "Pendaftaran magang berhasil dikirim", pendaftaran)
}

// [ROLE: PENDAFTAR]
// GetStatusPendaftaranSaya melihat status verifikasi pendaftaran magang dan riwayat catatan review dari admin bagi calon peserta yang sedang login.
// Endpoint: GET /api/pendaftaran/magang/status
func GetStatusPendaftaranSaya(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.
		Preload("SuratPenerimaan").
		Preload("Kelompok").
		Preload("Kelompok.Anggota", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("urutan_anggota asc")
		}).
		Where("user_id = ? AND status_pendaftaran != 'draft'", userID).
		Order("id desc").
		First(&pendaftaran).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran belum ditemukan")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Data pendaftaran berhasil ditemukan", pendaftaran)
}

// [ROLE: ADMIN]
// GetAllPendaftaranMagang mengambil seluruh daftar data pendaftaran magang peserta untuk ditinjau oleh admin.
// Endpoint: GET /api/manajemen/admin/pendaftaran
func GetAllPendaftaranMagang(c *gin.Context) {
	var pendaftarans []models.PendaftaranMagang

	if err := config.DB.
		Preload("User").
		Preload("Kelompok").
		Where("status_pendaftaran != 'draft'").
		Order("created_at desc, urutan_anggota asc, id asc").
		Find(&pendaftarans).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data pendaftaran")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Data pendaftaran berhasil diambil", pendaftarans)
}

// Fungsi untuk admin melihat detail pendaftaran magang peserta
type UpdateStatusPendaftaranInput struct {
	StatusPendaftaran string `json:"status_pendaftaran" binding:"required"`
	CatatanAdmin      string `json:"catatan_admin"`
	DetailVerifikasi  string `json:"detail_verifikasi"`
	PosisiBidang      string `json:"posisi_bidang"`
	TanggalMulai      string `json:"tanggal_mulai"`
	TanggalSelesai    string `json:"tanggal_selesai"`
	Silent            bool   `json:"silent"` // true = hanya simpan progres, jangan kirim email/notifikasi
}
// syncCollectiveChecklistForGroup menyinkronkan status review berkas kolektif
// (surat pengantar & proposal magang) ke seluruh anggota tim lainnya pada kelompok yang sama.
func syncCollectiveChecklistForGroup(tx *gorm.DB, kelompokID uint, sourceID uint, rawDetail string) {
	if strings.TrimSpace(rawDetail) == "" {
		return
	}
	parsedSrc := map[string]verifikasiEntry{}
	if err := json.Unmarshal([]byte(rawDetail), &parsedSrc); err != nil {
		return
	}
	sharedKeys := []string{"file_surat_pengantar", "file_proposal_magang"}
	hasShared := false
	for _, k := range sharedKeys {
		if _, ok := parsedSrc[k]; ok {
			hasShared = true
			break
		}
	}
	if !hasShared {
		return
	}

	var siblings []models.PendaftaranMagang
	if err := tx.Where("kelompok_id = ? AND id != ?", kelompokID, sourceID).Find(&siblings).Error; err != nil {
		return
	}
	for _, sib := range siblings {
		sibMap := map[string]verifikasiEntry{}
		if strings.TrimSpace(sib.DetailVerifikasi) != "" {
			_ = json.Unmarshal([]byte(sib.DetailVerifikasi), &sibMap)
		}
		for _, k := range sharedKeys {
			if entry, ok := parsedSrc[k]; ok {
				sibMap[k] = entry
			}
		}
		if b, err := json.Marshal(sibMap); err == nil {
			_ = tx.Model(&models.PendaftaranMagang{}).Where("id = ?", sib.ID).Update("detail_verifikasi", string(b)).Error
		}
	}
}

// validateBidangDanJadwalPenerimaan memvalidasi ketersediaan kuota bidang dengan row-level lock
// (FOR UPDATE) serta menentukan tanggal mulai & selesai magang final yang sah.
func validateBidangDanJadwalPenerimaan(
	tx *gorm.DB,
	statusSebelumnya string,
	bidangSaatIni string,
	mulaiSaatIni string,
	selesaiSaatIni string,
	inputBidang string,
	inputMulai string,
	inputSelesai string,
	kursiDibutuhkan int64,
	excludeKelompokID uint,
	excludePendaftaranID uint,
) (targetBidang, validMulai, validSelesai string, httpStatus int, err error) {
	targetBidang = bidangSaatIni
	if strings.TrimSpace(inputBidang) != "" {
		targetBidang = strings.TrimSpace(inputBidang)
	}

	var bidangTarget models.BidangMagang
	if errBid := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("nama = ?", targetBidang).First(&bidangTarget).Error; errBid == nil {
		if !bidangTarget.IsActive {
			return "", "", "", http.StatusBadRequest, fmt.Errorf("Bidang '%s' sedang dinonaktifkan dan tidak dapat menerima peserta baru", bidangTarget.Nama)
		}
		if bidangTarget.Kuota > 0 {
			terpesanLain := utils.HitungKursiBidangTerpesan(tx, targetBidang, excludeKelompokID, excludePendaftaranID)
			if terpesanLain+kursiDibutuhkan > int64(bidangTarget.Kuota) {
				sisa := int64(bidangTarget.Kuota) - terpesanLain
				if sisa < 0 {
					sisa = 0
				}
				if kursiDibutuhkan > 1 {
					return "", "", "", http.StatusConflict, fmt.Errorf(
						"Kuota bidang '%s' tersisa %d kursi (%d/%d terpakai/terpesan), tidak mencukupi untuk tim berisi %d peserta.",
						bidangTarget.Nama, sisa, terpesanLain, bidangTarget.Kuota, kursiDibutuhkan,
					)
				}
				return "", "", "", http.StatusBadRequest, fmt.Errorf(
					"Kuota penerimaan untuk bidang '%s' sudah penuh (%d/%d peserta/antrean). Anda dapat menambah kuota bidang di menu Kelola Bidang jika ingin menerima peserta ini.",
					bidangTarget.Nama, terpesanLain, bidangTarget.Kuota,
				)
			}
		}
	}

	validMulai = mulaiSaatIni
	validSelesai = selesaiSaatIni
	if statusSebelumnya != "diterima" || strings.TrimSpace(inputMulai) != "" || strings.TrimSpace(inputSelesai) != "" {
		targetMulai := mulaiSaatIni
		if strings.TrimSpace(inputMulai) != "" {
			targetMulai = inputMulai
		}
		targetSelesai := selesaiSaatIni
		if strings.TrimSpace(inputSelesai) != "" {
			targetSelesai = inputSelesai
		}

		minMulai := ""
		if statusSebelumnya != "diterima" || (strings.TrimSpace(inputMulai) != "" && targetMulai != mulaiSaatIni) {
			if kal, errKal := utils.MuatKalenderKerja(tx); errKal == nil {
				minMulai = kal.HariKerjaBerikutnya(utils.TanggalHariIni())
			} else {
				minMulai = utils.SekarangWIB().AddDate(0, 0, 1).Format("2006-01-02")
			}
		}

		var errPeriode error
		validMulai, validSelesai, errPeriode = utils.ValidatePeriodePenerimaan(targetMulai, targetSelesai, minMulai)
		if errPeriode != nil {
			return "", "", "", http.StatusBadRequest, errPeriode
		}
	}
	return targetBidang, validMulai, validSelesai, 0, nil
}

// aktifkanAtauBuatAkunPesertaTx mengaktifkan akun pendaftar yang sudah ada atau membuat akun User baru
// (untuk anggota tim yang belum memiliki akun) dengan kata sandi acak kuat.
func aktifkanAtauBuatAkunPesertaTx(tx *gorm.DB, m *models.PendaftaranMagang) (createdNew bool, plainPass string, err error) {
	institusi := strings.TrimSpace(m.AsalKampus)
	if m.KategoriPendaftar == "siswa" {
		institusi = strings.TrimSpace(m.AsalSekolah)
	}

	if uid := m.GetUserID(); uid > 0 {
		updatesUser := map[string]interface{}{
			"role":          "peserta",
			"status_akun":   "aktif",
			"status_magang": "aktif",
		}
		if m.NamaLengkap != "" {
			updatesUser["nama"] = m.NamaLengkap
		}
		if m.NomorHP != "" {
			updatesUser["no_hp"] = m.NomorHP
		}
		if m.FilePasFoto != "" {
			updatesUser["foto_profil"] = m.FilePasFoto
		}
		if institusi != "" {
			updatesUser["institusi"] = institusi
		}
		if err := tx.Model(&models.User{}).Where("id = ?", uid).Updates(updatesUser).Error; err != nil {
			return false, "", err
		}
		m.User.Role = "peserta"
		m.User.StatusAkun = "aktif"
		m.User.StatusMagang = "aktif"
		return false, "", nil
	}

	emailLower := strings.TrimSpace(strings.ToLower(m.Email))
	var existing models.User
	if errFind := tx.Where("LOWER(email) = ?", emailLower).First(&existing).Error; errFind == nil {
		return false, "", fmt.Errorf("Email anggota '%s' sudah terdaftar pada akun lain di sistem", m.Email)
	}

	plainPass, errPass := utils.GenerateStrongRandomPassword(12)
	if errPass != nil {
		return false, "", fmt.Errorf("Gagal membuat kata sandi acak untuk %s", m.Email)
	}
	hashed, errHash := bcrypt.GenerateFromPassword([]byte(plainPass), bcrypt.DefaultCost)
	if errHash != nil {
		return false, "", fmt.Errorf("Gagal mengenkripsi kata sandi untuk %s", m.Email)
	}

	newUser := models.User{
		Nama:         strings.TrimSpace(m.NamaLengkap),
		Email:        emailLower,
		Password:     string(hashed),
		NoHp:         strings.TrimSpace(m.NomorHP),
		Institusi:    institusi,
		FotoProfil:   m.FilePasFoto,
		Role:         "peserta",
		StatusAkun:   "aktif",
		StatusMagang: "aktif",
	}
	if errCreate := tx.Create(&newUser).Error; errCreate != nil {
		return false, "", fmt.Errorf("Gagal membuat akun untuk %s: %w", m.Email, errCreate)
	}

	newUID := newUser.ID
	m.UserID = &newUID
	m.User = newUser
	return true, plainPass, nil
}

// [ROLE: ADMIN]
// UpdateStatusPendaftaranMagang mengubah status pendaftaran peserta (menunggu, revisi, diterima, ditolak), menyimpan catatan checklist verifikasi berkas, serta otomatis membuat akun magang jika status diterima.
// Endpoint: PUT /api/manajemen/admin/pendaftaran/:id/status
func UpdateStatusPendaftaranMagang(c *gin.Context) {
	id := c.Param("id")

	var input UpdateStatusPendaftaranInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Input tidak valid: "+err.Error())
		return
	}

	if input.StatusPendaftaran != "menunggu" &&
		input.StatusPendaftaran != "revisi" &&
		input.StatusPendaftaran != "diterima" &&
		input.StatusPendaftaran != "ditolak" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Status pendaftaran harus menunggu, revisi, diterima, atau ditolak")
		return
	}

	// catatan_admin wajib diisi untuk status revisi/ditolak (kecuali auto-save progres silent)
	if !input.Silent &&
		(input.StatusPendaftaran == "revisi" || input.StatusPendaftaran == "ditolak") &&
		strings.TrimSpace(input.CatatanAdmin) == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Catatan admin wajib diisi untuk status revisi atau ditolak")
		return
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Preload("User").First(&pendaftaran, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran tidak ditemukan")
		return
	}

	// Mode auto-save checklist (silent) hanya menyimpan DetailVerifikasi tanpa mengubah status kelompok secara final
	if input.Silent {
		if input.DetailVerifikasi != "" {
			pendaftaran.DetailVerifikasi = input.DetailVerifikasi
			if err := config.DB.Model(&pendaftaran).Update("detail_verifikasi", input.DetailVerifikasi).Error; err != nil {
				utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan progres verifikasi")
				return
			}
			if pendaftaran.KelompokID != nil {
				syncCollectiveChecklistForGroup(config.DB, *pendaftaran.KelompokID, pendaftaran.ID, input.DetailVerifikasi)
			}
		}
		utils.SuccessResponse(c, http.StatusOK, "Progres verifikasi berhasil disimpan", pendaftaran)
		return
	}

	// ── JALUR KELOMPOK ────────────────────────────────────────────────────────
	if pendaftaran.KelompokID != nil {
		type memberCredential struct {
			Nama      string
			Email     string
			Peran     string
			Urutan    int
			Created   bool
			PlainPass string
		}

		var kelompok models.KelompokPendaftaran
		var anggotaList []models.PendaftaranMagang
		var ketuaRecord models.PendaftaranMagang
		var credentials []memberCredential
		var httpErrStatus int
		var httpErrMsg string

		errTx := config.DB.Transaction(func(tx *gorm.DB) error {
			if err := tx.First(&kelompok, *pendaftaran.KelompokID).Error; err != nil {
				httpErrStatus = http.StatusNotFound
				httpErrMsg = "Data kelompok pendaftaran tidak ditemukan"
				return err
			}
			if err := tx.Preload("User").Where("kelompok_id = ?", kelompok.ID).Order("urutan_anggota asc").Find(&anggotaList).Error; err != nil {
				httpErrStatus = http.StatusInternalServerError
				httpErrMsg = "Gagal memuat daftar anggota kelompok"
				return err
			}
			if len(anggotaList) == 0 {
				httpErrStatus = http.StatusBadRequest
				httpErrMsg = "Anggota kelompok tidak ditemukan"
				return fmt.Errorf("%s", httpErrMsg)
			}

			statusSebelumnya := kelompok.StatusKelompok
			kelompok.StatusKelompok = input.StatusPendaftaran
			kelompok.CatatanAdmin = input.CatatanAdmin

			if input.StatusPendaftaran == "revisi" {
				if statusSebelumnya != "revisi" || kelompok.BatasRevisiPada == nil {
					sekarang := utils.SekarangWIB()
					batas := utils.HitungBatasRevisi(sekarang, kelompok.TanggalMulai)
					kelompok.RevisiDimintaPada = &sekarang
					kelompok.BatasRevisiPada = &batas
					kelompok.PengingatRevisiTerakhir = ""
				}
			} else {
				kelompok.RevisiDimintaPada = nil
				kelompok.BatasRevisiPada = nil
				kelompok.PengingatRevisiTerakhir = ""
			}

			if input.StatusPendaftaran == "diterima" {
				targetBidang, validMulai, validSelesai, stCode, errVal := validateBidangDanJadwalPenerimaan(
					tx, statusSebelumnya,
					kelompok.PosisiBidang, kelompok.TanggalMulai, kelompok.TanggalSelesai,
					input.PosisiBidang, input.TanggalMulai, input.TanggalSelesai,
					int64(len(anggotaList)), kelompok.ID, 0,
				)
				if errVal != nil {
					httpErrStatus = stCode
					httpErrMsg = errVal.Error()
					return errVal
				}
				kelompok.PosisiBidang = targetBidang
				kelompok.TanggalMulai = validMulai
				kelompok.TanggalSelesai = validSelesai
				if statusSebelumnya != "diterima" || kelompok.DiterimaPada == nil {
					nowDet := utils.SekarangWIB()
					kelompok.DiterimaPada = &nowDet
				}
			} else {
				kelompok.DiterimaPada = nil
			}

			if err := tx.Save(&kelompok).Error; err != nil {
				httpErrStatus = http.StatusInternalServerError
				httpErrMsg = "Gagal memperbarui status kelompok"
				return err
			}

			for i := range anggotaList {
				m := &anggotaList[i]
				m.StatusPendaftaran = input.StatusPendaftaran
				m.CatatanAdmin = input.CatatanAdmin
				m.RevisiDimintaPada = kelompok.RevisiDimintaPada
				m.BatasRevisiPada = kelompok.BatasRevisiPada
				m.PengingatRevisiTerakhir = kelompok.PengingatRevisiTerakhir
				if input.DetailVerifikasi != "" && m.ID == pendaftaran.ID {
					m.DetailVerifikasi = input.DetailVerifikasi
				}

				if input.StatusPendaftaran == "diterima" {
					m.PosisiBidang = kelompok.PosisiBidang
					m.TanggalMulai = kelompok.TanggalMulai
					m.TanggalSelesai = kelompok.TanggalSelesai
					m.DiterimaPada = kelompok.DiterimaPada

					createdNew, plainPass, errAkun := aktifkanAtauBuatAkunPesertaTx(tx, m)
					if errAkun != nil {
						httpErrStatus = http.StatusBadRequest
						httpErrMsg = errAkun.Error()
						return errAkun
					}
					credentials = append(credentials, memberCredential{
						Nama:      m.NamaLengkap,
						Email:     m.Email,
						Peran:     m.PeranKelompok,
						Urutan:    m.UrutanAnggota,
						Created:   createdNew,
						PlainPass: plainPass,
					})
				} else {
					m.SuratPenerimaanID = nil
					m.DiterimaPada = nil
					if uid := m.GetUserID(); uid > 0 {
						_ = tx.Model(&models.User{}).Where("id = ? AND role = 'peserta'", uid).Update("role", "pendaftar").Error
						if m.User.Role == "peserta" {
							m.User.Role = "pendaftar"
						}
					}
				}

				if err := tx.Save(m).Error; err != nil {
					httpErrStatus = http.StatusInternalServerError
					httpErrMsg = "Gagal memperbarui status anggota tim"
					return err
				}

				if m.PeranKelompok == "ketua" || m.UrutanAnggota == 1 {
					ketuaRecord = *m
				}
				if m.ID == pendaftaran.ID {
					pendaftaran = *m
				}
			}

			if input.DetailVerifikasi != "" {
				syncCollectiveChecklistForGroup(tx, kelompok.ID, pendaftaran.ID, input.DetailVerifikasi)
			}
			return nil
		})

		if errTx != nil {
			if httpErrStatus == 0 {
				httpErrStatus = http.StatusInternalServerError
			}
			if httpErrMsg == "" {
				httpErrMsg = "Gagal memperbarui status pendaftaran kelompok"
			}
			utils.ErrorResponse(c, httpErrStatus, httpErrMsg)
			return
		}

		// Kirim email & notifikasi setelah transaksi sukses
		go func(kf models.KelompokPendaftaran, kr models.PendaftaranMagang, creds []memberCredential, ang []models.PendaftaranMagang) {
			if kf.StatusKelompok == "diterima" {
				itemsEmail := make([]emailtemplates.AnggotaTimEmailItem, 0, len(creds))
				for _, cr := range creds {
					itemsEmail = append(itemsEmail, emailtemplates.AnggotaTimEmailItem{
						Urutan: cr.Urutan,
						Peran:  cr.Peran,
						Nama:   cr.Nama,
						Email:  cr.Email,
					})
				}
				// 1. Email ringkasan tim ke Ketua (TANPA password anggota)
				subjKetua := emailtemplates.SubjectTimDiterimaKetua(kf.KodeTim)
				bodyKetua := emailtemplates.TemplateTimDiterimaKetua(
					kr.NamaLengkap, kf.KodeTim, kf.PosisiBidang, kf.TanggalMulai, kf.TanggalSelesai, itemsEmail,
				)
				if err := services.SendEmail(kr.Email, subjKetua, bodyKetua); err != nil {
					log.Println("Gagal mengirim email tim diterima ke ketua:", err)
				}

				// 2. Email kredensial acak pribadi masing-masing ke tiap anggota baru
				for _, cr := range creds {
					if !cr.Created || cr.PlainPass == "" {
						continue
					}
					subjAnggota := emailtemplates.SubjectAkunPesertaDibuat()
					bodyAnggota := emailtemplates.TemplateAkunPesertaAnggotaTim(
						cr.Nama, kr.NamaLengkap, kf.KodeTim, kf.PosisiBidang,
						kf.TanggalMulai, kf.TanggalSelesai, cr.Email, cr.PlainPass,
					)
					if err := services.SendEmail(cr.Email, subjAnggota, bodyAnggota); err != nil {
						log.Println("Gagal mengirim email kredensial ke anggota", cr.Email, ":", err)
					}
				}

				// Notifikasi in-app admin untuk penugasan mentor & surat per peserta
				for _, m := range ang {
					mCopy := m
					if mCopy.MentorID == nil {
						services.KirimNotifikasiAdmin(
							"mentor_belum_ditugaskan",
							"Mentor belum ditugaskan",
							fmt.Sprintf("%s (Tim %s) sudah diterima dan akun aktif. Tentukan mentor pembimbing.", mCopy.NamaLengkap, kf.KodeTim),
							"pendaftaran_magangs", &mCopy.ID,
							"/admin/peserta",
							"tinggi", true,
						)
					}
					if mCopy.SuratPenerimaanID == nil {
						services.KirimNotifikasiAdmin(
							"surat_belum_terbit",
							"Surat penerimaan perlu diterbitkan",
							fmt.Sprintf("%s (Tim %s) sudah diterima. Terbitkan surat penerimaan untuk dikirim ke institusi.", mCopy.NamaLengkap, kf.KodeTim),
							"pendaftaran_magangs", &mCopy.ID,
							"/admin/surat-penerimaan",
							"tinggi", true,
						)
					}
				}
			} else {
				batasRevisiText := ""
				if kf.BatasRevisiPada != nil {
					batasRevisiText = utils.FormatTanggalWaktuWIB(*kf.BatasRevisiPada)
				}
				subj := emailtemplates.SubjectStatusPendaftaran(kf.StatusKelompok)
				body := emailtemplates.TemplateStatusPendaftaranDenganBatas(
					kr.NamaLengkap, kf.StatusKelompok, kf.CatatanAdmin, batasRevisiText,
				)
				if err := services.SendEmail(kr.Email, subj, body); err != nil {
					log.Println("Gagal mengirim email status kelompok:", err)
				}
			}
		}(kelompok, ketuaRecord, credentials, anggotaList)

		utils.SuccessResponse(c, http.StatusOK, "Status pendaftaran kelompok berhasil diperbarui", pendaftaran)
		return
	}

	// ── JALUR INDIVIDU ────────────────────────────────────────────────────────
	statusSebelumnya := pendaftaran.StatusPendaftaran
	var httpErrStatus int
	var httpErrMsg string

	errIndTx := config.DB.Transaction(func(tx *gorm.DB) error {
		pendaftaran.StatusPendaftaran = input.StatusPendaftaran
		pendaftaran.CatatanAdmin = input.CatatanAdmin

		if input.StatusPendaftaran == "revisi" {
			if statusSebelumnya != "revisi" || pendaftaran.BatasRevisiPada == nil {
				sekarang := utils.SekarangWIB()
				batas := utils.HitungBatasRevisi(sekarang, pendaftaran.TanggalMulai)
				pendaftaran.RevisiDimintaPada = &sekarang
				pendaftaran.BatasRevisiPada = &batas
				pendaftaran.PengingatRevisiTerakhir = ""
			}
		} else {
			pendaftaran.RevisiDimintaPada = nil
			pendaftaran.BatasRevisiPada = nil
			pendaftaran.PengingatRevisiTerakhir = ""
		}

		if input.DetailVerifikasi != "" {
			pendaftaran.DetailVerifikasi = input.DetailVerifikasi
		}

		if input.StatusPendaftaran == "diterima" {
			targetBidang, validMulai, validSelesai, stCode, errVal := validateBidangDanJadwalPenerimaan(
				tx, statusSebelumnya,
				pendaftaran.PosisiBidang, pendaftaran.TanggalMulai, pendaftaran.TanggalSelesai,
				input.PosisiBidang, input.TanggalMulai, input.TanggalSelesai,
				1, 0, pendaftaran.ID,
			)
			if errVal != nil {
				httpErrStatus = stCode
				httpErrMsg = errVal.Error()
				return errVal
			}
			pendaftaran.PosisiBidang = targetBidang
			pendaftaran.TanggalMulai = validMulai
			pendaftaran.TanggalSelesai = validSelesai

			if statusSebelumnya != "diterima" || pendaftaran.DiterimaPada == nil {
				nowDiterima := utils.SekarangWIB()
				pendaftaran.DiterimaPada = &nowDiterima
			}

			if _, _, errAkun := aktifkanAtauBuatAkunPesertaTx(tx, &pendaftaran); errAkun != nil {
				log.Println("Gagal mengaktifkan akun peserta otomatis:", errAkun)
			}
		} else {
			pendaftaran.SuratPenerimaanID = nil
			pendaftaran.DiterimaPada = nil
			if uid := pendaftaran.GetUserID(); uid > 0 {
				_ = tx.Model(&models.User{}).Where("id = ? AND role = 'peserta'", uid).Update("role", "pendaftar").Error
				if pendaftaran.User.Role == "peserta" {
					pendaftaran.User.Role = "pendaftar"
				}
			}
		}

		if err := tx.Save(&pendaftaran).Error; err != nil {
			httpErrStatus = http.StatusInternalServerError
			httpErrMsg = "Gagal memperbarui status pendaftaran"
			return err
		}
		return nil
	})
	if errIndTx != nil {
		if httpErrStatus == 0 {
			httpErrStatus = http.StatusInternalServerError
		}
		if httpErrMsg == "" {
			httpErrMsg = "Gagal memperbarui status pendaftaran"
		}
		utils.ErrorResponse(c, httpErrStatus, httpErrMsg)
		return
	}

	namaEmail := pendaftaran.NamaLengkap
	emailTujuan := pendaftaran.Email
	statusBaru := pendaftaran.StatusPendaftaran
	catatanAdmin := pendaftaran.CatatanAdmin
	batasRevisiText := ""
	if pendaftaran.BatasRevisiPada != nil {
		batasRevisiText = utils.FormatTanggalWaktuWIB(*pendaftaran.BatasRevisiPada)
	}

	go func() {
		if statusBaru == "diterima" {
			subject := emailtemplates.SubjectAkunPesertaDibuat()
			body := emailtemplates.TemplateAkunPesertaDibuat(
				namaEmail,
				emailTujuan,
				"Gunakan kata sandi akun pendaftaran Anda",
			)
			if err := services.SendEmail(emailTujuan, subject, body); err != nil {
				log.Println("Gagal mengirim email akun peserta diterima:", err)
			}
		} else {
			subject := emailtemplates.SubjectStatusPendaftaran(statusBaru)
			body := emailtemplates.TemplateStatusPendaftaranDenganBatas(
				namaEmail,
				statusBaru,
				catatanAdmin,
				batasRevisiText,
			)
			if err := services.SendEmail(emailTujuan, subject, body); err != nil {
				log.Println("Gagal mengirim email status pendaftaran:", err)
			}
		}
	}()

	// Notifikasi in-app: peserta baru diterima tapi belum punya mentor pembimbing
	if pendaftaran.StatusPendaftaran == "diterima" && pendaftaran.MentorID == nil {
		go services.KirimNotifikasiAdmin(
			"mentor_belum_ditugaskan",
			"Mentor belum ditugaskan",
			fmt.Sprintf("%s sudah diterima dan akun magang telah aktif. Tentukan mentor pembimbing.", pendaftaran.NamaLengkap),
			"pendaftaran_magangs", &pendaftaran.ID,
			"/admin/peserta",
			"tinggi", true,
		)
	}

	// Notifikasi in-app: pendaftaran diterima tapi surat penerimaan belum diterbitkan
	if pendaftaran.StatusPendaftaran == "diterima" && pendaftaran.SuratPenerimaanID == nil {
		go services.KirimNotifikasiAdmin(
			"surat_belum_terbit",
			"Surat penerimaan perlu diterbitkan",
			fmt.Sprintf("%s sudah diterima. Terbitkan surat penerimaan untuk dikirim ke institusi.", pendaftaran.NamaLengkap),
			"pendaftaran_magangs", &pendaftaran.ID,
			"/admin/surat-penerimaan",
			"tinggi", true,
		)
	}

	utils.SuccessResponse(c, http.StatusOK, "Status pendaftaran berhasil diperbarui", pendaftaran)
}

// [ROLE: PENDAFTAR]
// RevisiDokumenPendaftaranMagang mengunggah berkas revisi dokumen persyaratan yang diminta admin dan mengembalikan status verifikasi pendaftaran ke tahap menunggu.
// Endpoint: PUT /api/pendaftaran/magang/revisi
func RevisiDokumenPendaftaranMagang(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", userID).Order("id desc").First(&pendaftaran).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran tidak ditemukan")
		return
	}
	if pendaftaran.KelompokID != nil {
		RevisiDokumenKelompok(c)
		return
	}

	if pendaftaran.StatusPendaftaran != "revisi" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Dokumen hanya dapat diperbaiki jika status pendaftaran revisi")
		return
	}
	if pendaftaran.BatasRevisiPada != nil && utils.SekarangWIB().After(*pendaftaran.BatasRevisiPada) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Batas waktu perbaikan berkas telah berakhir sehingga dokumen tidak dapat direvisi lagi")
		return
	}

	// 1. Validasi semua file revisi terlebih dahulu
	cvHeader, err := validateUploadedFile(c, "file_cv", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	suratPengantarHeader, err := validateUploadedFile(c, "file_surat_pengantar", false, pdfExtensions, pdfMimeTypes, pdfLabel)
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

	pasFotoHeader, err := validateUploadedFile(c, "file_pas_foto", false, imageExtensions, imageMimeTypes, imageLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	proposalHeader, err := validateUploadedFile(c, "file_proposal_magang", false, pdfExtensions, pdfMimeTypes, pdfLabel)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	if cvHeader == nil &&
		suratPengantarHeader == nil &&
		transkripHeader == nil &&
		portofolioHeader == nil &&
		pasFotoHeader == nil &&
		proposalHeader == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Tidak ada dokumen revisi yang diunggah")
		return
	}

	var newUploadedFiles []string
	var fileLamaDiganti []string // <— path lama yang akan dihapus setelah DB sukses

	// 2. Setelah semua file valid, baru simpan file yang dikirim
	if cvHeader != nil {
		fileCV, err := saveUploadedFileFromHeader(c, cvHeader, "file_cv", "cv")
		if err != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
			return
		}

		newUploadedFiles = append(newUploadedFiles, fileCV)
		fileLamaDiganti = append(fileLamaDiganti, pendaftaran.FileCV) // simpan yang lama
		pendaftaran.FileCV = fileCV
	}

	if suratPengantarHeader != nil {
		fileSuratPengantar, err := saveUploadedFileFromHeader(c, suratPengantarHeader, "file_surat_pengantar", "surat_pengantar")
		if err != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
			return
		}

		newUploadedFiles = append(newUploadedFiles, fileSuratPengantar)
		fileLamaDiganti = append(fileLamaDiganti, pendaftaran.FileSuratPengantar)
		pendaftaran.FileSuratPengantar = fileSuratPengantar
	}

	if transkripHeader != nil {
		fileTranskrip, err := saveUploadedFileFromHeader(c, transkripHeader, "file_transkrip", "transkrip")
		if err != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
			return
		}

		newUploadedFiles = append(newUploadedFiles, fileTranskrip)
		fileLamaDiganti = append(fileLamaDiganti, pendaftaran.FileTranskrip)
		pendaftaran.FileTranskrip = fileTranskrip
	}

	if portofolioHeader != nil {
		filePortofolio, err := saveUploadedFileFromHeader(c, portofolioHeader, "file_portofolio", "portofolio")
		if err != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
			return
		}

		newUploadedFiles = append(newUploadedFiles, filePortofolio)
		fileLamaDiganti = append(fileLamaDiganti, pendaftaran.FilePortofolio)
		pendaftaran.FilePortofolio = filePortofolio
	}

	if pasFotoHeader != nil {
		filePasFoto, err := saveUploadedFileFromHeader(c, pasFotoHeader, "file_pas_foto", "pas_foto")
		if err != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
			return
		}

		newUploadedFiles = append(newUploadedFiles, filePasFoto)
		fileLamaDiganti = append(fileLamaDiganti, pendaftaran.FilePasFoto)
		pendaftaran.FilePasFoto = filePasFoto
	}

	if proposalHeader != nil {
		fileProposalMagang, err := saveUploadedFileFromHeader(c, proposalHeader, "file_proposal_magang", "proposal")
		if err != nil {
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
			return
		}

		newUploadedFiles = append(newUploadedFiles, fileProposalMagang)
		fileLamaDiganti = append(fileLamaDiganti, pendaftaran.FileProposalMagang)
		pendaftaran.FileProposalMagang = fileProposalMagang
	}

	// Setelah peserta mengirim revisi, status kembali menunggu.
	// Hanya status verifikasi untuk berkas yang BENAR-BENAR diunggah ulang yang direset —
	// berkas lain yang sudah pernah disetujui admin sebelumnya (dan tidak disentuh peserta
	// pada revisi kali ini) tetap mempertahankan status "approved"-nya.
	existingDetail := map[string]verifikasiEntry{}
	if pendaftaran.DetailVerifikasi != "" {
			_ = json.Unmarshal([]byte(pendaftaran.DetailVerifikasi), &existingDetail)
		}

		reuploadedFields := map[string]bool{
			"file_cv":              cvHeader != nil,
			"file_surat_pengantar": suratPengantarHeader != nil,
			"file_transkrip":       transkripHeader != nil,
			"file_portofolio":      portofolioHeader != nil,
			"file_pas_foto":        pasFotoHeader != nil,
			"file_proposal_magang": proposalHeader != nil,
		}
		for field, wasReuploaded := range reuploadedFields {
			if wasReuploaded {
				delete(existingDetail, field) // hapus status lama -> otomatis jadi "belum ditinjau" lagi
			}
		}

		updatedDetailJSON, err := json.Marshal(existingDetail)
		if err != nil {
			updatedDetailJSON = []byte("{}")
		}

		pendaftaran.StatusPendaftaran = "menunggu"
		pendaftaran.CatatanAdmin = ""
		pendaftaran.DetailVerifikasi = string(updatedDetailJSON)
		pendaftaran.CatatanPeserta = c.PostForm("catatan")
		pendaftaran.RevisiDimintaPada = nil
		pendaftaran.BatasRevisiPada = nil
		pendaftaran.PengingatRevisiTerakhir = ""

		if err := config.DB.Save(&pendaftaran).Error; err != nil {
			// DB gagal → buang file BARU, file lama tetap dipertahankan
			cleanupUploadedFiles(newUploadedFiles...)
			utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan revisi dokumen")
			return
		}

		// DB sukses → baru hapus file lama yang sudah tidak direferensikan lagi
		hapusFileLama(fileLamaDiganti...)

		// Notifikasi in-app: admin perlu memverifikasi ulang dokumen
		go services.KirimNotifikasiAdmin(
			"revisi_dokumen",
			"Revisi dokumen diterima",
			fmt.Sprintf("%s mengirim ulang dokumen revisi dan menunggu verifikasi ulang.", pendaftaran.NamaLengkap),
			"pendaftaran_magangs", &pendaftaran.ID,
			fmt.Sprintf("/admin/pendaftaran?id=%d", pendaftaran.ID),
			"tinggi", true,
		)

		// Email tanda terima konfirmasi ke pemohon pendaftaran
		go func(em, nm string) {
			subject := "Revisi Berkas Pendaftaran Berhasil Dikirim"
			body := emailtemplates.TemplateRevisiDokumenBerhasil(nm)
			if err := services.SendEmail(em, subject, body); err != nil {
				log.Println("Gagal mengirim email tanda terima revisi:", err)
			}
		}(pendaftaran.Email, pendaftaran.NamaLengkap)

		// Email pemberitahuan ke seluruh admin agar segera memverifikasi
		go func(p models.PendaftaranMagang, ctt string) {
			subject := fmt.Sprintf("Berkas Revisi Masuk: %s - %s", p.NamaLengkap, p.PosisiBidang)
			body := emailtemplates.TemplateRevisiDokumenMasukAdmin(
				p.NamaLengkap,
				p.KategoriPendaftar,
				p.PosisiBidang,
				ctt,
				p.ID,
			)
			services.KirimEmailKeSemuaAdmin(subject, body)
		}(pendaftaran, pendaftaran.CatatanPeserta)

		utils.SuccessResponse(c, http.StatusOK, "Revisi dokumen berhasil dikirim dan menunggu review ulang admin", pendaftaran)
	}

// [ROLE: ADMIN]
// GetDetailPendaftaranMagang mengambil rincian lengkap data pendaftaran calon peserta magang berdasarkan ID.
// Endpoint: GET /api/manajemen/admin/pendaftaran/:id
func GetDetailPendaftaranMagang(c *gin.Context) {
	id := c.Param("id")

	var pendaftaran models.PendaftaranMagang
	if err := config.DB.
		Preload("User").
		Preload("Kelompok").
		Preload("Kelompok.Anggota", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("urutan_anggota asc")
		}).
		First(&pendaftaran, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data pendaftaran tidak ditemukan")
		return
	}

	if kal, errKal := utils.MuatKalenderKerja(config.DB); errKal == nil {
		pendaftaran.MinTanggalMulaiEfektif = kal.HariKerjaBerikutnya(utils.TanggalHariIni())
	} else {
		pendaftaran.MinTanggalMulaiEfektif = utils.SekarangWIB().AddDate(0, 0, 1).Format("2006-01-02")
	}

	utils.SuccessResponse(c, http.StatusOK, "Detail pendaftaran berhasil diambil", pendaftaran)
}
