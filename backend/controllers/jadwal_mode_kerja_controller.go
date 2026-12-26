package controllers

import (
	"fmt"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/services"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm/clause"
)

const (
	diskominfoLat        = -7.86834
	diskominfoLng        = 111.46512
	radiusToleransiMeter = 100
)

var labelHariSingkatID = map[time.Weekday]string{
	time.Monday:    "Senin",
	time.Tuesday:   "Selasa",
	time.Wednesday: "Rabu",
	time.Thursday:  "Kamis",
	time.Friday:    "Jumat",
	time.Saturday:  "Sabtu",
	time.Sunday:    "Minggu",
}

// hitungJarakMeterGPS menghitung jarak Haversine (meter) antara dua titik GPS.
func hitungJarakMeterGPS(lat1, lng1, lat2, lng2 float64) int {
	const bumiMeter = 6371e3
	phi1 := lat1 * math.Pi / 180
	phi2 := lat2 * math.Pi / 180
	dPhi := (lat2 - lat1) * math.Pi / 180
	dLam := (lng2 - lng1) * math.Pi / 180

	a := math.Sin(dPhi/2)*math.Sin(dPhi/2) +
		math.Cos(phi1)*math.Cos(phi2)*math.Sin(dLam/2)*math.Sin(dLam/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return int(math.Round(bumiMeter * c))
}

func parseKoordinatValid(latStr, lngStr string) (float64, float64, bool) {
	if strings.TrimSpace(latStr) == "" || strings.TrimSpace(lngStr) == "" {
		return 0, 0, false
	}
	lat, err1 := strconv.ParseFloat(strings.TrimSpace(latStr), 64)
	lng, err2 := strconv.ParseFloat(strings.TrimSpace(lngStr), 64)
	if err1 != nil || err2 != nil || math.IsNaN(lat) || math.IsNaN(lng) || math.IsInf(lat, 0) || math.IsInf(lng, 0) {
		return 0, 0, false
	}
	if lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return 0, 0, false
	}
	return lat, lng, true
}

func labelModeKehadiranID(mode string) string {
	switch mode {
	case "wfh":
		return "WFH"
	case "dinas_luar":
		return "Dinas Luar"
	default:
		return "WFO"
	}
}

func formatTglSingkatID(tgl string) string {
	parsed, err := utils.ParseTanggal(tgl)
	if err != nil {
		return tgl
	}
	bulan := []string{"Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"}
	return fmt.Sprintf("%d %s", parsed.Day(), bulan[int(parsed.Month())-1])
}

func cariJadwalModePeserta(pesertaID uint, tanggal string) (*models.JadwalModeKerja, bool) {
	var jadwal models.JadwalModeKerja
	err := config.DB.
		Where("peserta_id = ? AND tanggal = ?", pesertaID, tanggal).
		First(&jadwal).Error
	if err != nil {
		return nil, false
	}
	return &jadwal, true
}

func seninDariMinggu(ref time.Time, offsetMinggu int) time.Time {
	offsetSenin := (int(ref.Weekday()) + 6) % 7
	hariSenin := time.Date(ref.Year(), ref.Month(), ref.Day(), 0, 0, 0, 0, ref.Location()).
		AddDate(0, 0, -offsetSenin+offsetMinggu*7)
	return hariSenin
}

