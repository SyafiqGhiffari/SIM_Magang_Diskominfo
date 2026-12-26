// ==============================================================================
// CONTROLLER: Auth Controller (Terpadu)
// DESKRIPSI: Menangani autentikasi tunggal untuk seluruh role (admin, mentor,
//            peserta, pendaftar), sesi login, profil akun, ganti password,
//            OTP ganti email, serta pengelolaan akun internal oleh admin.
// ==============================================================================

package controllers

import (
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/services"
	emailtemplates "sim-magang-backend/services/email_templates"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

// ─────────────────────────────────────────────────────────────────────────────
// INPUT STRUCTS
// ─────────────────────────────────────────────────────────────────────────────

type RegisterInput struct {
	Nama      string `json:"nama" binding:"required"`
	Email     string `json:"email" binding:"required,email"`
	Password  string `json:"password" binding:"required,min=6"`
	NoHP      string `json:"no_hp"`
	Institusi string `json:"institusi" binding:"required"`
}

type LoginInput struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

type RegisterManajemenInput struct {
	Nama               string `json:"nama" binding:"required"`
	Email              string `json:"email" binding:"required,email"`
	Password           string `json:"password" binding:"required,min=6"`
	Role               string `json:"role" binding:"required"`
	NoHp               string `json:"no_hp"`
	Nip                string `json:"nip"`
	Jabatan            string `json:"jabatan"`
	KapasitasBimbingan int    `json:"kapasitas_bimbingan"`
	BidangID           *uint  `json:"bidang_id"`
}

type UpdateStatusUserManajemenInput struct {
	StatusAkun string `json:"status_akun" binding:"required"`
}

type UpdateUserManajemenInput struct {
	Nama               string `json:"nama" binding:"required"`
	Email              string `json:"email" binding:"required,email"`
	NoHp               string `json:"no_hp"`
	Nip                string `json:"nip"`
	Jabatan            string `json:"jabatan"`
	KapasitasBimbingan int    `json:"kapasitas_bimbingan"`
	BidangID           *uint  `json:"bidang_id"`
	Password           string `json:"password"`
	StatusAkun         string `json:"status_akun"`
}

type GantiPasswordInput struct {
	OldPassword     string `json:"oldPassword" binding:"required"`
	NewPassword     string `json:"newPassword" binding:"required,min=8"`
	ConfirmPassword string `json:"confirmPassword" binding:"required"`
}

type RequestGantiEmailInput struct {
	EmailBaru string `json:"email_baru" binding:"required,email"`
}

type VerifikasiOTPEmailInput struct {
	Otp string `json:"otp" binding:"required"`
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER INTERNAL
// ─────────────────────────────────────────────────────────────────────────────

func isPasswordValid(password string) bool {
	hasLetter := regexp.MustCompile(`[a-zA-Z]`).MatchString(password)
	hasNumber := regexp.MustCompile(`[0-9]`).MatchString(password)
	return hasLetter && hasNumber
}

func generateOTP() string {
	rand.Seed(time.Now().UnixNano())
	return fmt.Sprintf("%06d", rand.Intn(1000000))
}

func parseUserAgent(ua string) (browser string, device string, isMobile bool) {
	lowerUA := strings.ToLower(ua)

	if strings.Contains(lowerUA, "edg") {
		browser = "Microsoft Edge"
	} else if strings.Contains(lowerUA, "firefox") {
		browser = "Mozilla Firefox"
	} else if strings.Contains(lowerUA, "opera") || strings.Contains(lowerUA, "opr") {
		browser = "Opera Browser"
	} else if strings.Contains(lowerUA, "chrome") {
		browser = "Google Chrome"
	} else if strings.Contains(lowerUA, "safari") {
		browser = "Apple Safari"
	} else {
		browser = "Web Browser"
	}

	if strings.Contains(lowerUA, "android") {
		device = "Smartphone Android"
		isMobile = true
	} else if strings.Contains(lowerUA, "iphone") || strings.Contains(lowerUA, "ipad") || strings.Contains(lowerUA, "ipod") {
		device = "Perangkat iOS (Apple)"
		isMobile = true
	} else if strings.Contains(lowerUA, "windows") {
		device = "Laptop / Komputer Windows"
		isMobile = false
	} else if strings.Contains(lowerUA, "macintosh") || strings.Contains(lowerUA, "mac os") {
		device = "MacBook / iMac (macOS)"
		isMobile = false
	} else if strings.Contains(lowerUA, "linux") {
		device = "Perangkat Linux OS"
		isMobile = false
	} else {
		device = "Perangkat Komputer"
		isMobile = false
	}

	return browser, device, isMobile
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTENTIKASI TERPADU (PUBLIK & SEMUA ROLE)
// ─────────────────────────────────────────────────────────────────────────────

// Register mendaftarkan akun baru calon peserta magang (role: pendaftar).
// Endpoint: POST /api/auth/register
func Register(c *gin.Context) {
	var input RegisterInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nama, email, institusi, dan password wajib diisi dengan benar")
		return
	}
	if !isPasswordValid(input.Password) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Password harus mengandung minimal satu huruf dan satu angka")
		return
	}

	email := strings.TrimSpace(strings.ToLower(input.Email))
	var existingUser models.User
	if err := config.DB.Where("LOWER(email) = ?", email).First(&existingUser).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email sudah terdaftar")
		return
	}
	var queuedMember int64
	config.DB.Model(&models.PendaftaranMagang{}).
		Where("LOWER(email) = ? AND status_pendaftaran IN ('menunggu', 'revisi', 'diterima')", email).
		Count(&queuedMember)
	if queuedMember > 0 {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email ini sedang terdaftar dalam pengajuan magang aktif/berkelompok")
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengenkripsi password")
		return
	}

	user := models.User{
		Nama:         strings.TrimSpace(input.Nama),
		Email:        email,
		Password:     string(hashedPassword),
		NoHp:         strings.TrimSpace(input.NoHP),
		Institusi:    strings.TrimSpace(input.Institusi),
		Role:         "pendaftar",
		StatusAkun:   "aktif",
		StatusMagang: "aktif",
	}
	if err := config.DB.Create(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal membuat akun pendaftaran")
		return
	}

	utils.SuccessResponse(c, http.StatusCreated, "Registrasi akun berhasil", gin.H{
		"id":          user.ID,
		"nama":        user.Nama,
		"email":       user.Email,
		"role":        user.Role,
		"institusi":   user.Institusi,
		"status_akun": user.StatusAkun,
	})
}

