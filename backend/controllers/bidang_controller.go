// ==============================================================================
// CONTROLLER: Bidang Controller
// DESKRIPSI: Mengelola master data bidang/divisi magang, kuota penerimaan,
//            pemetaan mentor, serta kustomisasi tampilan kartu bidang pada landing page.
// ROLE TERKAIT: [ROLE: ADMIN] & [ROLE: PUBLIK]
// ==============================================================================

package controllers

import (
	"fmt"
	"net/http"
	"strings"

	"sim-magang-backend/config"
	"sim-magang-backend/models"
	"sim-magang-backend/utils"

	"github.com/gin-gonic/gin"
)

type BidangInput struct {
	Nama      string `json:"nama" binding:"required"`
	Deskripsi string `json:"deskripsi"`
	Kuota     int    `json:"kuota"`
	IsActive  *bool  `json:"is_active"`
}

// [ROLE: ADMIN]
// GetAllBidang mengambil seluruh data master bidang magang beserta kalkulasi jumlah mentor dan peserta yang bertugas.
// Endpoint: GET /api/manajemen/admin/bidang
func GetAllBidang(c *gin.Context) {
	var bidangList []models.BidangMagang
	if err := config.DB.Order("nama asc").Find(&bidangList).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data bidang")
		return
	}

	// Hitung jumlah mentor, peserta aktif kantor, antrean booking, dan total terpesan per bidang
	type bidangResp struct {
		models.BidangMagang
		JumlahMentor   int64 `json:"jumlah_mentor"`
		JumlahPeserta  int64 `json:"jumlah_peserta"`
		JumlahAntrean  int64 `json:"jumlah_antrean"`
		JumlahTerpesan int64 `json:"jumlah_terpesan"`
	}

	result := make([]bidangResp, 0, len(bidangList))
	for _, b := range bidangList {
		var jumlahMentor int64
		config.DB.Model(&models.User{}).Where("role = ? AND bidang_id = ?", "mentor", b.ID).Count(&jumlahMentor)

		jumlahPeserta := utils.HitungKursiBidangAktif(config.DB, b.Nama, 0)
		jumlahAntrean := utils.HitungKursiBidangAntrean(config.DB, b.Nama, 0, 0)
		jumlahTerpesan := jumlahPeserta + jumlahAntrean

		result = append(result, bidangResp{
			BidangMagang:   b,
			JumlahMentor:   jumlahMentor,
			JumlahPeserta:  jumlahPeserta,
			JumlahAntrean:  jumlahAntrean,
			JumlahTerpesan: jumlahTerpesan,
		})
	}

	utils.SuccessResponse(c, http.StatusOK, "Data bidang berhasil diambil", result)
}

// [ROLE: ADMIN]
// CreateBidang membuat data master bidang magang baru dengan kuota dan status aktif.
// Endpoint: POST /api/manajemen/admin/bidang
func CreateBidang(c *gin.Context) {
	var input BidangInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nama bidang wajib diisi")
		return
	}

	var existing models.BidangMagang
	if err := config.DB.Where("nama = ?", input.Nama).First(&existing).Error; err == nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Bidang dengan nama tersebut sudah ada")
		return
	}

	isActive := true
	if input.IsActive != nil {
		isActive = *input.IsActive
	}

	bidang := models.BidangMagang{
		Nama:      input.Nama,
		Deskripsi: input.Deskripsi,
		Kuota:     input.Kuota,
		IsActive:  isActive,
	}
	if err := config.DB.Create(&bidang).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal membuat bidang baru")
		return
	}

	utils.SuccessResponse(c, http.StatusCreated, "Bidang berhasil ditambahkan", bidang)
}