// ambilJadwalModeMendatangPeserta menyusun jadwal Senin-Jumat minggu ini & minggu depan untuk peserta.
func ambilJadwalModeMendatangPeserta(pesertaID uint, kal *utils.KalenderKerja, pd *models.PendaftaranMagang) []gin.H {
	sekarang := utils.SekarangWIB()
	hariIni := sekarang.Format("2006-01-02")
	seninIni := seninDariMinggu(sekarang, 0)
	jumatDepan := seninIni.AddDate(0, 0, 11) // 2 pekan kerja (Senin ini s/d Jumat minggu depan)

	dari := seninIni.Format("2006-01-02")
	sampai := jumatDepan.Format("2006-01-02")

	var rows []models.JadwalModeKerja
	_ = config.DB.
		Where("peserta_id = ? AND tanggal >= ? AND tanggal <= ?", pesertaID, dari, sampai).
		Find(&rows).Error

	petaJadwal := make(map[string]models.JadwalModeKerja, len(rows))
	for _, r := range rows {
		petaJadwal[normalTanggal(r.Tanggal)] = r
	}

	mulaiMagang := ""
	selesaiMagang := ""
	if pd != nil {
		mulaiMagang = normalTanggal(pd.TanggalMulai)
		selesaiMagang = normalTanggal(pd.TanggalSelesai)
	}

	var daftar []gin.H
	for offset := 0; offset < 12; offset++ {
		t := seninIni.AddDate(0, 0, offset)
		if t.Weekday() == time.Saturday || t.Weekday() == time.Sunday {
			continue
		}
		tgl := t.Format("2006-01-02")
		if tgl < hariIni {
			continue
		}
		if mulaiMagang != "" && tgl < mulaiMagang {
			continue
		}
		if selesaiMagang != "" && tgl > selesaiMagang {
			continue
		}

		info := kal.CekHari(tgl)
		jadwal, terjadwal := petaJadwal[tgl]
		mode := "wfo"
		catatan := ""
		if terjadwal {
			mode = jadwal.ModeKehadiran
			catatan = jadwal.Catatan
		}

		daftar = append(daftar, gin.H{
			"tanggal":        tgl,
			"hari_label":     labelHariSingkatID[t.Weekday()],
			"tanggal_label":  formatTglSingkatID(tgl),
			"hari_kerja":     info.HariKerja,
			"alasan_libur":   info.Alasan,
			"terjadwal":      terjadwal,
			"mode_kehadiran": mode,
			"catatan":        catatan,
		})
	}
	return daftar
}

