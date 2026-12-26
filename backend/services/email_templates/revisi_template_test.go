package emailtemplates

import (
	"strings"
	"testing"
)

func TestTemplateStatusPendaftaranDenganBatas(t *testing.T) {
	revisiHTML := TemplateStatusPendaftaranDenganBatas(
		"Budi Santoso",
		"revisi",
		"Curriculum Vitae (CV): Format belum PDF",
		"20 Desember 2026, pukul 23:59 WIB",
	)
	for _, want := range []string{
		"Budi Santoso",
		"20 Desember 2026, pukul 23:59 WIB",
		"14 hari kalender",
		"ditolak secara otomatis",
		"H-3",
		"H-1",
		"Curriculum Vitae (CV): Format belum PDF",
	} {
		if !strings.Contains(revisiHTML, want) {
			t.Fatalf("expected revisi email to contain %q", want)
		}
	}

	ditolakHTML := TemplateStatusPendaftaranDenganBatas(
		"Ani <Test>",
		"ditolak",
		"Kuota penuh",
		"20 Desember 2026, pukul 23:59 WIB",
	)
	if strings.Contains(ditolakHTML, "Batas Waktu Perbaikan Berkas") {
		t.Fatalf("did not expect revision deadline block in ditolak email")
	}
	if !strings.Contains(ditolakHTML, "Ani &lt;Test&gt;") {
		t.Fatalf("expected HTML-escaped applicant name")
	}
}

func TestTemplatePengingatRevisiDokumen(t *testing.T) {
	if got := SubjectPengingatRevisiDokumen(3); !strings.Contains(got, "H-3") {
		t.Fatalf("unexpected H-3 subject: %q", got)
	}
	if got := SubjectPengingatRevisiDokumen(1); !strings.Contains(got, "H-1") {
		t.Fatalf("unexpected H-1 subject: %q", got)
	}

	h3 := TemplatePengingatRevisiDokumen("Siti", "Pas Foto blur", 3, "20 Desember 2026, pukul 23:59 WIB")
	if !strings.Contains(h3, "H-3 (3 Hari Lagi)") || !strings.Contains(h3, "Pas Foto blur") {
		t.Fatalf("unexpected H-3 email content")
	}

	h1 := TemplatePengingatRevisiDokumen("Siti", "Pas Foto blur", 1, "20 Desember 2026, pukul 23:59 WIB")
	if !strings.Contains(h1, "H-1 (Besok Berakhir)") {
		t.Fatalf("unexpected H-1 email content")
	}
}
