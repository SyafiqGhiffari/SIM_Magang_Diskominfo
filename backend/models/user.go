package models

import "time"

// User adalah model akun tunggal untuk seluruh pengguna sistem:
// admin, mentor, peserta (magang aktif / alumni), dan pendaftar (calon peserta).
type User struct {
	ID       uint   `gorm:"primaryKey" json:"id"`
	Nama     string `gorm:"type:varchar(100);not null" json:"nama"`
	Email    string `gorm:"type:varchar(100);unique;not null" json:"email"`
	Password string `gorm:"type:varchar(255);not null" json:"-"`

	NoHp               string        `gorm:"type:varchar(20)" json:"no_hp"`
	Institusi          string        `gorm:"type:varchar(150)" json:"institusi"`
	Nip                string        `gorm:"type:varchar(50)" json:"nip"`
	Jabatan            string        `gorm:"type:varchar(100)" json:"jabatan"`
	KapasitasBimbingan int           `gorm:"default:0" json:"kapasitas_bimbingan"`
	FotoProfil         string        `gorm:"type:varchar(255)" json:"foto_profil"`

	// Khusus role=mentor: bidang tempat mentor ini ditugaskan. Satu bidang bisa
	// memiliki banyak mentor (relasi one-to-many dari Bidang ke Mentor).
	BidangID *uint         `json:"bidang_id"`
	Bidang   *BidangMagang `gorm:"foreignKey:BidangID" json:"bidang,omitempty"`

	Role string `gorm:"type:enum('admin','mentor','peserta','pendaftar');not null;default:'pendaftar'" json:"role"`

	// StatusAkun: hak login. HANYA diubah manual oleh admin (blokir akun).
	StatusAkun string `gorm:"type:enum('aktif','nonaktif');default:'aktif'" json:"status_akun"`

	// StatusMagang: siklus magang peserta, diubah otomatis oleh scheduler.
	// 'selesai' => mode read-only: tetap bisa login & melihat sertifikat,
	// raport, dan riwayat presensi, tetapi tidak bisa presensi/ajukan izin.
	StatusMagang string `gorm:"type:enum('aktif','selesai');default:'aktif'" json:"status_magang"`

	// IsOnline: true jika user internal (admin/mentor/peserta) sedang aktif login
	IsOnline bool `gorm:"default:false" json:"is_online"`

	// Manajemen sesi, idle timeout & heartbeat status online pendaftar
	CurrentSessionID string     `gorm:"type:varchar(64)" json:"-"`
	SessionIssuedAt  *time.Time `json:"-"`
	LastActivityAt   *time.Time `gorm:"index" json:"last_activity_at,omitempty"`
	LastActiveAt     *time.Time `gorm:"index" json:"last_active_at,omitempty"`
	LastLoginAt      *time.Time `json:"last_login_at,omitempty"`
	LastLoginIP      string     `gorm:"type:varchar(45)" json:"last_login_ip,omitempty"`

	// Field untuk menyimpan email baru sementara saat proses ganti email
	EmailBaru         string     `gorm:"type:varchar(100)" json:"-"`
	OtpEmail          string     `gorm:"type:varchar(6)" json:"-"`
	OtpEmailExpiredAt *time.Time `json:"-"`
	OtpRequestedAt    *time.Time `json:"-"`
	OtpAttemptCount   int        `gorm:"default:0" json:"-"`

	// Field untuk reset password
	ResetPasswordToken       string     `gorm:"type:varchar(255)" json:"-"`
	ResetPasswordExpiredAt   *time.Time `json:"-"`
	ResetPasswordAttempt     int        `gorm:"default:0" json:"-"`
	ResetPasswordRequestedAt *time.Time `json:"-"`

	PasswordChangedAt *time.Time `json:"password_changed_at,omitempty"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (User) TableName() string {
	return "users"
}