// [ROLE: MENTOR]
// GetJadwalModeKerjaMentor mengembalikan jadwal mingguan (Senin-Jumat) seluruh peserta bimbingan mentor.
// Endpoint: GET /api/manajemen/mentor/jadwal-mode-kerja
func GetJadwalModeKerjaMentor(c *gin.Context) {
	mentorID, ok := mentorIDDariToken(c)
	if !ok {
		return
	}

	mingguOffset, _ := strconv.Atoi(c.DefaultQuery("minggu_offset", "0"))
	if mingguOffset < -12 {
		mingguOffset = -12
	}
	if mingguOffset > 24 {
		mingguOffset = 24
	}

	sekarang := utils.SekarangWIB()
	hariIni := sekarang.Format("2006-01-02")
	senin := seninDariMinggu(sekarang, mingguOffset)
	jumat := senin.AddDate(0, 0, 4)
	dari := senin.Format("2006-01-02")
	sampai := jumat.Format("2006-01-02")

	kal, err := utils.MuatKalenderKerja(config.DB)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memuat kalender kerja")
		return
	}

	hariList := make([]gin.H, 0, 5)
	hariKerjaMap := make(map[string]utils.InfoHari, 5)
	for i := 0; i < 5; i++ {
		dt := senin.AddDate(0, 0, i)
		tgl := dt.Format("2006-01-02")
		info := kal.CekHari(tgl)
		hariKerjaMap[tgl] = info
		hariList = append(hariList, gin.H{
			"tanggal":       tgl,
			"hari":          labelHariSingkatID[dt.Weekday()],
			"tanggal_label": formatTglSingkatID(tgl),
			"hari_kerja":    info.HariKerja,
			"alasan":        info.Alasan,
			"is_hari_ini":   tgl == hariIni,
			"sudah_lewat":   tgl < hariIni,
		})
	}

	var pendaftarans []models.PendaftaranMagang
	if err := config.DB.
		Preload("User").
		Where("mentor_id = ? AND status_pendaftaran = 'diterima'", mentorID).
		Order("id DESC").
		Find(&pendaftarans).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memuat daftar peserta bimbingan")
		return
	}

	// Ambil 1 pendaftaran terbaru per peserta bimbingan yang aktif atau masih beririsan dengan minggu terpilih.
	seen := make(map[uint]bool)
	pesertaAktif := make([]models.PendaftaranMagang, 0, len(pendaftarans))
	pesertaIDs := make([]uint, 0, len(pendaftarans))
	for _, p := range pendaftarans {
		uid := p.GetUserID()
		if uid == 0 || seen[uid] {
			continue
		}
		seen[uid] = true
		if p.User.ID == 0 || p.User.Role != "peserta" || p.User.StatusAkun != "aktif" {
			continue
		}
		selesai := normalTanggal(p.TanggalSelesai)
		if (p.User.StatusMagang == "selesai" || (selesai != "" && selesai < hariIni)) && (selesai == "" || selesai < dari) {
			continue
		}
		pesertaAktif = append(pesertaAktif, p)
		pesertaIDs = append(pesertaIDs, uid)
	}

	if len(pesertaAktif) > 1 {
		maxOrderByGroup := make(map[uint]uint)
		for _, p := range pesertaAktif {
			if p.KelompokID != nil && p.ID > maxOrderByGroup[*p.KelompokID] {
				maxOrderByGroup[*p.KelompokID] = p.ID
			}
		}
		sort.SliceStable(pesertaAktif, func(i, j int) bool {
			pi, pj := pesertaAktif[i], pesertaAktif[j]
			ai, aj := pi.ID, pj.ID
			if pi.KelompokID != nil {
				ai = maxOrderByGroup[*pi.KelompokID]
			}
			if pj.KelompokID != nil {
				aj = maxOrderByGroup[*pj.KelompokID]
			}
			if ai != aj {
				return ai > aj
			}
			if pi.KelompokID != nil && pj.KelompokID != nil && *pi.KelompokID == *pj.KelompokID {
				if pi.UrutanAnggota != pj.UrutanAnggota {
					return pi.UrutanAnggota < pj.UrutanAnggota
				}
			}
			return pi.ID < pj.ID
		})
	}

	teamByUser, teamByPendaftaran := utils.BuildTeamMetaLookup(config.DB)
	jadwalMap := make(map[uint]map[string]models.JadwalModeKerja)
	presensiMap := make(map[uint]map[string]models.Presensi)

	if len(pesertaIDs) > 0 {
		var jadwals []models.JadwalModeKerja
		_ = config.DB.
			Where("peserta_id IN ? AND tanggal >= ? AND tanggal <= ?", pesertaIDs, dari, sampai).
			Find(&jadwals).Error
		for _, j := range jadwals {
			if jadwalMap[j.PesertaID] == nil {
				jadwalMap[j.PesertaID] = make(map[string]models.JadwalModeKerja)
			}
			jadwalMap[j.PesertaID][normalTanggal(j.Tanggal)] = j
		}

		var presensis []models.Presensi
		_ = config.DB.
			Where("peserta_id IN ? AND tanggal >= ? AND tanggal <= ?", pesertaIDs, dari, sampai).
			Find(&presensis).Error
		for _, pr := range presensis {
			if presensiMap[pr.PesertaID] == nil {
				presensiMap[pr.PesertaID] = make(map[string]models.Presensi)
			}
			presensiMap[pr.PesertaID][normalTanggal(pr.Tanggal)] = pr
		}
	}

	pesertaResp := make([]gin.H, 0, len(pesertaAktif))
	for _, p := range pesertaAktif {
		uid := p.GetUserID()
		mulai := normalTanggal(p.TanggalMulai)
		selesai := normalTanggal(p.TanggalSelesai)
		institusi := p.AsalKampus
		if institusi == "" {
			institusi = p.AsalSekolah
		}

		hariSel := make([]gin.H, 0, 5)
		var wfoCount, wfhCount, dinasLuarCount, terjadwalCount int

		for i := 0; i < 5; i++ {
			dt := senin.AddDate(0, 0, i)
			tgl := dt.Format("2006-01-02")
			info := hariKerjaMap[tgl]

			dalamPeriode := (mulai == "" || tgl >= mulai) && (selesai == "" || tgl <= selesai)
			statusPeriode := "dalam_periode"
			if mulai != "" && tgl < mulai {
				statusPeriode = "belum_mulai"
			} else if selesai != "" && tgl > selesai {
				statusPeriode = "sudah_selesai"
			}
			jRow, terjadwal := jadwalMap[uid][tgl]
			prRow, adaPresensi := presensiMap[uid][tgl]

			mode := "wfo"
			catatan := ""
			if terjadwal {
				mode = jRow.ModeKehadiran
				catatan = jRow.Catatan
				terjadwalCount++
			}
			if adaPresensi && prRow.ModeKehadiran != "" && prRow.Status != "alfa" && prRow.Status != "izin" && prRow.Status != "sakit" {
				mode = prRow.ModeKehadiran
			}

			if info.HariKerja && dalamPeriode && (!adaPresensi || (prRow.Status != "izin" && prRow.Status != "sakit")) {
				switch mode {
				case "wfh":
					wfhCount++
				case "dinas_luar":
					dinasLuarCount++
				default:
					wfoCount++
				}
			}

			sudahPresensiAktual := adaPresensi && ((prRow.JamMasuk != nil && *prRow.JamMasuk != "") || prRow.Status == "izin" || prRow.Status == "sakit" || prRow.Status == "alfa")
			bisaDiubah := info.HariKerja && dalamPeriode && tgl >= hariIni && !sudahPresensiAktual

			alasanKunci := ""
			if !info.HariKerja {
				alasanKunci = info.Alasan
			} else if statusPeriode == "belum_mulai" {
				alasanKunci = fmt.Sprintf("Belum mulai magang (mulai %s)", formatTglSingkatID(mulai))
			} else if statusPeriode == "sudah_selesai" {
				alasanKunci = fmt.Sprintf("Masa magang berakhir %s", formatTglSingkatID(selesai))
			} else if !dalamPeriode {
				alasanKunci = "Di luar periode magang"
			} else if tgl < hariIni {
				alasanKunci = "Tanggal sudah lewat"
			} else if sudahPresensiAktual {
				alasanKunci = "Peserta sudah presensi/izin"
			}

			hariSel = append(hariSel, gin.H{
				"tanggal":         tgl,
				"hari_kerja":      info.HariKerja,
				"dalam_periode":   dalamPeriode,
				"status_periode":  statusPeriode,
				"terjadwal":       terjadwal,
				"mode_kehadiran":  mode,
				"catatan":         catatan,
				"bisa_diubah":     bisaDiubah,
				"alasan_kunci":    alasanKunci,
				"presensi_status": prRow.Status,
			})
		}

		meta, hasMeta := teamByPendaftaran[p.ID]
		if !hasMeta {
			meta = teamByUser[uid]
		}
		pesertaResp = append(pesertaResp, gin.H{
			"peserta_id":         uid,
			"pendaftaran_id":     p.ID,
			"nama":               p.User.Nama,
			"foto_profil":        p.User.FotoProfil,
			"foto_peserta":       p.FilePasFoto,
			"institusi":          institusi,
			"bidang":             p.PosisiBidang,
			"tanggal_mulai":      mulai,
			"tanggal_selesai":    selesai,
			"kelompok_id":        meta.KelompokID,
			"kode_tim":           meta.KodeTim,
			"peran_kelompok":     meta.PeranKelompok,
			"urutan_anggota":     meta.UrutanAnggota,
			"jumlah_anggota_tim": meta.JumlahAnggotaTim,
			"rekan_tim":          meta.RekanTim,
			"jadwal":             hariSel,
			"ringkasan": gin.H{
				"wfo":        wfoCount,
				"wfh":        wfhCount,
				"dinas_luar": dinasLuarCount,
				"terjadwal":  terjadwalCount,
			},
		})
	}

	utils.SuccessResponse(c, http.StatusOK, "Jadwal mode kerja mingguan berhasil diambil", gin.H{
		"periode": gin.H{
			"dari":          dari,
			"sampai":        sampai,
			"label":         fmt.Sprintf("%s – %s", formatTglSingkatID(dari), formatTglSingkatID(sampai)),
			"minggu_offset": mingguOffset,
		},
		"hari_list":    hariList,
		"peserta_list": pesertaResp,
	})
}

