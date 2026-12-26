package utils

import (
	"testing"
	"time"

	"sim-magang-backend/models"
)

func TestValidatePeriodeMagangJeda7Hari(t *testing.T) {
	hariIniStr := TanggalHariIni()
	hariIni, _ := ParseTanggal(hariIniStr)

	besok := hariIni.AddDate(0, 0, 1).Format("2006-01-02")
	enamHari := hariIni.AddDate(0, 0, 6).Format("2006-01-02")
	tujuhHari := hariIni.AddDate(0, 0, 7).Format("2006-01-02")
	selesaiPendek := hariIni.AddDate(0, 0, 35).Format("2006-01-02")  // 29 hari inklusif
	selesaiValid := hariIni.AddDate(0, 0, 36).Format("2006-01-02")   // 30 hari inklusif

	if _, _, err := ValidatePeriodeMagang(besok, selesaiValid, true); err == nil {
		t.Fatalf("expected H+1 start date to be rejected for new registration")
	}
	if _, _, err := ValidatePeriodeMagang(enamHari, selesaiValid, true); err == nil {
		t.Fatalf("expected H+6 start date to be rejected for new registration")
	}
	if _, _, err := ValidatePeriodeMagang(tujuhHari, selesaiPendek, true); err == nil {
		t.Fatalf("expected duration < 30 days to be rejected")
	}

	gotMulai, gotSelesai, err := ValidatePeriodeMagang(tujuhHari, selesaiValid, true)
	if err != nil {
		t.Fatalf("expected H+7 with 30 days to pass, got error: %v", err)
	}
	if gotMulai != tujuhHari || gotSelesai != selesaiValid {
		t.Fatalf("unexpected normalized dates: %s .. %s", gotMulai, gotSelesai)
	}
}

func TestValidatePeriodePenerimaanDanHariKerjaBerikutnya(t *testing.T) {
	kal := &KalenderKerja{
		JamKerja: map[string]models.JamKerja{
			"senin":  {Hari: "senin", IsAktif: true},
			"selasa": {Hari: "selasa", IsAktif: true},
			"rabu":   {Hari: "rabu", IsAktif: true},
			"kamis":  {Hari: "kamis", IsAktif: true},
			"jumat":  {Hari: "jumat", IsAktif: true},
		},
		Libur: map[string]models.HariLibur{
			"2026-12-14": {Tanggal: "2026-12-14", Nama: "Cuti Bersama Contoh"},
		},
	}

	// ACC pada Jumat 2026-12-11 -> Sabtu 12 & Minggu 13 akhir pekan, Senin 14 libur -> Selasa 2026-12-15
	if got := kal.HariKerjaBerikutnya("2026-12-11"); got != "2026-12-15" {
		t.Fatalf("expected next working day after Fri+holiday to be 2026-12-15, got %s", got)
	}

	// Sebelum minTanggalMulai (2026-12-15) harus ditolak
	if _, _, err := ValidatePeriodePenerimaan("2026-12-12", "2027-01-07", "2026-12-15"); err == nil {
		t.Fatalf("expected start date before next working day to fail")
	}

	// Sisa durasi < 30 hari saat ACC tetap diperbolehkan selama selesai > mulai (menghormati surat pengantar)
	gotMulai, gotSelesai, err := ValidatePeriodePenerimaan("2026-12-15", "2027-01-07", "2026-12-15")
	if err != nil {
		t.Fatalf("expected valid acceptance with adjusted start and original letter end date, got %v", err)
	}
	if gotMulai != "2026-12-15" || gotSelesai != "2027-01-07" {
		t.Fatalf("got %s .. %s", gotMulai, gotSelesai)
	}

	// Periode sudah berakhir (selesai <= mulai) harus ditolak
	if _, _, err := ValidatePeriodePenerimaan("2026-12-15", "2026-12-15", "2026-12-15"); err == nil {
		t.Fatalf("expected end date <= start date to fail")
	}
}

func TestTanggalEfektifMulaiDanWajibPresensiPada(t *testing.T) {
	diterima := time.Date(2026, 12, 12, 14, 0, 0, 0, WIB())
	mulai := "2026-12-07"
	selesai := "2027-01-07"

	if eff := TanggalEfektifMulai(mulai, &diterima); eff != "2026-12-13" {
		t.Fatalf("expected effective start 2026-12-13, got %s", eff)
	}

	p := PesertaPresensi{
		TanggalMulai:   &mulai,
		TanggalSelesai: &selesai,
		DiterimaPada:   &diterima,
	}

	if p.WajibPresensiPada("2026-12-08") {
		t.Fatalf("should NOT be required to attend before acceptance date")
	}
	if p.WajibPresensiPada("2026-12-12") {
		t.Fatalf("should NOT be required to attend on acceptance day itself")
	}
	if !p.WajibPresensiPada("2026-12-13") {
		t.Fatalf("expected attendance obligation starting 2026-12-13")
	}
}

func TestStatusMagangEfektif(t *testing.T) {
	hariIni := "2026-12-06"
	if got := StatusMagangEfektif("2026-12-20", "aktif", "aktif", hariIni); got != "aktif" {
		t.Fatalf("expected aktif, got %s", got)
	}
	if got := StatusMagangEfektif("2026-12-05T00:00:00Z", "aktif", "aktif", hariIni); got != "selesai" {
		t.Fatalf("expected selesai when tanggal_selesai passed, got %s", got)
	}
	if got := StatusMagangEfektif("2026-12-20", "aktif", "selesai", hariIni); got != "selesai" {
		t.Fatalf("expected selesai when status_magang=selesai (early cert), got %s", got)
	}
	if got := StatusMagangEfektif("2026-12-20", "nonaktif", "aktif", hariIni); got != "selesai" {
		t.Fatalf("expected selesai when status_akun=nonaktif, got %s", got)
	}
}
