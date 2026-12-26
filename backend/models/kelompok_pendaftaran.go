package models

import "time"

// KelompokPendaftaran merepresentasikan satu pengajuan magang berkelompok (2-5 orang)
// yang dipimpin satu Ketua Tim. Setiap anggota tetap memiliki baris PendaftaranMagang
// masing-masing yang ditautkan ke kelompok ini agar seluruh modul manajemen berjalan per individu.
type KelompokPendaftaran struct {
	ID uint `gorm:"primaryKey" json:"id"`

	KodeTim     string `gorm:"type:varchar(30);uniqueIndex;not null" json:"kode_tim"`
	KetuaUserID uint   `gorm:"not null;index" json:"ketua_user_id"`
	KetuaUser   User   `gorm:"foreignKey:KetuaUserID" json:"ketua_user,omitempty"`

	KategoriPendaftar string `gorm:"type:enum('mahasiswa','siswa');not null" json:"kategori_pendaftar"`
	AsalInstitusi     string `gorm:"type:varchar(150)" json:"asal_institusi"`
	PosisiBidang      string `gorm:"type:varchar(100);not null" json:"posisi_bidang"`
	TanggalMulai      string `gorm:"type:date;not null" json:"tanggal_mulai"`
	TanggalSelesai    string `gorm:"type:date;not null" json:"tanggal_selesai"`
	JumlahAnggota     int    `gorm:"not null;default:2" json:"jumlah_anggota"`

	// Berkas kolektif yang diunggah 1 kali untuk seluruh tim
	FileSuratPengantar string `gorm:"type:varchar(255)" json:"file_surat_pengantar"`
	FileProposalMagang string `gorm:"type:varchar(255)" json:"file_proposal_magang"`

	StatusKelompok          string     `gorm:"type:enum('draft','menunggu','revisi','diterima','ditolak');default:'draft'" json:"status_kelompok"`
	CatatanAdmin            string     `gorm:"type:text" json:"catatan_admin"`
	DetailVerifikasi        string     `gorm:"type:text" json:"detail_verifikasi"`
	CatatanPeserta          string     `gorm:"type:text" json:"catatan_peserta"`
	RevisiDimintaPada       *time.Time `json:"revisi_diminta_pada"`
	BatasRevisiPada         *time.Time `json:"batas_revisi_pada"`
	PengingatRevisiTerakhir string     `gorm:"type:varchar(20)" json:"pengingat_revisi_terakhir"`
	DiterimaPada            *time.Time `json:"diterima_pada"`

	Anggota []PendaftaranMagang `gorm:"foreignKey:KelompokID" json:"anggota,omitempty"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (KelompokPendaftaran) TableName() string {
	return "kelompok_pendaftarans"
}