// Login memverifikasi email & password pada tabel tunggal `users` untuk semua role
// (admin, mentor, peserta, pendaftar), menerbitkan JWT, dan mencatat riwayat login.
// Endpoint: POST /api/auth/login
func Login(c *gin.Context) {
	var input LoginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email dan password wajib diisi dengan benar")
		return
	}

	email := strings.TrimSpace(strings.ToLower(input.Email))
	var user models.User
	if err := config.DB.Where("LOWER(email) = ?", email).First(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusUnauthorized, "Email atau password salah")
		return
	}

	if user.StatusAkun != "aktif" {
		utils.ErrorResponse(c, http.StatusForbidden, "Akun Anda sedang dinonaktifkan. Hubungi administrator jika membutuhkan bantuan.")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(input.Password)); err != nil {
		utils.ErrorResponse(c, http.StatusUnauthorized, "Email atau password salah")
		return
	}

	newSessionID := uuid.NewString()
	now := time.Now()
	clientIP := c.ClientIP()

	token, err := services.GenerateToken(user.ID, user.Email, user.Role, newSessionID)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal membuat token")
		return
	}

	updates := map[string]interface{}{
		"current_session_id": newSessionID,
		"last_activity_at":   &now,
		"last_login_at":      &now,
		"last_login_ip":      clientIP,
		"is_online":          true,
	}
	if user.Role == "pendaftar" {
		updates["session_issued_at"] = &now
		updates["last_active_at"] = &now
	}

	if err := config.DB.Model(&user).Updates(updates).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memproses sesi login")
		return
	}

	rawUserAgent := c.GetHeader("User-Agent")
	browserName, deviceName, isMobileDevice := parseUserAgent(rawUserAgent)

	loginHistory := models.UserLoginHistory{
		UserID:    user.ID,
		UserType:  user.Role,
		SessionID: newSessionID,
		IPAddress: clientIP,
		UserAgent: rawUserAgent,
		Device:    deviceName,
		Browser:   browserName,
		IsMobile:  isMobileDevice,
		CreatedAt: now,
	}
	config.DB.Create(&loginHistory)

	utils.SuccessResponse(c, http.StatusOK, "Login berhasil", gin.H{
		"token": token,
		"user": gin.H{
			"id":            user.ID,
			"nama":          user.Nama,
			"email":         user.Email,
			"role":          user.Role,
			"no_hp":         user.NoHp,
			"institusi":     user.Institusi,
			"foto_profil":   user.FotoProfil,
			"status_akun":   user.StatusAkun,
			"status_magang": user.StatusMagang,
		},
	})
}

// Logout mengakhiri sesi aktif pengguna dan menandai status offline.
// Endpoint: POST /api/auth/logout
func Logout(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "User tidak ditemukan")
		return
	}

	config.DB.Model(&user).Updates(map[string]interface{}{
		"is_online":          false,
		"current_session_id": "",
		"session_issued_at":  nil,
	})

	utils.SuccessResponse(c, http.StatusOK, "Logout berhasil", nil)
}

// Ping memperbarui waktu aktivitas sesi (keep-alive) dan status online.
// Endpoint: POST /api/auth/ping
func Ping(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak terautentikasi")
		return
	}
	now := time.Now()
	role, _ := c.Get("role")

	updates := map[string]interface{}{
		"last_activity_at": &now,
		"is_online":        true,
	}
	if role == "pendaftar" {
		updates["last_active_at"] = &now
	}

	config.DB.Model(&models.User{}).Where("id = ?", userID).Updates(updates)

	utils.SuccessResponse(c, http.StatusOK, "Sesi berhasil diperpanjang", gin.H{
		"last_activity_at": now,
	})
}

// GetRiwayatLogin mengambil daftar riwayat aktivitas login akun saat ini.
// Endpoint: GET /api/auth/riwayat-login
func GetRiwayatLogin(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var histories []models.UserLoginHistory
	if err := config.DB.Where("user_id = ?", userID).
		Order("created_at desc").
		Limit(50).
		Find(&histories).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memuat riwayat login")
		return
	}

	if len(histories) == 0 {
		var user models.User
		if err := config.DB.First(&user, userID).Error; err == nil {
			loginTime := user.CreatedAt
			if user.LastLoginAt != nil {
				loginTime = *user.LastLoginAt
			}
			rawUA := c.GetHeader("User-Agent")
			b, d, m := parseUserAgent(rawUA)
			dummyHist := models.UserLoginHistory{
				UserID:    user.ID,
				UserType:  user.Role,
				SessionID: user.CurrentSessionID,
				IPAddress: user.LastLoginIP,
				UserAgent: rawUA,
				Device:    d,
				Browser:   b,
				IsMobile:  m,
				CreatedAt: loginTime,
			}
			config.DB.Create(&dummyHist)
			histories = append(histories, dummyHist)
		}
	}

	utils.SuccessResponse(c, http.StatusOK, "Riwayat login berhasil diambil", histories)
}

