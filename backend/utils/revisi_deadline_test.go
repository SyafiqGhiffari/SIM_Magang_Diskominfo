package utils

import (
	"testing"
	"time"
)

func TestHitungBatasRevisi(t *testing.T) {
	wib := WIB()
	sekarang := time.Date(2026, 12, 6, 10, 30, 0, 0, wib)

	tests := []struct {
		name         string
		tanggalMulai string
		wantYear     int
		wantMonth    time.Month
		wantDay      int
	}{
		{
			name:         "default 14 hari ketika tanggal mulai jauh",
			tanggalMulai: "2027-01-15",
			wantYear:     2026,
			wantMonth:    time.December,
			wantDay:      20,
		},
		{
			name:         "default 14 hari ketika tanggal mulai kosong",
			tanggalMulai: "",
			wantYear:     2026,
			wantMonth:    time.December,
			wantDay:      20,
		},
		{
			name:         "dipersingkat ke tanggal mulai jika kurang dari 14 hari",
			tanggalMulai: "2026-12-12",
			wantYear:     2026,
			wantMonth:    time.December,
			wantDay:      12,
		},
		{
			name:         "minimal akhir hari ini jika tanggal mulai sudah lewat",
			tanggalMulai: "2026-12-04T00:00:00Z",
			wantYear:     2026,
			wantMonth:    time.December,
			wantDay:      6,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := HitungBatasRevisi(sekarang, tc.tanggalMulai)
			if got.Year() != tc.wantYear || got.Month() != tc.wantMonth || got.Day() != tc.wantDay {
				t.Fatalf("got date %s, want %04d-%02d-%02d", got.Format("2006-01-02"), tc.wantYear, tc.wantMonth, tc.wantDay)
			}
			if got.Hour() != 23 || got.Minute() != 59 || got.Second() != 59 {
				t.Fatalf("got time %02d:%02d:%02d, want 23:59:59", got.Hour(), got.Minute(), got.Second())
			}
		})
	}
}

func TestSisaHariKalenderWIBDanFormat(t *testing.T) {
	wib := WIB()
	batas := time.Date(2026, 12, 20, 23, 59, 59, 0, wib)

	if got := SisaHariKalenderWIB(time.Date(2026, 12, 17, 8, 5, 0, 0, wib), batas); got != 3 {
		t.Fatalf("H-3 check: got %d, want 3", got)
	}
	if got := SisaHariKalenderWIB(time.Date(2026, 12, 19, 19, 45, 0, 0, wib), batas); got != 1 {
		t.Fatalf("H-1 check: got %d, want 1", got)
	}
	if got := SisaHariKalenderWIB(time.Date(2026, 12, 20, 9, 0, 0, 0, wib), batas); got != 0 {
		t.Fatalf("same-day check: got %d, want 0", got)
	}
	if formatted := FormatTanggalWaktuWIB(batas); formatted != "20 Desember 2026, pukul 23:59 WIB" {
		t.Fatalf("unexpected format: %q", formatted)
	}
}