type simpanJadwalItemInput struct {
	PesertaID      uint   `json:"peserta_id" binding:"required"`
	Tanggal        string `json:"tanggal" binding:"required"`
	ModeKehadiran  string `json:"mode_kehadiran"`
	Catatan        string `json:"catatan"`
	GunakanDefault bool   `json:"gunakan_default"`
}

type simpanJadwalBatchInput struct {
	Items []simpanJadwalItemInput `json:"items" binding:"required,min=1"`
}

// [ROLE: MENTOR]
// SimpanJadwalModeKerjaMentor menyimpan atau mereset jadwal mode kerja harian (WFO/WFH/Dinas Luar) peserta bimbingan.
// Endpoint: PUT /api/manajemen/mentor/jadwal-mode-kerja
func SimpanJadwalModeKerjaMentor(c *gin.Context) {
	mentorID, ok := mentorIDDariToken(c)
	if !ok {
		return
	}

	var input simpanJadwalBatchInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Data jadwal tidak valid")
		return
	}

	kal, err := utils.MuatKalenderKerja(config.DB)
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memuat kalender kerja")
		return
	}

	hariIni := utils.TanggalHariIni()
	perubahanPerPeserta := make(map[uint][]string)

	for _, item := range input.Items {
		pendaftaranID, milik := pendaftaranPesertaMentor(mentorID, item.PesertaID)
		if !milik {
			utils.ErrorResponse(c, http.StatusForbidden, "Terdapat peserta yang bukan bimbingan Anda")
			return
		}

		tgl := normalTanggal(item.Tanggal)
		if tgl == "" || !validTanggal(tgl) {
			utils.ErrorResponse(c, http.StatusBadRequest, "Format tanggal jadwal tidak valid: "+item.Tanggal)
			return
		}
		if tgl < hariIni {
			utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Tidak dapat mengubah jadwal tanggal %s yang sudah lewat", tgl))
			return
		}
		info := kal.CekHari(tgl)
		if !info.HariKerja {
			utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Tanggal %s bukan hari kerja (%s)", tgl, info.Alasan))
			return
		}

		var pd models.PendaftaranMagang
		if pendaftaranID != nil && config.DB.First(&pd, *pendaftaranID).Error == nil {
			mulai := normalTanggal(pd.TanggalMulai)
			selesai := normalTanggal(pd.TanggalSelesai)
			if (mulai != "" && tgl < mulai) || (selesai != "" && tgl > selesai) {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Tanggal %s berada di luar masa magang peserta", tgl))
				return
			}
		}

		// Cegah perubahan jadwal bila peserta sudah memiliki catatan presensi pada hari itu.
		var pr models.Presensi
		if config.DB.Where("peserta_id = ? AND tanggal = ?", item.PesertaID, tgl).First(&pr).Error == nil {
			if (pr.JamMasuk != nil && *pr.JamMasuk != "") || pr.Status == "izin" || pr.Status == "sakit" || pr.Status == "alfa" {
				utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf("Peserta sudah memiliki presensi pada tanggal %s. Gunakan menu Koreksi Presensi untuk penyesuaian.", tgl))
				return
			}
		}

		if item.GunakanDefault {
			if err := config.DB.
				Where("peserta_id = ? AND tanggal = ?", item.PesertaID, tgl).
				Delete(&models.JadwalModeKerja{}).Error; err != nil {
				utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mereset jadwal default peserta")
				return
			}
			perubahanPerPeserta[item.PesertaID] = append(perubahanPerPeserta[item.PesertaID], fmt.Sprintf("%s: WFO (Default)", formatTglSingkatID(tgl)))
			continue
		}

		mode := strings.ToLower(strings.TrimSpace(item.ModeKehadiran))
		if mode != "wfo" && mode != "wfh" && mode != "dinas_luar" {
			utils.ErrorResponse(c, http.StatusBadRequest, "Mode kehadiran hanya boleh wfo, wfh, atau dinas_luar")
			return
		}

		record := models.JadwalModeKerja{
			PesertaID:     item.PesertaID,
			MentorID:      mentorID,
			PendaftaranID: pendaftaranID,
			Tanggal:       tgl,
			ModeKehadiran: mode,
			Catatan:       strings.TrimSpace(item.Catatan),
		}

		if err := config.DB.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "peserta_id"}, {Name: "tanggal"}},
			DoUpdates: clause.AssignmentColumns([]string{"mentor_id", "pendaftaran_id", "mode_kehadiran", "catatan", "updated_at"}),
		}).Create(&record).Error; err != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan jadwal mode kerja peserta")
			return
		}

		perubahanPerPeserta[item.PesertaID] = append(perubahanPerPeserta[item.PesertaID], fmt.Sprintf("%s: %s", formatTglSingkatID(tgl), labelModeKehadiranID(mode)))
	}

	for uid, ringkasTgl := range perubahanPerPeserta {
		uidCopy := uid
		if len(ringkasTgl) > 5 {
			ringkasTgl = append(ringkasTgl[:5], fmt.Sprintf("dan %d hari lainnya", len(ringkasTgl)-5))
		}
		services.KirimNotifikasi(services.NotifikasiInput{
			TargetRole:   "peserta",
			TargetUserID: &uidCopy,
			Tipe:         "presensi_masuk",
			Prioritas:    "normal",
			Judul:        "Jadwal Mode Kerja Diperbarui Mentor",
			Pesan:        "Mentor menetapkan jadwal kehadiran Anda: " + strings.Join(ringkasTgl, ", ") + ".",
			RefTabel:     "jadwal_mode_kerjas",
			UrlTujuan:    "/peserta/presensi",
		})
	}

	utils.SuccessResponse(c, http.StatusOK, "Jadwal mode kerja peserta berhasil disimpan", gin.H{
		"jumlah_diubah": len(input.Items),
	})
}

