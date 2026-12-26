package config

import (
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"sim-magang-backend/models"

	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectDatabase() {
	err := godotenv.Load()
	if err != nil {
		log.Println("File .env tidak ditemukan, menggunakan konfigurasi sistem")
	}

	dbHost := os.Getenv("DB_HOST")
	dbPort := os.Getenv("DB_PORT")
	dbName := os.Getenv("DB_NAME")
	dbUser := os.Getenv("DB_USER")
	dbPassword := os.Getenv("DB_PASSWORD")

	dsn := fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		dbUser,
		dbPassword,
		dbHost,
		dbPort,
		dbName,
	)

	database, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Gagal koneksi ke database MySQL: ", err)
	}

	DB = database

	// Jika database masih memakai tabel lama (user_manajemens & user_pendaftarans),
	// migrasikan secara aman ke tabel tunggal `users` sebelum AutoMigrate utama.
	if err := migrateToUnifiedUsers(DB); err != nil {
		log.Fatal("Gagal migrasi ke tabel users terpadu: ", err)
	}

	err = DB.AutoMigrate(
		&models.BidangMagang{},
		&models.User{},
		&models.SuratPenerimaan{},
		&models.TemplateSurat{},
		&models.KelompokPendaftaran{},
		&models.PendaftaranMagang{},
		&models.ChatSession{},
		&models.ChatMessage{},
		&models.FaqEntry{},
		&models.FaqPertanyaan{},
		&models.FaqFeedback{},
		&models.PengaturanLandingPage{},
		&models.LandingHeroSlide{},
		&models.LandingKonten{},
		&models.LandingMenu{},
		&models.JamKerja{},
		&models.HariLibur{},
		&models.Sertifikat{},
		&models.TemplateSertifikat{},
		&models.Presensi{},
		&models.PenutupanPresensi{},
		&models.JadwalModeKerja{},
		&models.PengajuanIzin{},
		&models.Notifikasi{},
		&models.PengaturanPenilaian{},
		&models.PenilaianMagang{},
		&models.TemplateRapor{},
		&models.MateriPembelajaran{},
		&models.KategoriMateri{},
		&models.TugasMagang{},
		&models.PengumpulanTugas{},
		&models.UserLoginHistory{},
	)

	if err != nil {
		log.Fatal("Gagal melakukan migrasi database: ", err)
	}

	// Hapus kolom lupa_presensi dari tabel presensis jika masih ada di database
	if DB.Migrator().HasColumn("presensis", "lupa_presensi") {
		_ = DB.Migrator().DropColumn("presensis", "lupa_presensi")
	}

	// Pastikan user_id di pendaftaran_magangs mengizinkan NULL (anggota tim sebelum akun aktif)
	// serta status_pendaftaran dan peran_kelompok mendukung mode draf & kelompok.
	if DB.Migrator().HasTable("pendaftaran_magangs") {
		_ = DB.Exec("ALTER TABLE `pendaftaran_magangs` MODIFY COLUMN `user_id` BIGINT UNSIGNED NULL").Error
		_ = DB.Exec("ALTER TABLE `pendaftaran_magangs` MODIFY COLUMN `status_pendaftaran` ENUM('draft','menunggu','revisi','diterima','ditolak') DEFAULT 'menunggu'").Error
		_ = DB.Exec("UPDATE `pendaftaran_magangs` SET `peran_kelompok` = 'individu' WHERE `peran_kelompok` IS NULL OR `peran_kelompok` = ''").Error
		_ = DB.Exec("UPDATE `pendaftaran_magangs` SET `urutan_anggota` = 1 WHERE `urutan_anggota` IS NULL OR `urutan_anggota` = 0").Error
	}

	// Sinkronisasi otomatis foto profil peserta dari berkas pas foto pendaftaran jika belum terisi
	_ = DB.Exec(`
		UPDATE users u
		JOIN pendaftaran_magangs p ON p.user_id = u.id
		SET u.foto_profil = p.file_pas_foto
		WHERE (u.foto_profil IS NULL OR u.foto_profil = '')
		  AND (p.file_pas_foto IS NOT NULL AND p.file_pas_foto != '')
	`).Error

	// Bersihkan data jabatan_tujuan & kota_tujuan default pada surat TTE lama yang sempat otomatis terisi
	_ = DB.Exec(`
		UPDATE surat_penerimaans
		SET jabatan_tujuan = '', unit_tujuan = '', kota_tujuan = ''
		WHERE metode_penerbitan = 'tte'
		  AND (jabatan_tujuan = 'Dekan / Pimpinan Fakultas' OR jabatan_tujuan = 'Kepala Sekolah')
	`).Error

	// Arahkan link CTA lama (/pilih-pendaftaran) ke /register pada web terpadu
	_ = DB.Exec(`
		UPDATE pengaturan_landing_pages
		SET hero_cta_link = '/register'
		WHERE hero_cta_link = '/pilih-pendaftaran'
	`).Error

	fmt.Println("Berhasil koneksi dan migrasi database MySQL")
}