// ─────────────────────────────────────────────────────────────────────────────
// PROFIL & KEAMANAN AKUN SENDIRI (SEMUA ROLE)
// ─────────────────────────────────────────────────────────────────────────────

// GetProfilSaya mengambil profil lengkap user yang sedang login sesuai rolenya.
// Endpoint: GET /api/auth/me
func GetProfilSaya(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "User tidak ditemukan")
		return
	}

	res := gin.H{
		"id":                  user.ID,
		"nama":                user.Nama,
		"email":               user.Email,
		"role":                user.Role,
		"no_hp":               user.NoHp,
		"institusi":           user.Institusi,
		"nip":                 user.Nip,
		"jabatan":             user.Jabatan,
		"foto_profil":         user.FotoProfil,
		"status_akun":         user.StatusAkun,
		"status_magang":       user.StatusMagang,
		"is_online":           user.IsOnline,
		"password_changed_at": user.PasswordChangedAt,
		"created_at":          user.CreatedAt,
		"updated_at":          user.UpdatedAt,
	}

	if user.Role == "peserta" || user.Role == "pendaftar" {
		var pendaftaran models.PendaftaranMagang
		if err := config.DB.
			Preload("Mentor").
			Preload("SuratPenerimaan").
			Where("user_id = ? AND status_pendaftaran != 'draft'", user.ID).
			Order("id desc").
			First(&pendaftaran).Error; err == nil {
			res["pendaftaran"] = pendaftaran
			res["tempat_lahir"] = pendaftaran.TempatLahir
			res["tanggal_lahir"] = pendaftaran.TanggalLahir
			res["jenis_kelamin"] = pendaftaran.JenisKelamin
			res["alamat_lengkap"] = pendaftaran.AlamatLengkap
		}
	} else if user.Role == "mentor" && user.BidangID != nil {
		var bidang models.BidangMagang
		if err := config.DB.First(&bidang, *user.BidangID).Error; err == nil {
			res["bidang"] = bidang
		}
	}

	utils.SuccessResponse(c, http.StatusOK, "Profil berhasil diambil", res)
}

