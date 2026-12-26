package controllers

import "testing"

func TestHitungJarakMeterGPS(t *testing.T) {
	// Titik pusat kantor Diskominfo Ponorogo harus berjarak 0 meter
	jarakPusat := hitungJarakMeterGPS(diskominfoLat, diskominfoLng, diskominfoLat, diskominfoLng)
	if jarakPusat != 0 {
		t.Fatalf("expected 0 meter at office coordinates, got %d", jarakPusat)
	}

	// ~50 meter ke utara (masih di dalam toleransi 100 meter)
	jarakDekat := hitungJarakMeterGPS(diskominfoLat+0.00045, diskominfoLng, diskominfoLat, diskominfoLng)
	if jarakDekat <= 0 || jarakDekat > radiusToleransiMeter {
		t.Fatalf("expected distance inside tolerance (1..%d), got %d", radiusToleransiMeter, jarakDekat)
	}

	// ~500 meter ke timur (di luar toleransi 100 meter)
	jarakJauh := hitungJarakMeterGPS(diskominfoLat, diskominfoLng+0.0045, diskominfoLat, diskominfoLng)
	if jarakJauh <= radiusToleransiMeter {
		t.Fatalf("expected distance > %d meters, got %d", radiusToleransiMeter, jarakJauh)
	}
}

func TestParseKoordinatValid(t *testing.T) {
	if _, _, ok := parseKoordinatValid("", "111.46512"); ok {
		t.Fatal("expected empty latitude to be invalid")
	}
	if _, _, ok := parseKoordinatValid("NaN", "111.46512"); ok {
		t.Fatal("expected NaN to be invalid")
	}
	if _, _, ok := parseKoordinatValid("-95", "111.46512"); ok {
		t.Fatal("expected out-of-range latitude -95 to be invalid")
	}
	if _, _, ok := parseKoordinatValid("-7.86834", "181"); ok {
		t.Fatal("expected out-of-range longitude 181 to be invalid")
	}
	lat, lng, ok := parseKoordinatValid(" -7.86834 ", " 111.46512 ")
	if !ok || lat != -7.86834 || lng != 111.46512 {
		t.Fatalf("expected valid parsed coordinates, got lat=%v lng=%v ok=%v", lat, lng, ok)
	}
}