// migrateToUnifiedUsers memindahkan data dan relasi dari dua tabel lama
// (user_manajemens & user_pendaftarans) ke satu tabel tunggal `users` secara aman.
func migrateToUnifiedUsers(db *gorm.DB) error {
	hasOldManajemen := db.Migrator().HasTable("user_manajemens")
	hasOldPendaftaran := db.Migrator().HasTable("user_pendaftarans")

	if !hasOldManajemen && !hasOldPendaftaran {
		return nil
	}

	log.Println("[migrasi] Mendeteksi tabel akun lama (user_manajemens / user_pendaftarans), memulai penyatuan ke tabel users...")

	// Pastikan tabel master bidang_magangs & users sudah terbentuk
	if err := db.AutoMigrate(&models.BidangMagang{}, &models.User{}); err != nil {
		return err
	}

	// 1. Lepas semua foreign key lama yang menunjuk ke user_manajemens / user_pendaftarans
	type fkRow struct {
		ConstraintName string `gorm:"column:CONSTRAINT_NAME"`
		TableName      string `gorm:"column:TABLE_NAME"`
	}
	var oldFKs []fkRow
	if err := db.Raw(`
		SELECT CONSTRAINT_NAME, TABLE_NAME
		FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
		WHERE TABLE_SCHEMA = DATABASE()
		  AND REFERENCED_TABLE_NAME IN ('user_manajemens', 'user_pendaftarans')
	`).Scan(&oldFKs).Error; err != nil {
		return err
	}
	for _, fk := range oldFKs {
		stmt := fmt.Sprintf("ALTER TABLE `%s` DROP FOREIGN KEY `%s`", fk.TableName, fk.ConstraintName)
		if err := db.Exec(stmt).Error; err != nil {
			log.Printf("[migrasi] peringatan drop FK %s.%s: %v", fk.TableName, fk.ConstraintName, err)
		}
	}

	var existingUsersCount int64
	db.Table("users").Count(&existingUsersCount)

	manajemenEmailToID := map[string]uint{}
	pendaftaranToNewUserID := map[uint]uint{}

	if existingUsersCount == 0 {
		// 2. Salin seluruh user_manajemens ke users dengan mempertahankan ID asli
		// agar relasi presensi, penilaian, sertifikat, tugas, materi, izin, mentor_id tetap valid.
		if hasOldManajemen {
			type oldManajemen struct {
				ID                       uint       `gorm:"column:id"`
				Nama                     string     `gorm:"column:nama"`
				Email                    string     `gorm:"column:email"`
				Password                 string     `gorm:"column:password"`
				NoHp                     string     `gorm:"column:no_hp"`
				Nip                      string     `gorm:"column:nip"`
				Jabatan                  string     `gorm:"column:jabatan"`
				KapasitasBimbingan       int        `gorm:"column:kapasitas_bimbingan"`
				FotoProfil               string     `gorm:"column:foto_profil"`
				BidangID                 *uint      `gorm:"column:bidang_id"`
				Role                     string     `gorm:"column:role"`
				StatusAkun               string     `gorm:"column:status_akun"`
				StatusMagang             string     `gorm:"column:status_magang"`
				IsOnline                 bool       `gorm:"column:is_online"`
				CurrentSessionID         string     `gorm:"column:current_session_id"`
				LastActivityAt           *time.Time `gorm:"column:last_activity_at"`
				LastLoginAt              *time.Time `gorm:"column:last_login_at"`
				LastLoginIP              string     `gorm:"column:last_login_ip"`
				EmailBaru                string     `gorm:"column:email_baru"`
				OtpEmail                 string     `gorm:"column:otp_email"`
				OtpEmailExpiredAt        *time.Time `gorm:"column:otp_email_expired_at"`
				OtpRequestedAt           *time.Time `gorm:"column:otp_requested_at"`
				OtpAttemptCount          int        `gorm:"column:otp_attempt_count"`
				ResetPasswordToken       string     `gorm:"column:reset_password_token"`
				ResetPasswordExpiredAt   *time.Time `gorm:"column:reset_password_expired_at"`
				ResetPasswordAttempt     int        `gorm:"column:reset_password_attempt"`
				ResetPasswordRequestedAt *time.Time `gorm:"column:reset_password_requested_at"`
				PasswordChangedAt        *time.Time `gorm:"column:password_changed_at"`
				CreatedAt                time.Time  `gorm:"column:created_at"`
				UpdatedAt                time.Time  `gorm:"column:updated_at"`
			}
			var oldRows []oldManajemen
			if err := db.Table("user_manajemens").Order("id asc").Find(&oldRows).Error; err != nil {
				return err
			}
			for _, om := range oldRows {
				role := om.Role
				if role == "" {
					role = "peserta"
				}
				statusAkun := om.StatusAkun
				if statusAkun == "" {
					statusAkun = "aktif"
				}
				statusMagang := om.StatusMagang
				if statusMagang == "" {
					statusMagang = "aktif"
				}
				u := models.User{
					ID:                       om.ID,
					Nama:                     om.Nama,
					Email:                    om.Email,
					Password:                 om.Password,
					NoHp:                     om.NoHp,
					Nip:                      om.Nip,
					Jabatan:                  om.Jabatan,
					KapasitasBimbingan:       om.KapasitasBimbingan,
					FotoProfil:               om.FotoProfil,
					BidangID:                 om.BidangID,
					Role:                     role,
					StatusAkun:               statusAkun,
					StatusMagang:             statusMagang,
					IsOnline:                 om.IsOnline,
					CurrentSessionID:         om.CurrentSessionID,
					LastActivityAt:           om.LastActivityAt,
					LastLoginAt:              om.LastLoginAt,
					LastLoginIP:              om.LastLoginIP,
					EmailBaru:                om.EmailBaru,
					OtpEmail:                 om.OtpEmail,
					OtpEmailExpiredAt:        om.OtpEmailExpiredAt,
					OtpRequestedAt:           om.OtpRequestedAt,
					OtpAttemptCount:          om.OtpAttemptCount,
					ResetPasswordToken:       om.ResetPasswordToken,
					ResetPasswordExpiredAt:   om.ResetPasswordExpiredAt,
					ResetPasswordAttempt:     om.ResetPasswordAttempt,
					ResetPasswordRequestedAt: om.ResetPasswordRequestedAt,
					PasswordChangedAt:        om.PasswordChangedAt,
					CreatedAt:                om.CreatedAt,
					UpdatedAt:                om.UpdatedAt,
				}
				if err := db.Create(&u).Error; err != nil {
					return fmt.Errorf("gagal menyalin user_manajemens id=%d: %w", om.ID, err)
				}
				manajemenEmailToID[strings.ToLower(strings.TrimSpace(om.Email))] = u.ID
			}
		}

		// Petakan tautan eksplisit dari pendaftaran_magangs (user_pendaftaran_id -> akun_peserta_id)
		linkedPendToManajemen := map[uint]uint{}
		if db.Migrator().HasTable("pendaftaran_magangs") &&
			db.Migrator().HasColumn("pendaftaran_magangs", "user_pendaftaran_id") &&
			db.Migrator().HasColumn("pendaftaran_magangs", "akun_peserta_id") {
			type linkRow struct {
				UserPendaftaranID uint  `gorm:"column:user_pendaftaran_id"`
				AkunPesertaID     *uint `gorm:"column:akun_peserta_id"`
			}
			var links []linkRow
			db.Table("pendaftaran_magangs").
				Select("user_pendaftaran_id, akun_peserta_id").
				Where("akun_peserta_id IS NOT NULL").
				Find(&links)
			for _, l := range links {
				if l.AkunPesertaID != nil && *l.AkunPesertaID > 0 {
					linkedPendToManajemen[l.UserPendaftaranID] = *l.AkunPesertaID
				}
			}
		}

		// 3. Salin atau gabungkan user_pendaftarans ke users
		if hasOldPendaftaran {
			type oldPendaftaran struct {
				ID                       uint       `gorm:"column:id"`
				Nama                     string     `gorm:"column:nama"`
				Email                    string     `gorm:"column:email"`
				Password                 string     `gorm:"column:password"`
				NoHP                     string     `gorm:"column:no_hp"`
				Institusi                string     `gorm:"column:institusi"`
				StatusAkun               string     `gorm:"column:status_akun"`
				FotoProfil               string     `gorm:"column:foto_profil"`
				CurrentSessionID         string     `gorm:"column:current_session_id"`
				SessionIssuedAt          *time.Time `gorm:"column:session_issued_at"`
				LastActivityAt           *time.Time `gorm:"column:last_activity_at"`
				LastLoginAt              *time.Time `gorm:"column:last_login_at"`
				LastLoginIP              string     `gorm:"column:last_login_ip"`
				PasswordChangedAt        *time.Time `gorm:"column:password_changed_at"`
				CreatedAt                time.Time  `gorm:"column:created_at"`
				UpdatedAt                time.Time  `gorm:"column:updated_at"`
				EmailBaru                string     `gorm:"column:email_baru"`
				OtpEmail                 string     `gorm:"column:otp_email"`
				OtpEmailExpiredAt        *time.Time `gorm:"column:otp_email_expired_at"`
				OtpRequestedAt           *time.Time `gorm:"column:otp_requested_at"`
				OtpAttemptCount          int        `gorm:"column:otp_attempt_count"`
				ResetPasswordToken       string     `gorm:"column:reset_password_token"`
				ResetPasswordExpiredAt   *time.Time `gorm:"column:reset_password_expired_at"`
				ResetPasswordAttempt     int        `gorm:"column:reset_password_attempt"`
				ResetPasswordRequestedAt *time.Time `gorm:"column:reset_password_requested_at"`
				LastActiveAt             *time.Time `gorm:"column:last_active_at"`
			}
			var oldPends []oldPendaftaran
			if err := db.Table("user_pendaftarans").Order("id asc").Find(&oldPends).Error; err != nil {
				return err
			}
			for _, op := range oldPends {
				targetID, linked := linkedPendToManajemen[op.ID]
				if !linked {
					targetID, linked = manajemenEmailToID[strings.ToLower(strings.TrimSpace(op.Email))]
				}

				if linked && targetID > 0 {
					// Akun sudah ada di users (mis. peserta yang sudah diterima) -> gabungkan metadata pendaftar
					pendaftaranToNewUserID[op.ID] = targetID
					var existing models.User
					if err := db.First(&existing, targetID).Error; err == nil {
						updates := map[string]interface{}{}
						if existing.Institusi == "" && op.Institusi != "" {
							updates["institusi"] = op.Institusi
						}
						if existing.NoHp == "" && op.NoHP != "" {
							updates["no_hp"] = op.NoHP
						}
						if existing.FotoProfil == "" && op.FotoProfil != "" {
							updates["foto_profil"] = op.FotoProfil
						}
						if existing.LastActiveAt == nil && op.LastActiveAt != nil {
							updates["last_active_at"] = op.LastActiveAt
						}
						if len(updates) > 0 {
							db.Model(&existing).Updates(updates)
						}
					}
				} else {
					// Masih calon pendaftar -> buat baris baru di users dengan role 'pendaftar'
					statusAkun := op.StatusAkun
					if statusAkun == "" {
						statusAkun = "aktif"
					}
					u := models.User{
						Nama:                     op.Nama,
						Email:                    op.Email,
						Password:                 op.Password,
						NoHp:                     op.NoHP,
						Institusi:                op.Institusi,
						FotoProfil:               op.FotoProfil,
						Role:                     "pendaftar",
						StatusAkun:               statusAkun,
						StatusMagang:             "aktif",
						CurrentSessionID:         op.CurrentSessionID,
						SessionIssuedAt:          op.SessionIssuedAt,
						LastActivityAt:           op.LastActivityAt,
						LastActiveAt:             op.LastActiveAt,
						LastLoginAt:              op.LastLoginAt,
						LastLoginIP:              op.LastLoginIP,
						EmailBaru:                op.EmailBaru,
						OtpEmail:                 op.OtpEmail,
						OtpEmailExpiredAt:        op.OtpEmailExpiredAt,
						OtpRequestedAt:           op.OtpRequestedAt,
						OtpAttemptCount:          op.OtpAttemptCount,
						ResetPasswordToken:       op.ResetPasswordToken,
						ResetPasswordExpiredAt:   op.ResetPasswordExpiredAt,
						ResetPasswordAttempt:     op.ResetPasswordAttempt,
						ResetPasswordRequestedAt: op.ResetPasswordRequestedAt,
						PasswordChangedAt:        op.PasswordChangedAt,
						CreatedAt:                op.CreatedAt,
						UpdatedAt:                op.UpdatedAt,
					}
					if err := db.Create(&u).Error; err != nil {
						return fmt.Errorf("gagal menyalin user_pendaftarans id=%d: %w", op.ID, err)
					}
					pendaftaranToNewUserID[op.ID] = u.ID
					manajemenEmailToID[strings.ToLower(strings.TrimSpace(op.Email))] = u.ID
				}
			}
		}
	}

	// 4. Migrasikan kolom relasi pada pendaftaran_magangs
	if db.Migrator().HasTable("pendaftaran_magangs") {
		if !db.Migrator().HasColumn("pendaftaran_magangs", "user_id") {
			if err := db.Exec("ALTER TABLE `pendaftaran_magangs` ADD COLUMN `user_id` BIGINT UNSIGNED NULL").Error; err != nil {
				return err
			}
		}
		if db.Migrator().HasColumn("pendaftaran_magangs", "user_pendaftaran_id") {
			type pendRow struct {
				ID                uint   `gorm:"column:id"`
				UserPendaftaranID uint   `gorm:"column:user_pendaftaran_id"`
				AkunPesertaID     *uint  `gorm:"column:akun_peserta_id"`
				Email             string `gorm:"column:email"`
			}
			var pRows []pendRow
			db.Table("pendaftaran_magangs").Select("id, user_pendaftaran_id, akun_peserta_id, email").Find(&pRows)
			for _, pr := range pRows {
				var targetUID uint
				if pr.AkunPesertaID != nil && *pr.AkunPesertaID > 0 {
					targetUID = *pr.AkunPesertaID
				} else if mapped, ok := pendaftaranToNewUserID[pr.UserPendaftaranID]; ok {
					targetUID = mapped
				} else if mapped, ok := manajemenEmailToID[strings.ToLower(strings.TrimSpace(pr.Email))]; ok {
					targetUID = mapped
				}
				if targetUID > 0 {
					db.Exec("UPDATE `pendaftaran_magangs` SET `user_id` = ? WHERE `id` = ?", targetUID, pr.ID)
				}
			}
			_ = db.Migrator().DropColumn("pendaftaran_magangs", "user_pendaftaran_id")
		}
		if db.Migrator().HasColumn("pendaftaran_magangs", "akun_peserta_id") {
			_ = db.Migrator().DropColumn("pendaftaran_magangs", "akun_peserta_id")
		}
	}

	// 5. Migrasikan chat_sessions (user_pendaftaran_id -> user_id)
	if db.Migrator().HasTable("chat_sessions") && db.Migrator().HasColumn("chat_sessions", "user_pendaftaran_id") {
		if !db.Migrator().HasColumn("chat_sessions", "user_id") {
			if err := db.Exec("ALTER TABLE `chat_sessions` ADD COLUMN `user_id` BIGINT UNSIGNED NULL").Error; err != nil {
				return err
			}
		}
		type chatRow struct {
			ID                uint `gorm:"column:id"`
			UserPendaftaranID uint `gorm:"column:user_pendaftaran_id"`
		}
		var chats []chatRow
		db.Table("chat_sessions").Select("id, user_pendaftaran_id").Find(&chats)
		for _, ch := range chats {
			if newUID, ok := pendaftaranToNewUserID[ch.UserPendaftaranID]; ok {
				db.Exec("UPDATE `chat_sessions` SET `user_id` = ? WHERE `id` = ?", newUID, ch.ID)
			}
		}
		_ = db.Migrator().DropColumn("chat_sessions", "user_pendaftaran_id")
	}

	// 6. Migrasikan faq_feedback (user_pendaftaran_id -> user_id)
	if db.Migrator().HasTable("faq_feedback") && db.Migrator().HasColumn("faq_feedback", "user_pendaftaran_id") {
		if !db.Migrator().HasColumn("faq_feedback", "user_id") {
			if err := db.Exec("ALTER TABLE `faq_feedback` ADD COLUMN `user_id` BIGINT UNSIGNED NULL").Error; err != nil {
				return err
			}
		}
		type fbRow struct {
			ID                uint  `gorm:"column:id"`
			UserPendaftaranID *uint `gorm:"column:user_pendaftaran_id"`
		}
		var fbs []fbRow
		db.Table("faq_feedback").Select("id, user_pendaftaran_id").Where("user_pendaftaran_id IS NOT NULL").Find(&fbs)
		for _, fb := range fbs {
			if fb.UserPendaftaranID != nil {
				if newUID, ok := pendaftaranToNewUserID[*fb.UserPendaftaranID]; ok {
					db.Exec("UPDATE `faq_feedback` SET `user_id` = ? WHERE `id` = ?", newUID, fb.ID)
				}
			}
		}
		if db.Migrator().HasIndex("faq_feedback", "idx_feedback_faq_user") {
			_ = db.Migrator().DropIndex("faq_feedback", "idx_feedback_faq_user")
		}
		_ = db.Migrator().DropColumn("faq_feedback", "user_pendaftaran_id")
	}

	// 7. Migrasikan user_login_histories (user_type='pendaftaran' dipetakan ke user_id baru)
	if db.Migrator().HasTable("user_login_histories") {
		type histRow struct {
			ID     uint `gorm:"column:id"`
			UserID uint `gorm:"column:user_id"`
		}
		var pendHistories []histRow
		db.Table("user_login_histories").
			Select("id, user_id").
			Where("user_type = 'pendaftaran'").
			Find(&pendHistories)
		for _, h := range pendHistories {
			if newUID, ok := pendaftaranToNewUserID[h.UserID]; ok {
				db.Exec("UPDATE `user_login_histories` SET `user_id` = ?, `user_type` = 'pendaftar' WHERE `id` = ?", newUID, h.ID)
			}
		}
	}

	// 8. Hapus tabel lama setelah semua data & relasi selesai dipindahkan
	_ = db.Exec("DROP TABLE IF EXISTS `user_pendaftarans`").Error
	_ = db.Exec("DROP TABLE IF EXISTS `user_manajemens`").Error

	log.Println("[migrasi] Penyatuan tabel akun ke `users` selesai dengan sukses.")
	return nil
}