// [ROLE: ADMIN]
// UpdateBidang memperbarui informasi nama, deskripsi, kuota, atau status keaktifan bidang magang.
// Endpoint: PUT /api/manajemen/admin/bidang/:id
func UpdateBidang(c *gin.Context) {
	id := c.Param("id")

	var bidang models.BidangMagang
	if err := config.DB.First(&bidang, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Bidang tidak ditemukan")
		return
	}

	var input BidangInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Nama bidang wajib diisi")
		return
	}

	// Cek jika nama bidang diubah dan nama baru sudah ada
	if input.Nama != bidang.Nama {
		var existing models.BidangMagang
		if err := config.DB.Where("nama = ? AND id != ?", input.Nama, bidang.ID).First(&existing).Error; err == nil {
			utils.ErrorResponse(c, http.StatusBadRequest, "Bidang dengan nama tersebut sudah ada")
			return
		}
	}

	// Validasi kuota tidak boleh lebih kecil dari jumlah kursi aktif + antrean menunggu/revisi
	if input.Kuota > 0 {
		countAktif := utils.HitungKursiBidangAktif(config.DB, bidang.Nama, 0)
		countAntrean := utils.HitungKursiBidangAntrean(config.DB, bidang.Nama, 0, 0)
		countTerpesan := countAktif + countAntrean

		if int64(input.Kuota) < countTerpesan {
			utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf(
				"Kuota bidang tidak boleh lebih kecil dari total kursi terpakai saat ini (%d kursi: %d peserta aktif dan %d pendaftar menunggu/revisi).",
				countTerpesan, countAktif, countAntrean,
			))
			return
		}
	}

	oldNama := bidang.Nama
	bidang.Nama = input.Nama
	bidang.Deskripsi = input.Deskripsi
	bidang.Kuota = input.Kuota
	if input.IsActive != nil {
		bidang.IsActive = *input.IsActive
	}

	if err := config.DB.Save(&bidang).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui bidang")
		return
	}

	// Jika nama bidang berubah, perbarui juga string posisi_bidang di pendaftaran
	if oldNama != input.Nama {
		config.DB.Model(&models.PendaftaranMagang{}).Where("posisi_bidang = ?", oldNama).Update("posisi_bidang", input.Nama)
	}

	utils.SuccessResponse(c, http.StatusOK, "Bidang berhasil diperbarui", bidang)
}

// [ROLE: ADMIN]
// ToggleStatusBidang mengubah status aktif/nonaktif bidang magang secara instan.
// Endpoint: PATCH /api/manajemen/admin/bidang/:id/toggle-status
func ToggleStatusBidang(c *gin.Context) {
	id := c.Param("id")

	var bidang models.BidangMagang
	if err := config.DB.First(&bidang, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Bidang tidak ditemukan")
		return
	}

	bidang.IsActive = !bidang.IsActive
	if err := config.DB.Save(&bidang).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal memperbarui status bidang")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Status bidang berhasil diperbarui", bidang)
}

// [ROLE: ADMIN]
// CekBidangBisaDihapus memeriksa apakah bidang magang masih memiliki peserta diterima atau mentor yang bertugas sebelum penghapusan.
// Endpoint: GET /api/manajemen/admin/bidang/:id/cek-hapus
func CekBidangBisaDihapus(c *gin.Context) {
	id := c.Param("id")

	var bidang models.BidangMagang
	if err := config.DB.First(&bidang, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Bidang tidak ditemukan")
		return
	}

	var jumlahPeserta int64
	config.DB.Model(&models.PendaftaranMagang{}).
		Where("posisi_bidang = ? AND status_pendaftaran = ?", bidang.Nama, "diterima").
		Count(&jumlahPeserta)

	var mentorList []models.User
	config.DB.Where("role = ? AND bidang_id = ?", "mentor", bidang.ID).Find(&mentorList)

	namaMentor := make([]string, 0, len(mentorList))
	for _, m := range mentorList {
		namaMentor = append(namaMentor, m.Nama)
	}

	bisaDihapus := jumlahPeserta == 0 && len(mentorList) == 0

	utils.SuccessResponse(c, http.StatusOK, "Pengecekan berhasil", gin.H{
		"bisa_dihapus":   bisaDihapus,
		"jumlah_peserta": jumlahPeserta,
		"ada_mentor":     len(mentorList) > 0,
		"jumlah_mentor":  len(mentorList),
		"nama_mentor":    namaMentor,
	})
}

