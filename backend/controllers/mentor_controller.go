// ==============================================================================
// CONTROLLER: MENTOR CONTROLLER
// DESKRIPSI : Pengelolaan data mentor, penugasan bidang mentor oleh admin, serta
//             pemantauan daftar peserta bimbingan oleh mentor dan admin.
// ROLE TERKAIT: [ROLE: ADMIN], [ROLE: MENTOR]
// ==============================================================================

package controllers

import (
	"net/http"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
)

type AssignBidangMentorInput struct {
	BidangID *uint `json:"bidang_id"`
}

// [ROLE: ADMIN]
// AssignBidangMentor menetapkan atau melepas bidang tempat mentor ditugaskan.
// Endpoint: PUT /api/manajemen/admin/akun/:id/bidang
func AssignBidangMentor(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Akun tidak ditemukan")
		return
	}
	if user.Role != "mentor" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Hanya akun mentor yang dapat ditugaskan ke bidang")
		return
	}

	var input AssignBidangMentorInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Input tidak valid")
		return
	}

	user.BidangID = input.BidangID
	if err := config.DB.Save(&user).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui penugasan bidang")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Penugasan bidang berhasil diperbarui", nil)
}

// [HELPER VALIDATOR]
// CekMentorMasihDipakai memvalidasi apakah seorang mentor masih memiliki peserta bimbingan
// AKTIF sebelum akunnya dihapus dari sistem oleh admin (alumni tidak mencegah penghapusan).
func CekMentorMasihDipakai(userID uint) (int64, []string) {
	hariIni := utils.TanggalHariIni()
	var pendaftaranList []models.PendaftaranMagang
	config.DB.Table("pendaftaran_magangs p").
		Joins("LEFT JOIN users u ON u.id = p.user_id").
		Where("p.mentor_id = ? AND p.status_pendaftaran = 'diterima'", userID).
		Where(utils.FilterPendaftaranAktifSQL, hariIni).
		Select("p.*").
		Find(&pendaftaranList)

	namaPeserta := make([]string, 0, len(pendaftaranList))
	for _, p := range pendaftaranList {
		namaPeserta = append(namaPeserta, p.NamaLengkap)
	}
	return int64(len(pendaftaranList)), namaPeserta
}

// [ROLE: ADMIN]
// GetPesertaBimbinganMentor mengambil daftar peserta yang dibimbing oleh mentor tertentu untuk modal detail pada manajemen akun mentor.
// Endpoint: GET /api/manajemen/admin/mentor/:id/peserta
func GetPesertaBimbinganMentor(c *gin.Context) {
	mentorID := c.Param("id")

	var mentor models.User
	if err := config.DB.First(&mentor, mentorID).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Mentor tidak ditemukan")
		return
	}
	if mentor.Role != "mentor" {
		utils.ErrorResponse(c, http.StatusBadRequest, "Akun ini bukan akun mentor")
		return
	}

	var pendaftaranList []models.PendaftaranMagang
	if err := config.DB.Preload("User").Where("mentor_id = ? AND status_pendaftaran = 'diterima'", mentor.ID).Find(&pendaftaranList).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data peserta bimbingan")
		return
	}

	type PesertaBimbinganResp struct {
		ID             uint   `json:"id"`
		NamaLengkap    string `json:"nama_lengkap"`
		Institusi      string `json:"institusi"`
		PosisiBidang   string `json:"posisi_bidang"`
		TanggalMulai   string `json:"tanggal_mulai"`
		TanggalSelesai string `json:"tanggal_selesai"`
		StatusAkun     string `json:"status_akun"`
		StatusMagang   string `json:"status_magang"`
		FotoProfil     string `json:"foto_profil"`
		utils.TeamMeta
	}

	teamByUser, teamByPendaftaran := utils.BuildTeamMetaLookup(config.DB)
	hariIni := utils.TanggalHariIni()
	result := make([]PesertaBimbinganResp, 0, len(pendaftaranList))
	for _, p := range pendaftaranList {
		institusi := p.AsalSekolah
		if p.KategoriPendaftar == "mahasiswa" {
			institusi = p.AsalKampus
		}

		statusAkun := "aktif"
		statusMagang := "aktif"
		fotoProfil := p.FilePasFoto
		if p.User.ID > 0 {
			statusAkun = p.User.StatusAkun
			statusMagang = p.User.StatusMagang
			if p.User.FotoProfil != "" {
				fotoProfil = p.User.FotoProfil
			}
		}

		resp := PesertaBimbinganResp{
			ID:             p.ID,
			NamaLengkap:    p.NamaLengkap,
			Institusi:      institusi,
			PosisiBidang:   p.PosisiBidang,
			TanggalMulai:   p.TanggalMulai,
			TanggalSelesai: p.TanggalSelesai,
			StatusAkun:     statusAkun,
			StatusMagang:   utils.StatusMagangEfektif(p.TanggalSelesai, statusAkun, statusMagang, hariIni),
			FotoProfil:     fotoProfil,
		}
		if meta, ok := teamByPendaftaran[p.ID]; ok {
			resp.TeamMeta = meta
		} else if uid := p.GetUserID(); uid > 0 {
			if meta, ok := teamByUser[uid]; ok {
				resp.TeamMeta = meta
			}
		}
		result = append(result, resp)
	}

	utils.SuccessResponse(c, http.StatusOK, "Data peserta bimbingan berhasil diambil", result)
}

