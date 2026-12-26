package utils

import (
	"errors"
	"fmt"
	"math"
	"strings"
	"time"
)

const (
	// MinUsiaPendaftarTahun adalah batas usia minimal pendaftar magang.
	MinUsiaPendaftarTahun = 15
	// MinDurasiMagangHari adalah batas minimal masa magang inklusif (1 bulan = 30 hari kalender).
	MinDurasiMagangHari = 30
	// MinJedaMulaiMagangHari adalah jeda minimal tanggal mulai dari hari pendaftaran
	// agar admin memiliki waktu peninjauan dan penerbitan surat balasan.
	MinJedaMulaiMagangHari = 7
	// MaxHariRevisiPendaftaran adalah batas maksimal peserta mengirim ulang berkas revisi (2 minggu).
	MaxHariRevisiPendaftaran = 14
)

var bulanIndoWIB = [...]string{
	"Januari", "Februari", "Maret", "April", "Mei", "Juni",
	"Juli", "Agustus", "September", "Oktober", "November", "Desember",
}

// ValidateTanggalLahir memvalidasi format YYYY-MM-DD, mencegah tanggal di masa depan,
// dan memastikan usia pendaftar minimal 15 tahun berdasarkan waktu WIB.
func ValidateTanggalLahir(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if len(trimmed) > 10 && strings.Contains(trimmed, "T") {
		trimmed = strings.Split(trimmed, "T")[0]
	}
	if trimmed == "" {
		return "", errors.New("tanggal lahir wajib diisi")
	}

	tglLahir, err := ParseTanggal(trimmed)
	if err != nil {
		return "", errors.New("format tanggal lahir tidak valid (gunakan YYYY-MM-DD)")
	}

	hariIni, _ := ParseTanggal(TanggalHariIni())
	if tglLahir.After(hariIni) {
		return "", errors.New("tanggal lahir tidak boleh di masa depan")
	}

	nowY, nowM, nowD := hariIni.Date()
	birthY, birthM, birthD := tglLahir.Date()
	usia := nowY - birthY
	if nowM < birthM || (nowM == birthM && nowD < birthD) {
		usia--
	}
	if usia < MinUsiaPendaftarTahun {
		return "", fmt.Errorf("usia minimal pendaftar adalah %d tahun", MinUsiaPendaftarTahun)
	}

	return trimmed, nil
}

func parseTanggalInput(raw string) (string, time.Time, error) {
	str := strings.TrimSpace(raw)
	if len(str) > 10 && strings.Contains(str, "T") {
		str = strings.Split(str, "T")[0]
	}
	t, err := ParseTanggal(str)
	if err != nil {
		return "", time.Time{}, err
	}
	return str, t, nil
}

// ValidatePeriodeMagang memvalidasi format YYYY-MM-DD, tanggal mulai minimal H+7
// dari hari pendaftaran (jika cekJedaMinimalDaftar bernilai true), tanggal selesai
// setelah tanggal mulai, dan durasi masa magang minimal 1 bulan (30 hari kalender inklusif).
func ValidatePeriodeMagang(mulaiRaw, selesaiRaw string, cekJedaMinimalDaftar bool) (string, string, error) {
	mulaiStr, tglMulai, err := parseTanggalInput(mulaiRaw)
	if err != nil {
		return "", "", errors.New("format tanggal mulai magang tidak valid")
	}
	selesaiStr, tglSelesai, err := parseTanggalInput(selesaiRaw)
	if err != nil {
		return "", "", errors.New("format tanggal selesai magang tidak valid")
	}

	if cekJedaMinimalDaftar {
		hariIni, _ := ParseTanggal(TanggalHariIni())
		minMulai := hariIni.AddDate(0, 0, MinJedaMulaiMagangHari)
		if tglMulai.Before(minMulai) {
			return "", "", fmt.Errorf(
				"tanggal mulai magang minimal %d hari setelah mendaftar (paling cepat %d %s %d) agar tersedia waktu verifikasi admin",
				MinJedaMulaiMagangHari, minMulai.Day(), bulanIndoWIB[int(minMulai.Month())-1], minMulai.Year(),
			)
		}
	}

	if !tglSelesai.After(tglMulai) {
		return "", "", errors.New("tanggal selesai magang harus setelah tanggal mulai")
	}

	durasiHari := int(math.Round(tglSelesai.Sub(tglMulai).Hours()/24)) + 1
	if durasiHari < MinDurasiMagangHari {
		return "", "", fmt.Errorf("masa magang minimal 1 bulan (%d hari kalender)", MinDurasiMagangHari)
	}

	return mulaiStr, selesaiStr, nil
}

