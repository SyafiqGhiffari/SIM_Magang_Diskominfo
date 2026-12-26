// ==============================================================================
// CONTROLLER: Forgot Password Controller
// DESKRIPSI: Menangani alur lupa kata sandi dan pengaturan ulang kata sandi (reset password)
//            via tautan token email yang aman untuk seluruh pengguna (tabel tunggal users).
// ROLE TERKAIT: [PUBLIK] (Pendaftar, Peserta, Mentor, Admin)
// ==============================================================================

package controllers

import (
	crand "crypto/rand"
	"encoding/hex"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/services"
	emailtemplates "sim-magang-backend/services/email_templates"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type ForgotPasswordInput struct {
	Email string `json:"email" binding:"required,email"`
}

type ResetPasswordInput struct {
	Token           string `json:"token" binding:"required"`
	NewPassword     string `json:"new_password" binding:"required,min=8"`
	ConfirmPassword string `json:"confirm_password" binding:"required"`
}

func resolveFrontendBaseURL(c *gin.Context) string {
	for _, key := range []string{"FRONTEND_URL", "FRONTEND_MANAJEMEN_URL", "FRONTEND_PENDAFTARAN_URL"} {
		if val := strings.TrimSpace(os.Getenv(key)); val != "" {
			return strings.TrimRight(val, "/")
		}
	}
	if origin := strings.TrimSpace(c.GetHeader("Origin")); origin != "" {
		return strings.TrimRight(origin, "/")
	}
	return "http://localhost:5173"
}

func generateResetToken() (string, error) {
	b := make([]byte, 32)
	if _, err := crand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// RequestForgotPassword mengirimkan tautan token reset password ke email pengguna (berlaku 30 menit).
// Endpoint: POST /api/auth/forgot-password
func RequestForgotPassword(c *gin.Context) {
	var input ForgotPasswordInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Alamat email tidak valid")
		return
	}

	email := strings.TrimSpace(strings.ToLower(input.Email))
	var user models.User
	if err := config.DB.Where("LOWER(email) = ?", email).First(&user).Error; err != nil {
		// Demi keamanan, jangan bocorkan apakah email terdaftar atau tidak
		utils.SuccessResponse(c, http.StatusOK, "Jika email terdaftar, tautan reset password telah dikirim ke email Anda. Silakan periksa kotak masuk atau folder spam.", nil)
		return
	}

	// Rate limiting: jeda 60 detik antar permintaan
	if user.ResetPasswordRequestedAt != nil {
		elapsed := time.Since(*user.ResetPasswordRequestedAt)
		if elapsed < 60*time.Second {
			sisaDetik := 60 - int(elapsed.Seconds())
			utils.ErrorResponse(c, http.StatusTooManyRequests, fmt.Sprintf("Mohon tunggu %d detik sebelum meminta ulang", sisaDetik))
			return
		}
	}

	token, err := generateResetToken()
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal membuat token reset password")
		return
	}

	expiredAt := time.Now().Add(30 * time.Minute)
	now := time.Now()

	user.ResetPasswordToken = token
	user.ResetPasswordExpiredAt = &expiredAt
	user.ResetPasswordRequestedAt = &now
	user.ResetPasswordAttempt = 0

	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memproses permintaan reset password")
		return
	}

	frontendURL := resolveFrontendBaseURL(c)
	resetLink := fmt.Sprintf("%s/reset-password?token=%s", frontendURL, token)
	subject := "Permintaan Reset Password - SIM Magang Diskominfo"
	body := emailtemplates.ResetPasswordEmailTemplate(user.Nama, resetLink)

	if err := services.SendEmail(user.Email, subject, body); err != nil {
		log.Println("Gagal mengirim email reset password ke", user.Email, ":", err)
		utils.SuccessResponse(c, http.StatusOK, "Jika email terdaftar, tautan reset password telah dikirim ke email Anda. Silakan periksa kotak masuk atau folder spam.", nil)
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Tautan reset password telah dikirim ke email Anda. Silakan periksa kotak masuk atau folder spam.", nil)
}

// ResetPassword memvalidasi token dari email dan memperbarui kata sandi baru pengguna.
// Endpoint: POST /api/auth/reset-password
func ResetPassword(c *gin.Context) {
	var input ResetPasswordInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Kata sandi baru wajib diisi minimal 8 karakter")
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
	if err := config.DB.Where("reset_password_token = ?", input.Token).First(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Token reset password tidak valid atau sudah digunakan")
		return
	}

	if user.ResetPasswordExpiredAt == nil || time.Now().After(*user.ResetPasswordExpiredAt) {
		utils.ErrorResponse(c, http.StatusBadRequest, "Token reset password sudah kedaluwarsa, silakan minta tautan baru")
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(input.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengenkripsi kata sandi baru")
		return
	}

	now := time.Now()
	user.Password = string(hashed)
	user.ResetPasswordToken = ""
	user.ResetPasswordExpiredAt = nil
	user.ResetPasswordAttempt = 0
	user.PasswordChangedAt = &now

	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui kata sandi")
		return
	}

	alamatIP := c.ClientIP()
	waktuSekarang := time.Now().Format("02 Jan 2006, 15:04 WIB")

	go func(email, nama, ip, waktu string) {
		subject := "Kata Sandi Akun Anda Telah Diubah - SIM Magang Diskominfo"
		body := emailtemplates.NotifikasiPasswordDiubahTemplate(nama, ip, waktu)
		if err := services.SendEmail(email, subject, body); err != nil {
			log.Println("Gagal mengirim notifikasi perubahan password:", err)
		}
	}(user.Email, user.Nama, alamatIP, waktuSekarang)

	utils.SuccessResponse(c, http.StatusOK, "Kata sandi berhasil diubah! Silakan masuk menggunakan kata sandi baru Anda.", nil)
}