// [ROLE: MENTOR]
// GetPesertaBimbinganSaya mengambil daftar lengkap peserta bimbingan aktif bagi mentor yang login, disertai statistik kehadiran, nilai akhir, dan status penugasan terbaru.
// Endpoint: GET /api/manajemen/mentor/peserta
func GetPesertaBimbinganSaya(c *gin.Context) {
	mentorID, ok := getUserIDFromContext(c)
	if !ok || mentorID == 0 {
		utils.ErrorResponse(c, http.StatusUnauthorized, "Sesi tidak valid, silakan login ulang")
		return
	}

	var pendaftaranList []models.PendaftaranMagang
	if err := config.DB.Preload("User").
		Where("mentor_id = ? AND status_pendaftaran = 'diterima'", mentorID).
		Order("id DESC").
		Find(&pendaftaranList).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data peserta bimbingan")
		return
	}

	type PresensiStats struct {
		TotalHadir     int `json:"total_hadir"`
		TotalTerlambat int `json:"total_terlambat"`
		TotalIzin      int `json:"total_izin"`
		TotalSakit     int `json:"total_sakit"`
		TotalAlfa      int `json:"total_alfa"`
		TotalHari      int `json:"total_hari"`
	}

	type TugasTerakhirInfo struct {
		JudulTugas    string   `json:"judul_tugas"`
		StatusTugas   string   `json:"status_tugas"` // "belum_ada", "belum_dikumpulkan", "menunggu", "revisi", "dinilai"
		NilaiTugas    *float64 `json:"nilai_tugas"`
		TenggatWaktu  string   `json:"tenggat_waktu"`
	}

	type PesertaBimbinganDetailResp struct {
		ID                  uint               `json:"id"`
		AkunPesertaID       *uint              `json:"akun_peserta_id"`
		NamaLengkap         string             `json:"nama_lengkap"`
		Email               string             `json:"email"`
		NomorHP             string             `json:"nomor_hp"`
		KategoriPendaftar   string             `json:"kategori_pendaftar"`
		NimNisn             string             `json:"nim_nisn"`
		Institusi           string             `json:"institusi"`
		Fakultas            string             `json:"fakultas"`
		Jurusan             string             `json:"jurusan"`
		KelasSemester       string             `json:"kelas_semester"`
		PosisiBidang        string             `json:"posisi_bidang"`
		TanggalMulai        string             `json:"tanggal_mulai"`
		TanggalSelesai      string             `json:"tanggal_selesai"`
		AlamatLengkap       string             `json:"alamat_lengkap"`
		JenisKelamin        string             `json:"jenis_kelamin"`
		TempatLahir         string             `json:"tempat_lahir"`
		TanggalLahir        string             `json:"tanggal_lahir"`
		FotoProfil          string             `json:"foto_profil"`
		StatusAkun          string             `json:"status_akun"`
		StatusMagang        string             `json:"status_magang"`
		FileLaporanAkhir    string             `json:"file_laporan_akhir"`
		JudulLaporanAkhir   string             `json:"judul_laporan_akhir"`
		LinkProyek          string             `json:"link_proyek"`
		PresensiStats       PresensiStats      `json:"presensi_stats"`
		PersentaseKehadiran float64            `json:"persentase_kehadiran"`
		NilaiAkhirAngka     *float64           `json:"nilai_akhir_angka"`
		IndeksNilaiAkhir    *string            `json:"indeks_nilai_akhir"`
		PredikatAkhir       *string            `json:"predikat_akhir"`
		NilaiProfesional    *float64           `json:"nilai_profesional"`
		NilaiPersonal       *float64           `json:"nilai_personal"`
		NilaiSosial         *float64           `json:"nilai_sosial"`
		NilaiAdministratif  *float64           `json:"nilai_administratif"`
		CatatanMentor       *string            `json:"catatan_mentor"`
		TanggalPenilaian    *string            `json:"tanggal_penilaian"`
		StatusPenilaian     string             `json:"status_penilaian"`
		TugasTerakhir       *TugasTerakhirInfo `json:"tugas_terakhir"`
		utils.TeamMeta
	}

	teamByUser, teamByPendaftaran := utils.BuildTeamMetaLookup(config.DB)
	result := make([]PesertaBimbinganDetailResp, 0, len(pendaftaranList))

	for _, p := range pendaftaranList {
		institusi := p.AsalSekolah
		jurusan := p.JurusanSekolah
		kelasSem := p.Kelas
		nimNisn := p.Nisn
		if p.KategoriPendaftar == "mahasiswa" {
			institusi = p.AsalKampus
			jurusan = p.ProgramStudi
			kelasSem = p.Semester
			nimNisn = p.NpmNim
		}

		pesertaUID := p.GetUserID()
		resp := PesertaBimbinganDetailResp{
			ID:                p.ID,
			AkunPesertaID:     &pesertaUID,
			NamaLengkap:       p.NamaLengkap,
			Email:             p.Email,
			NomorHP:           p.NomorHP,
			KategoriPendaftar: p.KategoriPendaftar,
			NimNisn:           nimNisn,
			Institusi:         institusi,
			Fakultas:          p.Fakultas,
			Jurusan:           jurusan,
			KelasSemester:     kelasSem,
			PosisiBidang:      p.PosisiBidang,
			TanggalMulai:      p.TanggalMulai,
			TanggalSelesai:    p.TanggalSelesai,
			AlamatLengkap:     p.AlamatLengkap,
			JenisKelamin:      p.JenisKelamin,
			TempatLahir:       p.TempatLahir,
			TanggalLahir:      p.TanggalLahir,
			FileLaporanAkhir:  p.FileLaporanAkhir,
			JudulLaporanAkhir: p.JudulLaporanAkhir,
			LinkProyek:        p.LinkProyek,
			StatusAkun:        "aktif",
			StatusMagang:      "aktif",
			StatusPenilaian:   "belum_dinilai",
		}

		if p.User.ID > 0 {
			pesertaUserID := p.User.ID
			resp.StatusAkun = p.User.StatusAkun
			resp.StatusMagang = p.User.StatusMagang
			resp.FotoProfil = p.User.FotoProfil
			if resp.FotoProfil == "" {
				resp.FotoProfil = p.FilePasFoto
			}
			if p.User.Email != "" {
				resp.Email = p.User.Email
			}
			if p.User.NoHp != "" {
				resp.NomorHP = p.User.NoHp
			}

			// Hitung Presensi Stats
			var presensiList []models.Presensi
			config.DB.Where("peserta_id = ?", pesertaUserID).Find(&presensiList)
			stats := PresensiStats{TotalHari: len(presensiList)}
			for _, pr := range presensiList {
				switch pr.Status {
				case "hadir":
					stats.TotalHadir++
				case "terlambat":
					stats.TotalTerlambat++
				case "izin":
					stats.TotalIzin++
				case "sakit":
					stats.TotalSakit++
				case "alfa":
					stats.TotalAlfa++
				}
			}
			resp.PresensiStats = stats
			if stats.TotalHari > 0 {
				totalMasuk := float64(stats.TotalHadir + stats.TotalTerlambat)
				resp.PersentaseKehadiran = (totalMasuk / float64(stats.TotalHari)) * 100
			}

			// Ambil Data Penilaian
			var pen models.PenilaianMagang
			if err := config.DB.Where("peserta_id = ?", pesertaUserID).First(&pen).Error; err == nil {
				valAngka := pen.NilaiAkhirAngka
				valIndeks := pen.IndeksNilaiAkhir
				valPredikat := pen.PredikatAkhir
				valProf := pen.NilaiProfesional
				valPers := pen.NilaiPersonal
				valSos := pen.NilaiSosial
				valAdm := pen.NilaiAdministratif
				valCatatan := pen.CatatanMentor

				resp.NilaiAkhirAngka = &valAngka
				resp.IndeksNilaiAkhir = &valIndeks
				resp.PredikatAkhir = &valPredikat
				resp.NilaiProfesional = &valProf
				resp.NilaiPersonal = &valPers
				resp.NilaiSosial = &valSos
				resp.NilaiAdministratif = &valAdm
				resp.CatatanMentor = &valCatatan
				resp.StatusPenilaian = pen.StatusPenilaian
				if pen.TanggalPenilaian != nil {
					tglStr := pen.TanggalPenilaian.Format("2006-01-02 15:04")
					resp.TanggalPenilaian = &tglStr
				}
			}

			// Ambil Data Tugas Terakhir
			var allTugas []models.TugasMagang
			if errT := config.DB.Where("(mentor_id = ? AND (peserta_id = ? OR peserta_id IS NULL))", mentorID, pesertaUserID).
				Order("id DESC").
				Find(&allTugas).Error; errT == nil {
				for _, t := range allTugas {
					// Jika bukan tugas spesifik peserta ini, cek apakah berlaku untuk peserta berdasarkan tanggal mulai
					if t.PesertaID == nil && !IsPesertaTargetTugas(p.TanggalMulai, t) {
						// Jika peserta tidak pernah mengumpulkan tugas ini, lewati (karena bukan kewajibannya)
						var countP int64
						config.DB.Model(&models.PengumpulanTugas{}).Where("tugas_id = ? AND peserta_id = ?", t.ID, pesertaUserID).Count(&countP)
						if countP == 0 {
							continue
						}
					}

					deadlineStr := ""
					if t.TenggatWaktu != nil {
						deadlineStr = t.TenggatWaktu.Format("2006-01-02 15:04:05")
					}
					info := TugasTerakhirInfo{
						JudulTugas:   t.Judul,
						StatusTugas:  "belum_dikumpulkan",
						TenggatWaktu: deadlineStr,
					}
					var pengumpulan models.PengumpulanTugas
					if errP := config.DB.Where("tugas_id = ? AND peserta_id = ?", t.ID, pesertaUserID).First(&pengumpulan).Error; errP == nil {
						info.StatusTugas = pengumpulan.Status
						info.NilaiTugas = pengumpulan.Nilai
					}
					resp.TugasTerakhir = &info
					break
				}
			}
		} else {
			resp.FotoProfil = p.FilePasFoto
		}

		resp.StatusMagang = utils.StatusMagangEfektif(p.TanggalSelesai, resp.StatusAkun, resp.StatusMagang, utils.TanggalHariIni())
		if meta, ok := teamByPendaftaran[p.ID]; ok {
			resp.TeamMeta = meta
		} else if pesertaUID > 0 {
			if meta, ok := teamByUser[pesertaUID]; ok {
				resp.TeamMeta = meta
			}
		}

		result = append(result, resp)
	}

	utils.SuccessResponse(c, http.StatusOK, "Daftar peserta bimbingan berhasil dimuat", result)
}