// [ROLE: ADMIN]
// DeleteBidang menghapus data bidang magang jika tidak ada peserta aktif ataupun mentor yang terikat.
// Endpoint: DELETE /api/manajemen/admin/bidang/:id
func DeleteBidang(c *gin.Context) {
	id := c.Param("id")

	var bidang models.BidangMagang
	if err := config.DB.First(&bidang, id).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Bidang tidak ditemukan")
		return
	}

	// Cek peserta yang sudah diterima di bidang ini — dibandingkan berdasarkan
	// nama (karena posisi_bidang di PendaftaranMagang adalah kolom teks biasa,
	// bukan foreign key sungguhan ke BidangMagang).
	var jumlahPeserta int64
	config.DB.Model(&models.PendaftaranMagang{}).
		Where("posisi_bidang = ? AND status_pendaftaran = ?", bidang.Nama, "diterima").
		Count(&jumlahPeserta)

	if jumlahPeserta > 0 {
		utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf(
			"Bidang tidak dapat dihapus karena masih ada %d peserta yang diterima di bidang ini. Nonaktifkan bidang ini terlebih dahulu jika tidak ingin menerima pendaftar baru.",
			jumlahPeserta,
		))
		return
	}

	// Cek mentor yang masih ditugaskan di bidang ini.
	var jumlahMentor int64
	config.DB.Model(&models.User{}).Where("role = ? AND bidang_id = ?", "mentor", bidang.ID).Count(&jumlahMentor)
	if jumlahMentor > 0 {
		utils.ErrorResponse(c, http.StatusBadRequest, fmt.Sprintf(
			"Bidang tidak dapat dihapus karena masih ada %d mentor yang ditugaskan di bidang ini. Pindahkan mentor tersebut terlebih dahulu melalui menu Edit Mentor.",
			jumlahMentor,
		))
		return
	}

	if err := config.DB.Delete(&bidang).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menghapus bidang")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Bidang berhasil dihapus", nil)
}

// [ROLE: PUBLIK]
// GetPublicBidang mengambil daftar bidang magang aktif dan sisa kuota yang tersedia untuk halaman beranda / pendaftaran.
// Endpoint: GET /api/bidang
func GetPublicBidang(c *gin.Context) {
	var bidangList []models.BidangMagang
	if err := config.DB.Where("is_active = ?", true).Order("nama asc").Find(&bidangList).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data bidang")
		return
	}

	type publicBidang struct {
		ID               uint     `json:"id"`
		Nama             string   `json:"nama"`
		Deskripsi        string   `json:"deskripsi"`
		DeskripsiPanjang string   `json:"deskripsi_panjang"`
		Icon             string   `json:"icon"`
		Badge            string   `json:"badge"`
		Durasi           string   `json:"durasi"`
		Kompetensi       []string `json:"kompetensi"`
		Kuota            int      `json:"kuota"`
		Terisi           int      `json:"terisi"`
		TerisiAktif      int      `json:"terisi_aktif"`
		Antrean          int      `json:"antrean"`
	}

	result := make([]publicBidang, 0, len(bidangList))
	for _, b := range bidangList {
		aktif := utils.HitungKursiBidangAktif(config.DB, b.Nama, 0)
		antrean := utils.HitungKursiBidangAntrean(config.DB, b.Nama, 0, 0)
		terpesan := aktif + antrean

		result = append(result, publicBidang{
			ID:               b.ID,
			Nama:             b.Nama,
			Deskripsi:        b.Deskripsi,
			DeskripsiPanjang: b.DeskripsiPanjang,
			Icon:             b.Icon,
			Badge:            b.Badge,
			Durasi:           b.Durasi,
			Kompetensi:       pecahKompetensi(b.Kompetensi),
			Kuota:            b.Kuota,
			Terisi:           int(terpesan),
			TerisiAktif:      int(aktif),
			Antrean:          int(antrean),
		})
	}

	utils.SuccessResponse(c, http.StatusOK, "Data bidang berhasil diambil", result)
}

// ==================== TAMPILAN LANDING (Tahap 2) ====================

// pecahKompetensi mengubah teks multi-baris menjadi array agar mudah dirender frontend.
func pecahKompetensi(s string) []string {
	hasil := make([]string, 0)
	for _, baris := range strings.Split(strings.ReplaceAll(s, "\r\n", "\n"), "\n") {
		baris = strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(baris), "-"))
		if baris != "" {
			hasil = append(hasil, baris)
		}
	}
	return hasil
}