// UpdateProfilSaya memperbarui biodata user yang sedang login beserta sinkronisasi ke pendaftaran terkait.
// Endpoint: PUT /api/auth/me
func UpdateProfilSaya(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "User tidak ditemukan")
		return
	}

	var input struct {
		Nama           string `json:"nama"`
		Email          string `json:"email"`
		NoHp           string `json:"no_hp"`
		Institusi      string `json:"institusi"`
		Nip            string `json:"nip"`
		Jabatan        string `json:"jabatan"`
		TempatLahir    string `json:"tempat_lahir"`
		TanggalLahir   string `json:"tanggal_lahir"`
		JenisKelamin   string `json:"jenis_kelamin"`
		AlamatLengkap  string `json:"alamat_lengkap"`
		NpmNim         string `json:"npm_nim"`
		Nisn           string `json:"nisn"`
		AsalKampus     string `json:"asal_kampus"`
		AsalSekolah    string `json:"asal_sekolah"`
		Fakultas       string `json:"fakultas"`
		Kelas          string `json:"kelas"`
		ProgramStudi   string `json:"program_studi"`
		JurusanSekolah string `json:"jurusan_sekolah"`
		Semester       string `json:"semester"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Data tidak valid")
		return
	}

	input.Nama = strings.TrimSpace(input.Nama)
	input.Email = strings.TrimSpace(strings.ToLower(input.Email))
	input.NoHp = strings.TrimSpace(input.NoHp)
	input.Institusi = strings.TrimSpace(input.Institusi)
	input.Nip = strings.TrimSpace(input.Nip)
	input.Jabatan = strings.TrimSpace(input.Jabatan)
	input.TempatLahir = strings.TrimSpace(input.TempatLahir)
	input.TanggalLahir = strings.TrimSpace(input.TanggalLahir)
	if len(input.TanggalLahir) > 10 && strings.Contains(input.TanggalLahir, "T") {
		input.TanggalLahir = strings.Split(input.TanggalLahir, "T")[0]
	}
	input.JenisKelamin = strings.TrimSpace(input.JenisKelamin)
	input.AlamatLengkap = strings.TrimSpace(input.AlamatLengkap)
	input.NpmNim = strings.TrimSpace(input.NpmNim)
	input.Nisn = strings.TrimSpace(input.Nisn)
	input.AsalKampus = strings.TrimSpace(input.AsalKampus)
	input.AsalSekolah = strings.TrimSpace(input.AsalSekolah)
	input.Fakultas = strings.TrimSpace(input.Fakultas)
	input.Kelas = strings.TrimSpace(input.Kelas)
	input.ProgramStudi = strings.TrimSpace(input.ProgramStudi)
	input.JurusanSekolah = strings.TrimSpace(input.JurusanSekolah)
	input.Semester = strings.TrimSpace(input.Semester)

	if input.Nama == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nama lengkap wajib diisi")
		return
	}

	if input.Email != "" && !strings.EqualFold(strings.TrimSpace(input.Email), strings.TrimSpace(user.Email)) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Perubahan alamat email akun wajib melalui proses verifikasi kode OTP pada menu Keamanan Akun")
		return
	}

	if input.TanggalLahir != "" {
		validTglLahir, errLahir := utils.ValidateTanggalLahir(input.TanggalLahir)
		if errLahir != nil {
			utils.ErrorResponse(c, http.StatusBadRequest, errLahir.Error())
			return
		}
		input.TanggalLahir = validTglLahir
	}

	user.Nama = input.Nama
	user.NoHp = input.NoHp
	if user.Role == "pendaftar" || input.Institusi != "" {
		user.Institusi = input.Institusi
	}
	if user.Role == "admin" || user.Role == "mentor" {
		user.Nip = input.Nip
		user.Jabatan = input.Jabatan
	}

	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui profil")
		return
	}

	if user.Role == "peserta" || user.Role == "pendaftar" {
		var pendaftaran models.PendaftaranMagang
		if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", user.ID).Order("id desc").First(&pendaftaran).Error; err == nil {
			updates := map[string]interface{}{
				"nama_lengkap": input.Nama,
				"nomor_hp":     input.NoHp,
			}
			if input.Institusi != "" {
				if pendaftaran.KategoriPendaftar == "mahasiswa" {
					updates["asal_kampus"] = input.Institusi
				} else {
					updates["asal_sekolah"] = input.Institusi
				}
			}
			if input.TempatLahir != "" {
				updates["tempat_lahir"] = input.TempatLahir
			}
			if input.TanggalLahir != "" {
				updates["tanggal_lahir"] = input.TanggalLahir
			}
			if input.JenisKelamin != "" {
				updates["jenis_kelamin"] = input.JenisKelamin
			}
			if input.AlamatLengkap != "" {
				updates["alamat_lengkap"] = input.AlamatLengkap
			}
			if input.NpmNim != "" {
				updates["npm_nim"] = input.NpmNim
			}
			if input.Nisn != "" {
				updates["nisn"] = input.Nisn
			}
			if input.AsalKampus != "" {
				updates["asal_kampus"] = input.AsalKampus
			}
			if input.AsalSekolah != "" {
				updates["asal_sekolah"] = input.AsalSekolah
			}
			if input.Fakultas != "" {
				updates["fakultas"] = input.Fakultas
			}
			if input.Kelas != "" {
				updates["kelas"] = input.Kelas
			}
			if input.ProgramStudi != "" {
				updates["program_studi"] = input.ProgramStudi
			}
			if input.JurusanSekolah != "" {
				updates["jurusan_sekolah"] = input.JurusanSekolah
			}
			if input.Semester != "" {
				updates["semester"] = input.Semester
			}
			_ = config.DB.Model(&pendaftaran).Updates(updates)
		}
	}

	utils.SuccessResponse(c, http.StatusOK, "Informasi akun berhasil diperbarui", gin.H{
		"id":             user.ID,
		"nama":           user.Nama,
		"email":          user.Email,
		"role":           user.Role,
		"no_hp":          user.NoHp,
		"institusi":      user.Institusi,
		"jabatan":        user.Jabatan,
		"foto_profil":    user.FotoProfil,
		"status_akun":    user.StatusAkun,
		"status_magang":  user.StatusMagang,
		"is_online":      user.IsOnline,
		"created_at":     user.CreatedAt,
		"tempat_lahir":   input.TempatLahir,
		"tanggal_lahir":  input.TanggalLahir,
		"jenis_kelamin":  input.JenisKelamin,
		"alamat_lengkap": input.AlamatLengkap,
	})
}

// UploadFotoProfilSaya mengunggah atau mengganti foto profil akun sendiri.
// Endpoint: POST /api/auth/upload-foto
func UploadFotoProfilSaya(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "User tidak ditemukan")
		return
	}

	file, err := c.FormFile("foto_profil")
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "File foto_profil wajib diunggah")
		return
	}

	allowedExt := map[string]bool{".jpg": true, ".jpeg": true, ".png": true}
	ext := strings.ToLower(filepath.Ext(file.Filename))
	if !allowedExt[ext] {
		utils.ErrorResponse(c, http.StatusBadRequest, "Format foto harus JPEG, JPG, atau PNG")
		return
	}

	const maxFotoSize = 2 << 20 // 2 MB
	if file.Size > maxFotoSize {
		utils.ErrorResponse(c, http.StatusBadRequest, "Ukuran foto maksimal 2 MB")
		return
	}

	subFolder := "foto-manajemen"
	if user.Role == "pendaftar" {
		subFolder = "foto_profil"
	}
	uploadDir := filepath.Join("uploads", subFolder)
	if err := os.MkdirAll(uploadDir, os.ModePerm); err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyiapkan folder upload")
		return
	}

	fileName := fmt.Sprintf("foto-user-%d-%d%s", user.ID, time.Now().UnixNano(), ext)
	savePath := filepath.Join(uploadDir, fileName)
	if err := c.SaveUploadedFile(file, savePath); err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan file foto")
		return
	}

	if user.FotoProfil != "" {
		_ = os.Remove(user.FotoProfil)
	}

	cleanPath := strings.ReplaceAll(savePath, "\\", "/")
	user.FotoProfil = cleanPath
	if err := config.DB.Save(&user).Error; err != nil {
		_ = os.Remove(savePath)
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui foto profil")
		return
	}

	if user.Role == "peserta" {
		config.DB.Model(&models.PendaftaranMagang{}).
			Where("user_id = ?", user.ID).
			Update("file_pas_foto", cleanPath)
	}

	utils.SuccessResponse(c, http.StatusOK, "Foto profil berhasil diperbarui", gin.H{
		"foto_profil": cleanPath,
		"foto_url":    "/" + cleanPath,
	})
}

// HapusFotoProfilSaya menghapus foto profil akun sendiri.
// Endpoint: DELETE /api/auth/hapus-foto
func HapusFotoProfilSaya(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "User tidak ditemukan")
		return
	}

	if user.FotoProfil == "" {
		utils.SuccessResponse(c, http.StatusOK, "Tidak ada foto profil untuk dihapus", gin.H{"foto_profil": ""})
		return
	}

	_ = os.Remove(user.FotoProfil)

	user.FotoProfil = ""
	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menghapus foto profil")
		return
	}

	if user.Role == "peserta" {
		config.DB.Model(&models.PendaftaranMagang{}).
			Where("user_id = ?", user.ID).
			Update("file_pas_foto", "")
	}

	utils.SuccessResponse(c, http.StatusOK, "Foto profil berhasil dihapus", gin.H{"foto_profil": ""})
}

// GantiPassword memperbarui kata sandi akun sendiri (semua role).
// Endpoint: PUT /api/auth/ganti-password
func GantiPassword(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var input GantiPasswordInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Kata sandi lama, baru, dan konfirmasi wajib diisi minimal 8 karakter")
		return
	}
	if err := utils.ValidatePasswordStrength(input.NewPassword); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	if input.NewPassword != input.ConfirmPassword {
		utils.ErrorResponse(c, http.StatusBadRequest, "Konfirmasi kata sandi tidak cocok")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "User tidak ditemukan")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(input.OldPassword)); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Password lama tidak sesuai")
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(input.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengenkripsi password baru")
		return
	}

	now := time.Now()
	user.Password = string(hashed)
	user.PasswordChangedAt = &now
	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui password")
		return
	}

	clientIP := c.ClientIP()
	go func(u models.User, ip string) {
		waktu := time.Now().Format("02 Jan 2006, 15:04")
		if u.Role == "admin" || u.Role == "mentor" || u.Role == "peserta" {
			urlAkun := "/" + u.Role + "/akun"
			services.KirimNotifikasi(services.NotifikasiInput{
				TargetRole:   u.Role,
				TargetUserID: &u.ID,
				Tipe:         "keamanan_password",
				Prioritas:    "tinggi",
				Judul:        "Kata Sandi Akun Diperbarui",
				Pesan:        fmt.Sprintf("Kata sandi akun Anda telah berhasil diperbarui pada %s WIB (IP: %s).", waktu, ip),
				UrlTujuan:    urlAkun,
			})
		}

		if u.Email != "" {
			body := emailtemplates.NotifikasiPasswordDiubahTemplate(u.Nama, ip, waktu)
			_ = services.SendEmail(u.Email, "Pemberitahuan Keamanan: Kata Sandi Akun Diperbarui", body)
		}
	}(user, clientIP)

	utils.SuccessResponse(c, http.StatusOK, "Password berhasil diperbarui", gin.H{
		"password_changed_at": now,
	})
}

// RequestGantiEmail mengirimkan kode OTP verifikasi ke alamat email baru.
// Endpoint: POST /api/auth/request-ganti-email
func RequestGantiEmail(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var input RequestGantiEmailInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Alamat email tidak valid")
		return
	}

	input.EmailBaru = strings.TrimSpace(strings.ToLower(input.EmailBaru))

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data user tidak ditemukan")
		return
	}

	currentEmail := user.Email
	if user.Role == "peserta" {
		var pendaftaran models.PendaftaranMagang
		if err := config.DB.Where("user_id = ?", user.ID).Order("id desc").First(&pendaftaran).Error; err == nil && pendaftaran.Email != "" {
			currentEmail = pendaftaran.Email
		}
	}

	if strings.EqualFold(currentEmail, input.EmailBaru) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email baru tidak boleh sama dengan email saat ini")
		return
	}

	var emailExists int64
	config.DB.Model(&models.User{}).Where("LOWER(email) = ? AND id != ?", input.EmailBaru, user.ID).Count(&emailExists)
	if emailExists > 0 {
		utils.ErrorResponse(c, http.StatusBadRequest, "Alamat email baru sudah terdaftar pada akun lain")
		return
	}
	var emailQueued int64
	config.DB.Model(&models.PendaftaranMagang{}).
		Where("LOWER(email) = ? AND (user_id IS NULL OR user_id != ?) AND status_pendaftaran IN ('menunggu', 'revisi', 'diterima')", input.EmailBaru, user.ID).
		Count(&emailQueued)
	if emailQueued > 0 {
		utils.ErrorResponse(c, http.StatusBadRequest, "Alamat email baru sedang digunakan dalam pengajuan magang aktif")
		return
	}

	if user.OtpRequestedAt != nil {
		elapsed := time.Since(*user.OtpRequestedAt)
		if elapsed < 60*time.Second {
			sisaDetik := 60 - int(elapsed.Seconds())
			utils.ErrorResponse(c, http.StatusTooManyRequests, fmt.Sprintf("Mohon tunggu %d detik sebelum meminta OTP baru", sisaDetik))
			return
		}
	}

	otp := generateOTP()
	expiredAt := time.Now().Add(10 * time.Minute)
	now := time.Now()

	user.EmailBaru = input.EmailBaru
	user.OtpEmail = otp
	user.OtpEmailExpiredAt = &expiredAt
	user.OtpRequestedAt = &now
	user.OtpAttemptCount = 0

	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memproses permintaan")
		return
	}

	namaUser := user.Nama
	if user.Role == "peserta" || user.Role == "pendaftar" {
		var pendaftaran models.PendaftaranMagang
		if err := config.DB.Where("user_id = ?", user.ID).Order("id desc").First(&pendaftaran).Error; err == nil && pendaftaran.NamaLengkap != "" {
			namaUser = pendaftaran.NamaLengkap
		}
	}

	subject := "Kode OTP Perubahan Email - SIM Magang Diskominfo"
	body := emailtemplates.OtpGantiEmailTemplate(namaUser, otp)

	if err := services.SendEmail(input.EmailBaru, subject, body); err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengirim email OTP")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Kode OTP telah dikirim ke email baru Anda", nil)
}

// VerifikasiGantiEmail memvalidasi OTP dan menerapkan alamat email baru.
// Endpoint: POST /api/auth/verifikasi-ganti-email
func VerifikasiGantiEmail(c *gin.Context) {
	userID, ok := getUserIDFromContext(c)
	if !ok {
		utils.ErrorResponse(c, http.StatusUnauthorized, "User tidak ditemukan")
		return
	}

	var input VerifikasiOTPEmailInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Kode OTP wajib diisi")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data user tidak ditemukan")
		return
	}

	if user.EmailBaru == "" || user.OtpEmail == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Tidak ada permintaan perubahan email yang aktif")
		return
	}
	if user.OtpEmailExpiredAt == nil || time.Now().After(*user.OtpEmailExpiredAt) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Kode OTP sudah kedaluwarsa, silakan minta ulang")
		return
	}

	if user.OtpAttemptCount >= 5 {
		user.EmailBaru = ""
		user.OtpEmail = ""
		user.OtpEmailExpiredAt = nil
		user.OtpAttemptCount = 0
		_ = config.DB.Save(&user)
		utils.ErrorResponse(c, http.StatusTooManyRequests, "Terlalu banyak percobaan gagal, silakan minta kode OTP baru")
		return
	}

	if user.OtpEmail != strings.TrimSpace(input.Otp) {
		user.OtpAttemptCount++
		_ = config.DB.Save(&user)
		sisaPercobaan := 5 - user.OtpAttemptCount
		utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Kode OTP tidak sesuai. Sisa percobaan: %d", sisaPercobaan))
		return
	}

	newEmail := user.EmailBaru
	oldEmail := user.Email
	namaUser := user.Nama

	user.EmailBaru = ""
	user.OtpEmail = ""
	user.OtpEmailExpiredAt = nil
	user.OtpAttemptCount = 0
	user.Email = newEmail

	if user.Role == "peserta" || user.Role == "pendaftar" {
		var pendaftaran models.PendaftaranMagang
		if err := config.DB.Where("user_id = ? AND status_pendaftaran != 'draft'", user.ID).Order("id desc").First(&pendaftaran).Error; err == nil {
			if pendaftaran.NamaLengkap != "" {
				namaUser = pendaftaran.NamaLengkap
			}
			if pendaftaran.Email != "" {
				oldEmail = pendaftaran.Email
			}
			pendaftaran.Email = newEmail
			_ = config.DB.Save(&pendaftaran)
		}
	}

	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui email")
		return
	}

	alamatIP := c.ClientIP()
	waktuSekarang := time.Now().Format("02 Jan 2006, 15:04")
	go func(emailLama, emailBaruUser, nama, ip, waktu string) {
		subject := "Email Akun Anda Telah Diubah - SIM Magang Diskominfo"
		body := emailtemplates.NotifikasiEmailDiubahTemplate(nama, emailBaruUser, ip, waktu)
		if err := services.SendEmail(emailLama, subject, body); err != nil {
			log.Println("Gagal mengirim notifikasi email lama:", err)
		}
	}(oldEmail, newEmail, namaUser, alamatIP, waktuSekarang)

	if user.Role == "admin" || user.Role == "mentor" || user.Role == "peserta" {
		go func(uID uint, role, emailTujuan string) {
			urlAkun := "/" + role + "/akun"
			services.KirimNotifikasi(services.NotifikasiInput{
				TargetRole:   role,
				TargetUserID: &uID,
				Tipe:         "keamanan_password",
				Prioritas:    "tinggi",
				Judul:        "Alamat Email Akun Diperbarui",
				Pesan:        fmt.Sprintf("Alamat email akun Anda telah berhasil diperbarui menjadi %s.", emailTujuan),
				UrlTujuan:    urlAkun,
			})
		}(user.ID, user.Role, newEmail)
	}

	utils.SuccessResponse(c, http.StatusOK, "Email berhasil diperbarui", gin.H{
		"email": newEmail,
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN: KELOLA AKUN INTERNAL MANAJEMEN (ADMIN, MENTOR, PESERTA)
// ─────────────────────────────────────────────────────────────────────────────

// RegisterManajemen membuat akun internal baru (admin, mentor, atau peserta).
// Endpoint: POST /api/manajemen/admin/akun
func RegisterManajemen(c *gin.Context) {
	var input RegisterManajemenInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Input tidak valid: "+err.Error())
		return
	}

	if input.Role != "admin" && input.Role != "mentor" && input.Role != "peserta" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Role tidak valid")
		return
	}

	email := strings.TrimSpace(strings.ToLower(input.Email))
	var existingUser models.User
	if err := config.DB.Where("LOWER(email) = ?", email).First(&existingUser).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email sudah terdaftar")
		return
	}
	var queuedMember int64
	config.DB.Model(&models.PendaftaranMagang{}).
		Where("LOWER(email) = ? AND status_pendaftaran IN ('menunggu', 'revisi', 'diterima')", email).
		Count(&queuedMember)
	if queuedMember > 0 {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email ini sedang terdaftar dalam pengajuan magang aktif/berkelompok")
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengenkripsi password")
		return
	}

	user := models.User{
		Nama:               input.Nama,
		Email:              email,
		Password:           string(hashedPassword),
		Role:               input.Role,
		NoHp:               input.NoHp,
		Nip:                input.Nip,
		Jabatan:            input.Jabatan,
		KapasitasBimbingan: input.KapasitasBimbingan,
		StatusAkun:         "aktif",
		StatusMagang:       "aktif",
	}

	if input.Role == "mentor" {
		user.BidangID = input.BidangID
	}

	if err := config.DB.Create(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal membuat akun manajemen")
		return
	}

	utils.SuccessResponse(c, http.StatusCreated, "Register akun manajemen berhasil", gin.H{
		"id":          user.ID,
		"nama":        user.Nama,
		"email":       user.Email,
		"role":        user.Role,
		"status_akun": user.StatusAkun,
	})
}

// GetAllUserManajemen mengambil seluruh daftar akun internal (admin, mentor, peserta).
// Endpoint: GET /api/manajemen/admin/akun
func GetAllUserManajemen(c *gin.Context) {
	var users []models.User
	if err := config.DB.Where("role IN ?", []string{"admin", "mentor", "peserta"}).
		Order("created_at desc").
		Find(&users).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data akun manajemen")
		return
	}

	var bidangList []models.BidangMagang
	config.DB.Find(&bidangList)
	bidangByID := map[uint]models.BidangMagang{}
	for _, b := range bidangList {
		bidangByID[b.ID] = b
	}

	type UserResp struct {
		ID                 uint   `json:"id"`
		Nama               string `json:"nama"`
		Email              string `json:"email"`
		Role               string `json:"role"`
		StatusAkun         string `json:"status_akun"`
		IsOnline           bool   `json:"is_online"`
		NoHp               string `json:"no_hp"`
		Nip                string `json:"nip"`
		Jabatan            string `json:"jabatan"`
		KapasitasBimbingan int    `json:"kapasitas_bimbingan"`
		FotoProfil         string `json:"foto_profil"`
		BidangID           *uint  `json:"bidang_id"`
		BidangNama         string `json:"bidang_nama"`
		JumlahBimbingan    int64  `json:"jumlah_bimbingan"`
	}

	var result []UserResp
	for _, u := range users {
		resp := UserResp{
			ID: u.ID, Nama: u.Nama, Email: u.Email,
			Role: u.Role, StatusAkun: u.StatusAkun, IsOnline: u.IsOnline,
			NoHp: u.NoHp, Nip: u.Nip, Jabatan: u.Jabatan, KapasitasBimbingan: u.KapasitasBimbingan,
			FotoProfil: u.FotoProfil,
		}
		if u.BidangID != nil {
			if b, ok := bidangByID[*u.BidangID]; ok {
				resp.BidangID = &b.ID
				resp.BidangNama = b.Nama
			}
		}
		if u.Role == "mentor" {
			var jumlahBimbingan int64
			hariIni := utils.TanggalHariIni()
			config.DB.Table("pendaftaran_magangs p").
				Joins("LEFT JOIN users pu ON pu.id = p.user_id").
				Where("p.mentor_id = ? AND p.status_pendaftaran = 'diterima'", u.ID).
				Where("(p.tanggal_selesai IS NULL OR DATE(p.tanggal_selesai) >= ?) AND (pu.id IS NULL OR (pu.status_akun = 'aktif' AND pu.status_magang != 'selesai'))", hariIni).
				Count(&jumlahBimbingan)
			resp.JumlahBimbingan = jumlahBimbingan
		}
		result = append(result, resp)
	}
	if result == nil {
		result = []UserResp{}
	}

	utils.SuccessResponse(c, http.StatusOK, "Data akun manajemen berhasil diambil", result)
}

// UpdateStatusUserManajemen mengaktifkan atau menonaktifkan status akun lain.
// Endpoint: PUT /api/manajemen/admin/akun/:id/status
func UpdateStatusUserManajemen(c *gin.Context) {
	id := c.Param("id")
	requesterID := uint(c.GetFloat64("user_id"))

	var input UpdateStatusUserManajemenInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Status akun wajib diisi")
		return
	}
	if input.StatusAkun != "aktif" && input.StatusAkun != "nonaktif" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Status akun harus aktif atau nonaktif")
		return
	}

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}

	if user.ID == requesterID && input.StatusAkun == "nonaktif" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Anda tidak dapat menonaktifkan akun Anda sendiri")
		return
	}

	user.StatusAkun = input.StatusAkun
	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui status akun")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Status akun berhasil diperbarui", gin.H{
		"id": user.ID, "status_akun": user.StatusAkun,
	})
}

// DeleteUserManajemen menghapus akun staf manajemen atau mencabut akses peserta.
// Endpoint: DELETE /api/manajemen/admin/akun/:id
func DeleteUserManajemen(c *gin.Context) {
	id := c.Param("id")
	requesterID := uint(c.GetFloat64("user_id"))

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}

	if user.ID == requesterID {
		utils.ErrorResponse(c, http.StatusBadRequest, "Anda tidak dapat menghapus akun Anda sendiri")
		return
	}

	if user.Role == "mentor" {
		jumlahPeserta, _ := CekMentorMasihDipakai(user.ID)
		if jumlahPeserta > 0 {
			utils.ErrorResponse(c, http.StatusBadRequest, "Mentor tidak dapat dihapus karena masih membimbing satu atau lebih peserta. Pindahkan bimbingan peserta terlebih dahulu.")
			return
		}
	}

	if user.Role == "peserta" {
		bisa, alasan := CekPesertaBisaDihapus(user.ID)
		if !bisa {
			utils.ErrorResponse(c, http.StatusBadRequest, "Akun peserta tidak dapat dihapus karena "+strings.Join(alasan, " dan ")+". Nonaktifkan akun terlebih dahulu dan pastikan masa magang telah selesai.")
			return
		}

		// Jika peserta memiliki riwayat pendaftaran magang, cabut role peserta (kembalikan ke pendaftar)
		// agar riwayat pendaftaran, presensi, atau sertifikat tetap utuh tanpa melanggar foreign key.
		var pendCount int64
		config.DB.Model(&models.PendaftaranMagang{}).Where("user_id = ?", user.ID).Count(&pendCount)
		if pendCount > 0 {
			if err := config.DB.Model(&user).Updates(map[string]interface{}{
				"role":               "pendaftar",
				"is_online":          false,
				"current_session_id": "",
			}).Error; err != nil {
				utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menghapus akses akun peserta")
				return
			}
			utils.SuccessResponse(c, http.StatusOK, "Akses peserta berhasil dihapus tanpa menghilangkan riwayat pendaftaran", nil)
			return
		}
	}

	fotoProfilLama := user.FotoProfil

	if err := config.DB.Delete(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menghapus akun")
		return
	}

	hapusFileLama(fotoProfilLama)

	utils.SuccessResponse(c, http.StatusOK, "Akun berhasil dihapus", nil)
}

// UpdateUserManajemen memperbarui data identitas akun manajemen (mentor/admin/peserta).
// Endpoint: PUT /api/manajemen/admin/akun/:id
func UpdateUserManajemen(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}

	var input UpdateUserManajemenInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nama dan email wajib diisi dengan benar: "+err.Error())
		return
	}

	email := strings.TrimSpace(strings.ToLower(input.Email))
	var existing models.User
	if err := config.DB.Where("LOWER(email) = ? AND id != ?", email, user.ID).First(&existing).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Email sudah dipakai akun lain")
		return
	}

	if user.Role == "mentor" && input.KapasitasBimbingan > 0 {
		var countAktif int64
		hariIni := utils.TanggalHariIni()
		config.DB.Table("pendaftaran_magangs p").
			Joins("LEFT JOIN users pu ON pu.id = p.user_id").
			Where("p.mentor_id = ? AND p.status_pendaftaran = 'diterima'", user.ID).
			Where("(p.tanggal_selesai IS NULL OR DATE(p.tanggal_selesai) >= ?) AND (pu.id IS NULL OR (pu.status_akun = 'aktif' AND pu.status_magang != 'selesai'))", hariIni).
			Count(&countAktif)

		if int64(input.KapasitasBimbingan) < countAktif {
			utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf(
				"Kapasitas bimbingan tidak boleh lebih kecil dari jumlah peserta yang saat ini aktif dibimbing (%d peserta). Pindahkan peserta terlebih dahulu sebelum menurunkan kapasitas.",
				countAktif,
			))
			return
		}
	}

	user.Nama = input.Nama
	user.Email = email
	user.NoHp = input.NoHp
	user.Nip = input.Nip
	user.Jabatan = input.Jabatan
	user.KapasitasBimbingan = input.KapasitasBimbingan

	if user.Role == "mentor" {
		user.BidangID = input.BidangID
	}
	if input.StatusAkun == "aktif" || input.StatusAkun == "nonaktif" {
		user.StatusAkun = input.StatusAkun
	}

	if input.Password != "" {
		if len(input.Password) < 6 {
			utils.ErrorResponse(c, http.StatusBadRequest, "Password minimal 6 karakter")
			return
		}
		hashed, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
		if err != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengenkripsi password")
			return
		}
		now := time.Now()
		user.Password = string(hashed)
		user.PasswordChangedAt = &now
	}

	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui akun")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Akun berhasil diperbarui", user)
}

// UploadFotoUserManajemen mengunggah atau mengganti foto profil untuk akun staf/mentor.
// Endpoint: POST /api/manajemen/admin/akun/:id/foto
func UploadFotoUserManajemen(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}

	file, err := c.FormFile("foto_profil")
	if err != nil {
		file, err = c.FormFile("foto")
	}
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "File foto tidak ditemukan")
		return
	}

	const maxFotoSize = 2 << 20 // 2 MB
	if file.Size > maxFotoSize {
		utils.ErrorResponse(c, http.StatusBadRequest, "Ukuran foto maksimal 2 MB")
		return
	}

	ext := filepath.Ext(file.Filename)
	fileName := fmt.Sprintf("foto-user-%d-%d%s", user.ID, time.Now().UnixNano(), ext)
	savePath := filepath.Join("uploads", "foto-manajemen", fileName)

	if err := os.MkdirAll(filepath.Join("uploads", "foto-manajemen"), os.ModePerm); err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyiapkan folder upload")
		return
	}
	if err := c.SaveUploadedFile(file, savePath); err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan file foto")
		return
	}

	fotoLama := user.FotoProfil
	cleanPath := strings.ReplaceAll(savePath, "\\", "/")

	user.FotoProfil = cleanPath
	if err := config.DB.Save(&user).Error; err != nil {
		_ = os.Remove(savePath)
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui foto akun")
		return
	}

	gantiFile(fotoLama, cleanPath)

	utils.SuccessResponse(c, http.StatusOK, "Foto berhasil diunggah", gin.H{
		"foto_profil": user.FotoProfil,
		"foto_url":    "/" + cleanPath,
	})
}

// CekUserBisaDihapus memverifikasi apakah akun staf/mentor/peserta aman untuk dihapus.
// Endpoint: GET /api/manajemen/admin/akun/:id/cek-hapus
func CekUserBisaDihapus(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}

	bisaDihapus := true
	var alasan []string

	if user.Role == "mentor" {
		jumlahPeserta, namaPeserta := CekMentorMasihDipakai(user.ID)
		if jumlahPeserta > 0 {
			bisaDihapus = false
			alasan = append(alasan, fmt.Sprintf("masih membimbing %d peserta (%s)", jumlahPeserta, strings.Join(namaPeserta, ", ")))
		}
	}

	if user.Role == "peserta" {
		bisa, pesertaAlasan := CekPesertaBisaDihapus(user.ID)
		if !bisa {
			bisaDihapus = false
			alasan = append(alasan, pesertaAlasan...)
		}
	}

	utils.SuccessResponse(c, http.StatusOK, "Pengecekan berhasil", gin.H{
		"bisa_dihapus": bisaDihapus,
		"alasan":       alasan,
	})
}