type verifikasiModeInput struct {
	Keputusan string `json:"keputusan" binding:"required"` // "setujui" | "tolak"
	Catatan   string `json:"catatan"`
}

// [ROLE: MENTOR]
// VerifikasiModePresensiMentor memverifikasi pengajuan mode WFH/Dinas Luar darurat yang dilakukan peserta saat mentor belum menetapkan jadwal.
// Endpoint: PUT /api/manajemen/mentor/presensi/:id/verifikasi-mode
func VerifikasiModePresensiMentor(c *gin.Context) {
	mentorID, ok := mentorIDDariToken(c)
	if !ok {
		return
	}

	var presensi models.Presensi
	if err := config.DB.First(&presensi, c.Param("id")).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Data presensi tidak ditemukan")
		return
	}

	if _, milik := pendaftaranPesertaMentor(mentorID, presensi.PesertaID); !milik {
		utils.ErrorResponse(c, http.StatusForbidden, "Anda hanya dapat memverifikasi presensi peserta bimbingan Anda")
		return
	}

	var input verifikasiModeInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Keputusan verifikasi wajib diisi")
		return
	}

	keputusan := strings.ToLower(strings.TrimSpace(input.Keputusan))
	catatan := strings.TrimSpace(input.Catatan)
	labelMode := labelModeKehadiranID(presensi.ModeKehadiran)

	switch keputusan {
	case "setujui":
		presensi.StatusVerifikasiMode = "terverifikasi"
		if catatan != "" {
			if presensi.Keterangan != "" {
				presensi.Keterangan = presensi.Keterangan + " | Catatan mentor: " + catatan
			} else {
				presensi.Keterangan = "Catatan mentor: " + catatan
			}
		}
		presensi.DicatatOlehID = &mentorID
		if err := config.DB.Save(&presensi).Error; err != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan verifikasi mode presensi")
			return
		}

		pid := presensi.PesertaID
		services.KirimNotifikasi(services.NotifikasiInput{
			TargetRole:   "peserta",
			TargetUserID: &pid,
			Tipe:         "presensi_masuk",
			Prioritas:    "normal",
			Judul:        fmt.Sprintf("Presensi %s Disetujui Mentor", labelMode),
			Pesan:        fmt.Sprintf("Pengajuan presensi %s darurat Anda pada tanggal %s telah disetujui oleh mentor.", labelMode, formatTglSingkatID(normalTanggal(presensi.Tanggal))),
			RefTabel:     "presensis",
			RefID:        &presensi.ID,
			UrlTujuan:    "/peserta/riwayat-aktivitas",
		})

		utils.SuccessResponse(c, http.StatusOK, fmt.Sprintf("Pengajuan mode %s peserta berhasil disetujui", labelMode), presensi)

	case "tolak":
		presensi.StatusVerifikasiMode = "ditolak"
		presensi.Status = "alfa"
		presensi.MenitTerlambat = 0
		presensi.Sumber = "mentor"
		presensi.DicatatOlehID = &mentorID
		if catatan != "" {
			presensi.Keterangan = fmt.Sprintf("[Mode %s Ditolak Mentor] %s", labelMode, catatan)
		} else {
			presensi.Keterangan = fmt.Sprintf("[Mode %s Ditolak Mentor] Kehadiran luar kantor tidak disetujui mentor", labelMode)
		}

		if err := config.DB.Save(&presensi).Error; err != nil {
			utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menolak pengajuan mode presensi")
			return
		}

		pid := presensi.PesertaID
		services.KirimNotifikasi(services.NotifikasiInput{
			TargetRole:   "peserta",
			TargetUserID: &pid,
			Tipe:         "presensi_alfa",
			Prioritas:    "tinggi",
			Judul:        fmt.Sprintf("Pengajuan %s Ditolak Mentor", labelMode),
			Pesan:        fmt.Sprintf("Presensi %s Anda pada tanggal %s ditolak oleh mentor dan status diubah menjadi Alfa.", labelMode, formatTglSingkatID(normalTanggal(presensi.Tanggal))),
			RefTabel:     "presensis",
			RefID:        &presensi.ID,
			UrlTujuan:    "/peserta/riwayat-aktivitas",
		})

		utils.SuccessResponse(c, http.StatusOK, "Pengajuan mode ditolak dan status kehadiran diubah menjadi Alfa", presensi)

	default:
		utils.ErrorResponse(c, http.StatusBadRequest, "Keputusan harus 'setujui' atau 'tolak'")
	}
}
