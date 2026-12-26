package models

import "time"

type PendaftaranMagang struct {
	ID uint `gorm:"primaryKey" json:"id"`

	// UserID bersifat nullable selama anggota tim berstatus draft/menunggu/revisi/ditolak,
	// dan otomatis diisi ketika tim diterima dan akun peserta dibuatkan.
	UserID *uint `gorm:"index" json:"user_id"`
	User   User  `gorm:"foreignKey:UserID" json:"user,omitempty"`

	// Relasi opsional bila pendaftaran merupakan bagian dari pengajuan berkelompok
	KelompokID    *uint                `gorm:"index" json:"kelompok_id"`
	Kelompok      *KelompokPendaftaran `gorm:"foreignKey:KelompokID" json:"kelompok,omitempty"`
	PeranKelompok string               `gorm:"type:enum('individu','ketua','anggota');default:'individu'" json:"peran_kelompok"`
	UrutanAnggota int                  `gorm:"default:1" json:"urutan_anggota"`

	KategoriPendaftar string `gorm:"type:enum('mahasiswa','siswa');not null" json:"kategori_pendaftar"`

	// Data Diri
	NamaLengkap   string `gorm:"type:varchar(150);not null" json:"nama_lengkap"`
	Email         string `gorm:"type:varchar(100);not null" json:"email"`
	NomorHP       string `gorm:"type:varchar(20);not null" json:"nomor_hp"`
	AlamatLengkap string `gorm:"type:text;not null" json:"alamat_lengkap"`
	TempatLahir   string `gorm:"type:varchar(100);not null" json:"tempat_lahir"`
	TanggalLahir  string `gorm:"type:date;not null" json:"tanggal_lahir"`
	JenisKelamin  string `gorm:"type:varchar(20);not null" json:"jenis_kelamin"`

	// Data Pendidikan — Mahasiswa
	NpmNim       string `gorm:"type:varchar(50)" json:"npm_nim"`
	AsalKampus   string `gorm:"type:varchar(150)" json:"asal_kampus"`
	Fakultas     string `gorm:"type:varchar(100)" json:"fakultas"`
	ProgramStudi string `gorm:"type:varchar(100)" json:"program_studi"`
	Semester     string `gorm:"type:varchar(10)" json:"semester"`

	// Data Pendidikan — Siswa
	Nisn           string `gorm:"type:varchar(30)" json:"nisn"`
	AsalSekolah    string `gorm:"type:varchar(150)" json:"asal_sekolah"`
	Kelas          string `gorm:"type:varchar(30)" json:"kelas"`
	JurusanSekolah string `gorm:"type:varchar(100)" json:"jurusan_sekolah"`

	// Data Magang
	PosisiBidang   string `gorm:"type:varchar(100);not null" json:"posisi_bidang"`
	TanggalMulai   string `gorm:"type:date;not null" json:"tanggal_mulai"`
	TanggalSelesai string `gorm:"type:date;not null" json:"tanggal_selesai"`

	// Dokumen Upload
	FileCV             string `gorm:"type:varchar(255)" json:"file_cv"`
	FileSuratPengantar string `gorm:"type:varchar(255);not null" json:"file_surat_pengantar"`
	FileTranskrip      string `gorm:"type:varchar(255)" json:"file_transkrip"`
	FilePortofolio     string `gorm:"type:varchar(255)" json:"file_portofolio"`
	FilePasFoto        string `gorm:"type:varchar(255);not null" json:"file_pas_foto"`
	FileProposalMagang string `gorm:"type:varchar(255)" json:"file_proposal_magang"`

	// Laporan Akhir & Portofolio Proyek Magang
	FileLaporanAkhir     string     `gorm:"type:varchar(255)" json:"file_laporan_akhir"`
	JudulLaporanAkhir    string     `gorm:"type:varchar(255)" json:"judul_laporan_akhir"`
	LinkProyek           string     `gorm:"type:varchar(255)" json:"link_proyek"`
	CatatanLaporanAkhir  string     `gorm:"type:text" json:"catatan_laporan_akhir"`
	TanggalUploadLaporan *time.Time `json:"tanggal_upload_laporan"`
	StatusLaporanAkhir   string     `gorm:"type:varchar(30);default:'menunggu_review'" json:"status_laporan_akhir"`
	CatatanMentorLaporan string     `gorm:"type:text" json:"catatan_mentor_laporan"`

	StatusPendaftaran       string     `gorm:"type:enum('draft','menunggu','revisi','diterima','ditolak');default:'menunggu'" json:"status_pendaftaran"`
	CatatanAdmin            string     `gorm:"type:text" json:"catatan_admin"`
	DetailVerifikasi        string     `gorm:"type:text" json:"detail_verifikasi"`
	CatatanPeserta          string     `gorm:"type:text" json:"catatan_peserta"`
	RevisiDimintaPada       *time.Time `json:"revisi_diminta_pada"`
	BatasRevisiPada         *time.Time `json:"batas_revisi_pada"`
	PengingatRevisiTerakhir string     `gorm:"type:varchar(20)" json:"pengingat_revisi_terakhir"`
	DiterimaPada            *time.Time `json:"diterima_pada"`
	MinTanggalMulaiEfektif  string     `gorm:"-" json:"min_tanggal_mulai_efektif,omitempty"`

	// Relasi ke surat penerimaan yang sudah diterbitkan admin (nil = belum ada).
	// Menggantikan field lama `SuratPenerimaan string` yang hanya menyimpan
	// path file yang sebenarnya tidak pernah dibuat.
	SuratPenerimaanID *uint            `json:"surat_penerimaan_id"`
	SuratPenerimaan   *SuratPenerimaan `gorm:"foreignKey:SuratPenerimaanID" json:"surat_penerimaan,omitempty"`

	// Mentor yang ditugaskan admin untuk membimbing peserta ini secara spesifik.
	// Harus berasal dari mentor yang bidangnya sama dengan PosisiBidang peserta.
	MentorID *uint `json:"mentor_id"`
	Mentor   *User `gorm:"foreignKey:MentorID" json:"mentor,omitempty"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (PendaftaranMagang) TableName() string {
	return "pendaftaran_magangs"
}

// GetUserID mengembalikan ID user pemilik pendaftaran atau 0 bila akun belum dibuat.
func (p PendaftaranMagang) GetUserID() uint {
	if p.UserID == nil {
		return 0
	}
	return *p.UserID
}