// ValidatePeriodePenerimaan memvalidasi jadwal final saat admin menerima pendaftar.
// Tanggal mulai harus >= minTanggalMulaiRaw (hari kerja berikutnya), sedangkan tanggal
// selesai cukup setelah tanggal mulai agar tanggal surat pengantar kampus tetap dihormati
// meski sisa durasinya berkurang akibat jadwal mulai bergeser.
func ValidatePeriodePenerimaan(mulaiRaw, selesaiRaw, minTanggalMulaiRaw string) (string, string, error) {
	mulaiStr, tglMulai, err := parseTanggalInput(mulaiRaw)
	if err != nil {
		return "", "", errors.New("format tanggal mulai magang tidak valid")
	}
	selesaiStr, tglSelesai, err := parseTanggalInput(selesaiRaw)
	if err != nil {
		return "", "", errors.New("format tanggal selesai magang tidak valid")
	}

	if minMulaiTrim := strings.TrimSpace(minTanggalMulaiRaw); minMulaiTrim != "" {
		_, minTgl, errMin := parseTanggalInput(minMulaiTrim)
		if errMin == nil && tglMulai.Before(minTgl) {
			return "", "", fmt.Errorf(
				"tanggal mulai magang paling cepat pada hari kerja berikutnya (%d %s %d)",
				minTgl.Day(), bulanIndoWIB[int(minTgl.Month())-1], minTgl.Year(),
			)
		}
	}

	if !tglSelesai.After(tglMulai) {
		return "", "", errors.New("tanggal selesai magang harus setelah tanggal mulai; sesuaikan tanggal selesai atau tolak pendaftaran jika periode telah berakhir")
	}

	return mulaiStr, selesaiStr, nil
}

// TanggalEfektifMulai mengembalikan tanggal mulai efektif peserta (YYYY-MM-DD) yang
// tidak mendahului keesokan hari setelah resmi diterima apabila diterima_pada tersedia.
func TanggalEfektifMulai(mulaiRaw string, diterimaPada *time.Time) string {
	mulaiStr := strings.TrimSpace(mulaiRaw)
	if len(mulaiStr) >= 10 {
		mulaiStr = mulaiStr[:10]
	}
	if diterimaPada == nil || diterimaPada.IsZero() {
		return mulaiStr
	}
	besokDiterima := diterimaPada.In(WIB()).AddDate(0, 0, 1).Format("2006-01-02")
	if mulaiStr == "" || besokDiterima > mulaiStr {
		return besokDiterima
	}
	return mulaiStr
}

// HitungBatasRevisi menentukan tenggat akhir perbaikan berkas pendaftaran:
// maksimal 14 hari kalender sejak permintaan revisi (pukul 23:59:59 WIB),
// dan dipersingkat hingga tanggal mulai magang jika jadwal mulai kurang dari 14 hari lagi
// (dengan batas minimum akhir hari ini agar peserta tetap sempat mengunggah perbaikan).
func HitungBatasRevisi(sekarang time.Time, tanggalMulaiRaw string) time.Time {
	wibNow := sekarang.In(WIB())
	akhirHariIni := time.Date(wibNow.Year(), wibNow.Month(), wibNow.Day(), 23, 59, 59, 0, WIB())
	batas := time.Date(wibNow.Year(), wibNow.Month(), wibNow.Day()+MaxHariRevisiPendaftaran, 23, 59, 59, 0, WIB())

	mulaiTrim := strings.TrimSpace(tanggalMulaiRaw)
	if len(mulaiTrim) >= 10 {
		mulaiTrim = mulaiTrim[:10]
	}
	if tglMulai, err := ParseTanggal(mulaiTrim); err == nil {
		batasMulai := time.Date(tglMulai.Year(), tglMulai.Month(), tglMulai.Day(), 23, 59, 59, 0, WIB())
		if batasMulai.Before(batas) {
			if batasMulai.Before(akhirHariIni) {
				batas = akhirHariIni
			} else {
				batas = batasMulai
			}
		}
	}

	return batas
}

// SisaHariKalenderWIB menghitung selisih hari kalender antara tanggal sekarang dan target di zona WIB.
func SisaHariKalenderWIB(sekarang, target time.Time) int {
	nowWIB := sekarang.In(WIB())
	targetWIB := target.In(WIB())
	nowDay := time.Date(nowWIB.Year(), nowWIB.Month(), nowWIB.Day(), 0, 0, 0, 0, WIB())
	targetDay := time.Date(targetWIB.Year(), targetWIB.Month(), targetWIB.Day(), 0, 0, 0, 0, WIB())
	return int(math.Round(targetDay.Sub(nowDay).Hours() / 24))
}

// FormatTanggalWaktuWIB memformat waktu menjadi e.g. "20 Desember 2026, pukul 23:59 WIB".
func FormatTanggalWaktuWIB(t time.Time) string {
	tw := t.In(WIB())
	return fmt.Sprintf("%d %s %d, pukul %02d:%02d WIB", tw.Day(), bulanIndoWIB[int(tw.Month())-1], tw.Year(), tw.Hour(), tw.Minute())
}
