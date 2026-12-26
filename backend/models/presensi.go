package models

import "time"

// Presensi menyimpan kehadiran harian peserta magang.
// Aturan: 1 baris = 1 peserta x 1 tanggal (dijaga unique index).
//
// Alur status:
//   - absen masuk <= jam_masuk + toleransi          -> "hadir"
//   - absen masuk >  jam_masuk + toleransi           -> "terlambat"
//     (tetap bisa absen sampai pukul 23:59 hari itu dan tercatat terlambat)
//   - tidak absen sampai hari berganti               -> "alfa" (dibuat sistem)
//   - izin/sakit hanya dibuat dari PengajuanIzin yang disetujui mentor
type Presensi struct {
	ID uint `gorm:"primaryKey" json:"id"`

	// Peserta = akun users dengan role "peserta"
	PesertaID uint `gorm:"not null;uniqueIndex:idx_presensi_peserta_tanggal" json:"peserta_id"`
	Peserta   User `gorm:"foreignKey:PesertaID" json:"peserta,omitempty"`

	// Snapshot pendaftaran (untuk rekap per bidang/institusi/periode)
	PendaftaranID *uint              `gorm:"index" json:"pendaftaran_id"`
	Pendaftaran   *PendaftaranMagang `gorm:"foreignKey:PendaftaranID" json:"pendaftaran,omitempty"`

	Tanggal string `gorm:"type:date;not null;uniqueIndex:idx_presensi_peserta_tanggal;index" json:"tanggal"` // YYYY-MM-DD

	JamMasuk  *string `gorm:"type:varchar(5)" json:"jam_masuk"`  // "HH:MM"
	JamPulang *string `gorm:"type:varchar(5)" json:"jam_pulang"` // "HH:MM"

	Status         string `gorm:"type:enum('hadir','terlambat','izin','sakit','alfa');not null;index" json:"status"`
	MenitTerlambat int    `gorm:"default:0" json:"menit_terlambat"`

	// Dikunci = hari sudah ditutup sistem, peserta tidak bisa mengisi/mengubah lagi
	Dikunci     bool       `gorm:"default:false" json:"dikunci"`
	DikunciPada *time.Time `json:"dikunci_pada"`

	Keterangan string `gorm:"type:text" json:"keterangan"`
	FotoMasuk  string `gorm:"type:varchar(255)" json:"foto_masuk"`
	FotoPulang string `gorm:"type:varchar(255)" json:"foto_pulang"`

	// Mode Kehadiran: "wfo" (di kantor), "wfh" (remote/mandiri), "dinas_luar" (lapangan)
	ModeKehadiran string `gorm:"type:enum('wfo','wfh','dinas_luar');default:'wfo'" json:"mode_kehadiran"`

	// Verifikasi mode kehadiran:
	// "terverifikasi" -> sesuai jadwal mentor, default WFO terverifikasi GPS, atau sudah disetujui mentor
	// "menunggu"      -> pengajuan darurat WFH/Dinas Luar di luar jadwal mentor (butuh ACC mentor)
	// "ditolak"       -> pengajuan darurat ditolak mentor
	StatusVerifikasiMode  string `gorm:"type:enum('terverifikasi','menunggu','ditolak');default:'terverifikasi';index" json:"status_verifikasi_mode"`
	AlasanDaruratMode     string `gorm:"type:text" json:"alasan_darurat_mode"`
	DijadwalkanOlehMentor bool   `gorm:"default:false" json:"dijadwalkan_oleh_mentor"`

	// Titik koordinat GPS & Jarak fisik terhadap kantor Diskominfo saat presensi
	Latitude   *string `gorm:"type:varchar(30)" json:"latitude"`
	Longitude  *string `gorm:"type:varchar(30)" json:"longitude"`
	JarakMeter *int    `json:"jarak_meter"`

	// Sumber pencatatan: "peserta" (absen sendiri), "mentor" (koreksi),
	// "sistem" (alfa otomatis / hasil persetujuan izin)
	Sumber        string `gorm:"type:enum('peserta','mentor','admin','sistem');default:'peserta'" json:"sumber"`
	DicatatOlehID *uint  `json:"dicatat_oleh_id"`
	DicatatOleh   *User  `gorm:"foreignKey:DicatatOlehID" json:"dicatat_oleh,omitempty"`

	// Referensi pengajuan izin bila status izin/sakit
	PengajuanIzinID *uint `json:"pengajuan_izin_id"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (Presensi) TableName() string {
	return "presensis"
}

// PenutupanPresensi mencatat tanggal yang sudah ditutup oleh sistem
// (alfa otomatis sudah dibuat). Dipakai agar proses penutupan idempoten
// dan murah: tidak perlu memindai ulang seluruh riwayat presensi.
type PenutupanPresensi struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	Tanggal    string    `gorm:"type:date;unique;not null" json:"tanggal"`
	HariKerja  bool      `gorm:"default:true" json:"hari_kerja"`
	JumlahAlfa int       `gorm:"default:0" json:"jumlah_alfa"`
	CreatedAt  time.Time `json:"created_at"`
}

func (PenutupanPresensi) TableName() string {
	return "penutupan_presensis"
}

// JadwalModeKerja menyimpan ketetapan jadwal mode kehadiran harian (WFO/WFH/Dinas Luar)
// yang diatur secara opsional oleh mentor pembimbing untuk peserta bimbingannya.
// Jika mentor tidak menetapkan jadwal untuk suatu tanggal, sistem memberlakukan WFO (default).
type JadwalModeKerja struct {
	ID uint `gorm:"primaryKey" json:"id"`

	PesertaID uint `gorm:"not null;uniqueIndex:idx_jadwal_mode_peserta_tgl" json:"peserta_id"`
	Peserta   User `gorm:"foreignKey:PesertaID" json:"peserta,omitempty"`

	MentorID uint `gorm:"not null;index" json:"mentor_id"`
	Mentor   User `gorm:"foreignKey:MentorID" json:"mentor,omitempty"`

	PendaftaranID *uint              `gorm:"index" json:"pendaftaran_id"`
	Pendaftaran   *PendaftaranMagang `gorm:"foreignKey:PendaftaranID" json:"pendaftaran,omitempty"`

	Tanggal       string `gorm:"type:date;not null;uniqueIndex:idx_jadwal_mode_peserta_tgl;index" json:"tanggal"` // YYYY-MM-DD
	ModeKehadiran string `gorm:"type:enum('wfo','wfh','dinas_luar');not null;default:'wfo'" json:"mode_kehadiran"`
	Catatan       string `gorm:"type:varchar(255)" json:"catatan"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (JadwalModeKerja) TableName() string {
	return "jadwal_mode_kerjas"
}