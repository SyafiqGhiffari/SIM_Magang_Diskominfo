package main

import (
	"os"
	"net/http"

	"sim-magang-backend/config"
	"sim-magang-backend/middlewares"
	"sim-magang-backend/routes"
	"sim-magang-backend/services"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load()
	if err != nil {
		panic("File .env tidak ditemukan")
	}

	config.ConnectDatabase()

	// Penjadwal presensi: menutup hari yang sudah lewat & membuat status alfa
	// otomatis bagi peserta yang tidak presensi.
	services.MulaiPenjadwalPresensi(config.DB)

	// Penjadwal status magang: menandai peserta yang sudah selesai magang
	// menjadi read-only, tanpa memblokir loginnya.
	services.JalankanSchedulerStatusMagang()

	// Notifikasi in-app (tanpa email) untuk web manajemen.
	services.InitNotifikasi(config.DB)

	// Pengingat harian pukul 07.00 untuk admin: pendaftaran tertunda,
	// akun peserta belum dibuat, mentor belum ditugaskan, sertifikat pending.
	services.MulaiPengingatNotifikasiAdmin(config.DB)

	// Penjadwal pengingat otomatis peserta: deadline tugas (H-1),
	// pengisian logbook harian sore (16:30 WIB), dan laporan akhir (H-14, H-7, H-3).
	services.MulaiSchedulerPengingatOtomatis(config.DB)

	// Penjadwal pembersihan berkas sampah / lampiran terhapus > 30 hari
	services.MulaiPenjadwalPembersihanBerkas(config.DB)

	router := gin.Default()

	// Batas maksimal ukuran total form-data (termasuk multi-berkas saat revisi kelompok)
	router.MaxMultipartMemory = 20 << 20

	router.Use(func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 50<<20)
		c.Next()
	})

	// Register CORS Middleware
	router.Use(middlewares.CORSMiddleware())

	// Static file untuk menyajikan file yang diunggah
	router.Static("/uploads", "./uploads")

	// Aset bawaan aplikasi (logo instansi untuk kop surat, dll) supaya
	// pratinjau di frontend bisa memakai gambar yang sama dengan PDF.
	router.Static("/assets", "./assets")

	// Endpoint root untuk pengecekan server
	router.GET("/", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "Backend Sistem Informasi Manajemen Magang berjalan",
		})
	})

	routes.SetupRoutes(router)

	port := os.Getenv("APP_PORT")
	if port == "" {
		port = "8000"
	}

	router.Run(":" + port)
}