package utils

import (
	"strings"
	"time"

	"gorm.io/gorm"
)

// PesertaPresensi adalah data peserta yang wajib presensi.
//
// Sumber utama daftar peserta = tabel users (role "peserta", status_akun "aktif").
// Data pendaftaran dipakai sebagai pelengkap periode magang & kontak aktif.
type PesertaPresensi struct {
	PesertaID      uint       `json:"peserta_id"`
	Nama           string     `json:"nama"`
	EmailAkun      string     `json:"email_akun"`
	EmailAktif     string     `json:"email_aktif"`
	PendaftaranID  *uint      `json:"pendaftaran_id"`
	Kategori       string     `json:"kategori_pendaftar"`
	Bidang         string     `json:"posisi_bidang"`
	Institusi      string     `json:"institusi"`
	FotoProfil     string     `json:"foto_profil"`
	FotoPeserta    string     `json:"foto_peserta"`
	TanggalMulai   *string    `json:"tanggal_mulai"`
	TanggalSelesai   *string    `json:"tanggal_selesai"`
	DiterimaPada     *time.Time `json:"diterima_pada"`
	MentorID         *uint      `json:"mentor_id"`
	KelompokID       *uint      `json:"kelompok_id"`
	KodeTim          string     `json:"kode_tim"`
	PeranKelompok    string     `json:"peran_kelompok"`
	UrutanAnggota    int        `json:"urutan_anggota"`
	JumlahAnggotaTim int        `json:"jumlah_anggota_tim"`
}

const queryPesertaPresensi = `
SELECT
	u.id   AS peserta_id,
	u.nama AS nama,
	u.email AS email_akun,
	COALESCE(NULLIF(p.email, ''), u.email) AS email_aktif,
	p.id   AS pendaftaran_id,
	COALESCE(p.kategori_pendaftar, '') AS kategori,
	COALESCE(p.posisi_bidang, '')      AS bidang,
	COALESCE(NULLIF(p.asal_kampus, ''), p.asal_sekolah, u.institusi, '') AS institusi,
	COALESCE(u.foto_profil, '')   AS foto_profil,
	COALESCE(p.file_pas_foto, '') AS foto_peserta,
	p.tanggal_mulai,
	p.tanggal_selesai,
	p.diterima_pada,
	p.mentor_id,
	p.kelompok_id,
	COALESCE(k.kode_tim, '')       AS kode_tim,
	COALESCE(p.peran_kelompok, '') AS peran_kelompok,
	COALESCE(p.urutan_anggota, 0)  AS urutan_anggota,
	COALESCE(k.jumlah_anggota, 0)  AS jumlah_anggota_tim
FROM users u
LEFT JOIN pendaftaran_magangs p
	ON p.id = (
		SELECT p2.id FROM pendaftaran_magangs p2
		WHERE p2.user_id = u.id
		ORDER BY p2.id DESC LIMIT 1
	)
LEFT JOIN kelompok_pendaftarans k ON k.id = p.kelompok_id
WHERE u.role = 'peserta' AND u.status_akun = 'aktif' AND u.status_magang = 'aktif'
`

const queryPesertaTermasukAlumni = `
SELECT
	u.id   AS peserta_id,
	u.nama AS nama,
	u.email AS email_akun,
	COALESCE(NULLIF(p.email, ''), u.email) AS email_aktif,
	p.id   AS pendaftaran_id,
	COALESCE(p.kategori_pendaftar, '') AS kategori,
	COALESCE(p.posisi_bidang, '')      AS bidang,
	COALESCE(NULLIF(p.asal_kampus, ''), p.asal_sekolah, u.institusi, '') AS institusi,
	COALESCE(u.foto_profil, '')   AS foto_profil,
	COALESCE(p.file_pas_foto, '') AS foto_peserta,
	p.tanggal_mulai,
	p.tanggal_selesai,
	p.diterima_pada,
	p.mentor_id,
	p.kelompok_id,
	COALESCE(k.kode_tim, '')       AS kode_tim,
	COALESCE(p.peran_kelompok, '') AS peran_kelompok,
	COALESCE(p.urutan_anggota, 0)  AS urutan_anggota,
	COALESCE(k.jumlah_anggota, 0)  AS jumlah_anggota_tim
FROM users u
LEFT JOIN pendaftaran_magangs p
	ON p.id = (
		SELECT p2.id FROM pendaftaran_magangs p2
		WHERE p2.user_id = u.id
		ORDER BY p2.id DESC LIMIT 1
	)
LEFT JOIN kelompok_pendaftarans k ON k.id = p.kelompok_id
WHERE u.role = 'peserta' AND u.status_akun = 'aktif'
`

// AmbilPesertaPresensi mengembalikan peserta yang MASIH aktif magang
// (wajib presensi hari ini).
func AmbilPesertaPresensi(db *gorm.DB) ([]PesertaPresensi, error) {
	var hasil []PesertaPresensi
	err := db.Raw(queryPesertaPresensi).Scan(&hasil).Error
	return hasil, err
}

// AmbilPesertaPresensiTermasukAlumni dipakai untuk rekap/riwayat periode lampau.
func AmbilPesertaPresensiTermasukAlumni(db *gorm.DB) ([]PesertaPresensi, error) {
	var hasil []PesertaPresensi
	err := db.Raw(queryPesertaTermasukAlumni).Scan(&hasil).Error
	return hasil, err
}

