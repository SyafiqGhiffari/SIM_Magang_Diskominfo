package utils

import (
	"sim-magang-backend/models"

	"gorm.io/gorm"
)

// TeamPeerInfo menyimpan ringkasan anggota lain di dalam tim yang sama.
type TeamPeerInfo struct {
	UserID        *uint  `json:"user_id"`
	PendaftaranID uint   `json:"pendaftaran_id"`
	Nama          string `json:"nama"`
	PeranKelompok string `json:"peran_kelompok"`
	UrutanAnggota int    `json:"urutan_anggota"`
	MentorID      *uint  `json:"mentor_id,omitempty"`
	MentorNama    string `json:"mentor_nama,omitempty"`
}

// TeamMeta dapat di-embed ke struct respons API Admin/Mentor agar metadata
// kelompok konsisten di seluruh endpoint.
// Tag gorm:"-" wajib ada agar GORM Scan() tidak menganggap field ini kolom/relasi SQL.
type TeamMeta struct {
	KelompokID       *uint          `json:"kelompok_id" gorm:"-"`
	KodeTim          string         `json:"kode_tim" gorm:"-"`
	PeranKelompok    string         `json:"peran_kelompok" gorm:"-"`
	UrutanAnggota    int            `json:"urutan_anggota" gorm:"-"`
	JumlahAnggotaTim int            `json:"jumlah_anggota_tim" gorm:"-"`
	RekanTim         []TeamPeerInfo `json:"rekan_tim,omitempty" gorm:"-"`
}

// BuildTeamMetaLookup memuat peta metadata tim terindeks berdasarkan user_id
// maupun pendaftaran_id dalam satu query ringan (tanpa N+1 query).
func BuildTeamMetaLookup(db *gorm.DB) (byUserID map[uint]TeamMeta, byPendaftaranID map[uint]TeamMeta) {
	byUserID = make(map[uint]TeamMeta)
	byPendaftaranID = make(map[uint]TeamMeta)
	if db == nil {
		return byUserID, byPendaftaranID
	}

	var rows []models.PendaftaranMagang
	if err := db.Preload("Kelompok").Preload("Mentor").
		Where("kelompok_id IS NOT NULL AND status_pendaftaran NOT IN ('draft', 'ditolak')").
		Order("kelompok_id ASC, urutan_anggota ASC, id ASC").
		Find(&rows).Error; err != nil || len(rows) == 0 {
		return byUserID, byPendaftaranID
	}

	peersByGroup := make(map[uint][]TeamPeerInfo)
	kodeByGroup := make(map[uint]string)
	countByGroup := make(map[uint]int)

	for _, r := range rows {
		if r.KelompokID == nil {
			continue
		}
		kid := *r.KelompokID
		if kodeByGroup[kid] == "" && r.Kelompok != nil {
			kodeByGroup[kid] = r.Kelompok.KodeTim
		}
		if r.Kelompok != nil && r.Kelompok.JumlahAnggota > countByGroup[kid] {
			countByGroup[kid] = r.Kelompok.JumlahAnggota
		}
		mentorNama := ""
		if r.Mentor != nil {
			mentorNama = r.Mentor.Nama
		}
		peersByGroup[kid] = append(peersByGroup[kid], TeamPeerInfo{
			UserID:        r.UserID,
			PendaftaranID: r.ID,
			Nama:          r.NamaLengkap,
			PeranKelompok: r.PeranKelompok,
			UrutanAnggota: r.UrutanAnggota,
			MentorID:      r.MentorID,
			MentorNama:    mentorNama,
		})
	}

	for _, r := range rows {
		if r.KelompokID == nil {
			continue
		}
		kid := *r.KelompokID
		peers := peersByGroup[kid]
		total := countByGroup[kid]
		if len(peers) > total {
			total = len(peers)
		}
		kidCopy := kid
		meta := TeamMeta{
			KelompokID:       &kidCopy,
			KodeTim:          kodeByGroup[kid],
			PeranKelompok:    r.PeranKelompok,
			UrutanAnggota:    r.UrutanAnggota,
			JumlahAnggotaTim: total,
			RekanTim:         peers,
		}
		byPendaftaranID[r.ID] = meta
		if uid := r.GetUserID(); uid > 0 {
			byUserID[uid] = meta
		}
	}

	return byUserID, byPendaftaranID
}
