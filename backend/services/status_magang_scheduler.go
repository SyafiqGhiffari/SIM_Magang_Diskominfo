package services

import (
	"log"
	"time"

	"sim-magang-backend/config"
	"sim-magang-backend/utils"
)

// SinkronStatusMagang menandai peserta yang periode magangnya sudah lewat
// menjadi 'selesai' (read-only), dan mengembalikannya ke 'aktif' bila periode
// diperpanjang admin. Kolom status_akun TIDAK PERNAH disentuh di sini supaya
// alumni tetap bisa login untuk sertifikat & raport.
func SinkronStatusMagang() {
	hariIni := utils.TanggalHariIni()

	if err := config.DB.Exec(`
		UPDATE users u
		LEFT JOIN pendaftaran_magangs p
			ON p.id = (
				SELECT p2.id FROM pendaftaran_magangs p2
				WHERE p2.user_id = u.id
				ORDER BY p2.id DESC LIMIT 1
			)
		SET u.status_magang = 'selesai'
		WHERE u.role = 'peserta'
			AND u.status_magang = 'aktif'
			AND (p.tanggal_selesai IS NOT NULL AND DATE(p.tanggal_selesai) < ?)
	`, hariIni).Error; err != nil {
		log.Println("[status-magang] gagal menandai selesai:", err)
	}

	if err := config.DB.Exec(`
		UPDATE users u
		LEFT JOIN pendaftaran_magangs p
			ON p.id = (
				SELECT p2.id FROM pendaftaran_magangs p2
				WHERE p2.user_id = u.id
				ORDER BY p2.id DESC LIMIT 1
			)
		SET u.status_magang = 'aktif'
		WHERE u.role = 'peserta'
			AND u.status_magang = 'selesai'
			AND (p.tanggal_selesai IS NULL OR DATE(p.tanggal_selesai) >= ?)
	`, hariIni).Error; err != nil {
		log.Println("[status-magang] gagal mengaktifkan kembali:", err)
	}
}

// SinkronSemuaAkunPeserta memastikan semua pendaftar yang sudah berstatus 'diterima'
// memiliki role 'peserta' dan status_akun 'aktif' pada tabel users terpadu.
func SinkronSemuaAkunPeserta() {
	if err := config.DB.Exec(`
		UPDATE users u
		JOIN pendaftaran_magangs p ON p.user_id = u.id
		SET u.role = 'peserta',
			u.status_akun = 'aktif',
			u.status_magang = CASE WHEN COALESCE(u.status_magang, '') = '' THEN 'aktif' ELSE u.status_magang END,
			u.no_hp = CASE WHEN COALESCE(u.no_hp, '') = '' THEN COALESCE(p.nomor_hp, '') ELSE u.no_hp END,
			u.foto_profil = CASE WHEN COALESCE(u.foto_profil, '') = '' THEN COALESCE(p.file_pas_foto, '') ELSE u.foto_profil END
		WHERE p.status_pendaftaran = 'diterima' AND u.role = 'pendaftar'
	`).Error; err != nil {
		log.Println("[sync-akun] gagal menyinkronkan role peserta:", err)
	}
}

// JalankanSchedulerStatusMagang menjalankan sinkronisasi sekali saat server
// menyala, lalu berulang setiap jam.
func JalankanSchedulerStatusMagang() {
	go func() {
		SinkronSemuaAkunPeserta()
		SinkronStatusMagang()

		ticker := time.NewTicker(1 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			SinkronSemuaAkunPeserta()
			SinkronStatusMagang()
		}
	}()
}