// WajibPresensiPada mengecek apakah peserta ini wajib presensi pada tanggal tertentu.
// Memastikan peserta tidak pernah dianggap wajib presensi sebelum tanggal efektif masuk
// maupun pada/sebelum hari pendaftaran resminya diterima (bila diterima_pada tercatat).
func (p PesertaPresensi) WajibPresensiPada(tanggal string) bool {
	mulai := ""
	if p.TanggalMulai != nil {
		mulai = *p.TanggalMulai
	}
	mulaiEfektif := TanggalEfektifMulai(mulai, p.DiterimaPada)
	if mulaiEfektif != "" && tanggal < mulaiEfektif {
		return false
	}
	if p.TanggalSelesai != nil && *p.TanggalSelesai != "" && tanggal > normalisasiTanggal(*p.TanggalSelesai) {
		return false
	}
	return true
}

func normalisasiTanggal(s string) string {
	if len(s) >= 10 {
		return s[:10]
	}
	return s
}

// EmailAktifPeserta mengembalikan email aktif peserta untuk pengiriman notifikasi.
func EmailAktifPeserta(db *gorm.DB, pesertaID uint) string {
	var email string
	db.Raw(`
		SELECT COALESCE(NULLIF(p.email, ''), u.email)
		FROM users u
		LEFT JOIN pendaftaran_magangs p ON p.user_id = u.id
		WHERE u.id = ?
		ORDER BY p.id DESC LIMIT 1
	`, pesertaID).Scan(&email)
	return email
}

// FilterPendaftaranAktifSQL adalah klausa SQL terstandar untuk memastikan pendaftaran
// yang diterima masih aktif (masa magang belum berakhir, akun aktif, belum alumni).
// Memerlukan alias tabel pendaftaran_magangs = `p` dan users = `u`.
const FilterPendaftaranAktifSQL = "(p.tanggal_selesai IS NULL OR DATE(p.tanggal_selesai) >= ?) AND (u.id IS NULL OR (u.status_akun = 'aktif' AND u.status_magang != 'selesai'))"

// StatusMagangEfektif mengembalikan "selesai" bila peserta berstatus alumni, akun nonaktif,
// atau tanggal selesai magang sudah lewat dari hariIni (YYYY-MM-DD WIB).
func StatusMagangEfektif(tanggalSelesai, statusAkun, statusMagang, hariIni string) string {
	if statusMagang == "selesai" {
		return "selesai"
	}
	if statusAkun != "" && statusAkun != "aktif" {
		return "selesai"
	}
	selesai := normalisasiTanggal(strings.TrimSpace(tanggalSelesai))
	if selesai != "" && hariIni != "" && selesai < hariIni {
		return "selesai"
	}
	return "aktif"
}

// HitungKursiBidangAktif menghitung jumlah pendaftar diterima yang masih aktif
// menempati kuota suatu bidang (tidak menghitung alumni yang sudah selesai/nonaktif).
func HitungKursiBidangAktif(db *gorm.DB, namaBidang string, excludePendaftaranID uint) int64 {
	var count int64
	hariIni := TanggalHariIni()
	q := db.Table("pendaftaran_magangs p").
		Joins("LEFT JOIN users u ON u.id = p.user_id").
		Where("p.posisi_bidang = ? AND p.status_pendaftaran = 'diterima'", namaBidang).
		Where(FilterPendaftaranAktifSQL, hariIni)
	if excludePendaftaranID > 0 {
		q = q.Where("p.id != ?", excludePendaftaranID)
	}
	q.Count(&count)
	return count
}

// HitungKursiBidangAntrean menghitung jumlah calon peserta berstatus 'menunggu' atau 'revisi'
// yang sedang mem-booking kursi suatu bidang (tidak termasuk 'draft' maupun 'ditolak').
func HitungKursiBidangAntrean(db *gorm.DB, namaBidang string, excludeKelompokID uint, excludePendaftaranID uint) int64 {
	var count int64
	q := db.Table("pendaftaran_magangs p").
		Where("p.posisi_bidang = ? AND p.status_pendaftaran IN ('menunggu', 'revisi')", namaBidang)
	if excludeKelompokID > 0 {
		q = q.Where("(p.kelompok_id IS NULL OR p.kelompok_id != ?)", excludeKelompokID)
	}
	if excludePendaftaranID > 0 {
		q = q.Where("p.id != ?", excludePendaftaranID)
	}
	q.Count(&count)
	return count
}

// HitungKursiBidangTerpesan menghitung seluruh kursi bidang yang sedang terpakai/terpesan
// ('diterima' aktif + 'menunggu' + 'revisi'), tidak termasuk 'draft', 'ditolak', maupun alumni.
func HitungKursiBidangTerpesan(db *gorm.DB, namaBidang string, excludeKelompokID uint, excludePendaftaranID uint) int64 {
	var count int64
	hariIni := TanggalHariIni()
	q := db.Table("pendaftaran_magangs p").
		Joins("LEFT JOIN users u ON u.id = p.user_id").
		Where("p.posisi_bidang = ?", namaBidang).
		Where("(p.status_pendaftaran IN ('menunggu', 'revisi') OR (p.status_pendaftaran = 'diterima' AND "+FilterPendaftaranAktifSQL+"))", hariIni)
	if excludeKelompokID > 0 {
		q = q.Where("(p.kelompok_id IS NULL OR p.kelompok_id != ?)", excludeKelompokID)
	}
	if excludePendaftaranID > 0 {
		q = q.Where("p.id != ?", excludePendaftaranID)
	}
	q.Count(&count)
	return count
}