// seedTampilanBidangJikaKosong mengisi ikon/badge/durasi bidang yang masih kosong
// dengan nilai yang sebelumnya hardcoded di frontend, dicocokkan lewat kata kunci nama.
func seedTampilanBidangJikaKosong() {
	var bidangList []models.BidangMagang
	if err := config.DB.Where("icon IS NULL OR icon = ?", "").Find(&bidangList).Error; err != nil {
		return
	}
	if len(bidangList) == 0 {
		return
	}

	type preset struct {
		kunci, icon, badge, kompetensi string
	}
	presets := []preset{
		{"sekretariat", "📁", "Administrasi",
			"Manajemen dokumen persuratan digital (Tata Naskah Dinas)\nPenyusunan laporan kearsipan instansi pemerintah\nKoordinasi keprotokolan dan tata kelola sarpras internal"},
		{"informasi", "📣", "Humas & Kreatif",
			"Penulisan rilis pers dan berita resmi pemkab Ponorogo\nDesain infografis & pembuatan konten media sosial\nTeknik videografi dan editing video informasi publik"},
		{"aplikasi", "💻", "IT & Software",
			"Pengembangan web/mobile e-government (React/Laravel/HTML)\nManajemen database dan administrasi sistem server\nMonitoring jaringan & troubleshooting infrastruktur IT"},
		{"statistik", "📊", "Data & Security",
			"Pengolahan dan analisis data statistik sektoral\nPembuatan dashboard visualisasi data pembangunan daerah\nPemahaman prosedur persandian & pengamanan informasi publik"},
	}

	for i, b := range bidangList {
		nama := strings.ToLower(b.Nama)
		terpilih := preset{"", "🏢", "Bidang Magang", ""}
		for _, p := range presets {
			if strings.Contains(nama, p.kunci) {
				terpilih = p
				break
			}
		}

		b.Icon = terpilih.icon
		b.Badge = terpilih.badge
		if b.Kompetensi == "" {
			b.Kompetensi = terpilih.kompetensi
		}
		if b.DeskripsiPanjang == "" {
			b.DeskripsiPanjang = b.Deskripsi
		}
		if b.Durasi == "" {
			b.Durasi = "Minimal 1 Bulan (Fleksibel)"
		}
		if b.Urutan == 0 {
			b.Urutan = i + 1
		}
		b.TampilkanDiLanding = true

		config.DB.Save(&b)
	}
}

// [ROLE: ADMIN]
// GetTampilanBidang mengambil daftar bidang khusus untuk form pengaturan konten tampilan landing page.
// Endpoint: GET /api/manajemen/admin/bidang-tampilan
func GetTampilanBidang(c *gin.Context) {
	seedTampilanBidangJikaKosong()

	var bidangList []models.BidangMagang
	if err := config.DB.Order("urutan asc, nama asc").Find(&bidangList).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal mengambil data bidang")
		return
	}
	utils.SuccessResponse(c, http.StatusOK, "Data bidang berhasil diambil", bidangList)
}

type tampilanBidangInput struct {
	Icon               *string `json:"icon"`
	Badge              *string `json:"badge"`
	DeskripsiPanjang   *string `json:"deskripsi_panjang"`
	Kompetensi         *string `json:"kompetensi"`
	Durasi             *string `json:"durasi"`
	Urutan             *int    `json:"urutan"`
	TampilkanDiLanding *bool   `json:"tampilkan_di_landing"`
}

// [ROLE: ADMIN]
// UpdateTampilanBidang memperbarui atribut kartu bidang pada landing page (ikon, badge, deskripsi, kompetensi, urutan, visibilitas).
// Endpoint: PUT /api/manajemen/admin/bidang-tampilan/:id
func UpdateTampilanBidang(c *gin.Context) {
	var bidang models.BidangMagang
	if err := config.DB.First(&bidang, c.Param("id")).Error; err != nil {
		utils.ErrorResponse(c, http.StatusNotFound, "Bidang tidak ditemukan")
		return
	}

	var input tampilanBidangInput
	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "Format data tidak valid")
		return
	}

	if input.Icon != nil {
		bidang.Icon = strings.TrimSpace(*input.Icon)
	}
	if input.Badge != nil {
		bidang.Badge = strings.TrimSpace(*input.Badge)
	}
	if input.DeskripsiPanjang != nil {
		bidang.DeskripsiPanjang = strings.TrimSpace(*input.DeskripsiPanjang)
	}
	if input.Kompetensi != nil {
		bidang.Kompetensi = strings.TrimSpace(*input.Kompetensi)
	}
	if input.Durasi != nil {
		bidang.Durasi = strings.TrimSpace(*input.Durasi)
	}
	if input.Urutan != nil {
		bidang.Urutan = *input.Urutan
	}
	if input.TampilkanDiLanding != nil {
		bidang.TampilkanDiLanding = *input.TampilkanDiLanding
	}

	if err := config.DB.Save(&bidang).Error; err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, "Gagal menyimpan tampilan bidang")
		return
	}

	utils.SuccessResponse(c, http.StatusOK, "Tampilan bidang berhasil disimpan", bidang)
}