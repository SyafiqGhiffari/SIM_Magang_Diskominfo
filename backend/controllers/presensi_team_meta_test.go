package controllers

import (
	"sync"
	"testing"

	"sim-magang-backend/utils"

	"gorm.io/gorm/schema"
)

func TestPresensiRowAndTeamMetaGormSchemaParse(t *testing.T) {
	ns := schema.NamingStrategy{}
	targets := []any{
		&PresensiRow{},
		&PengajuanIzinRow{},
		&RekapPeserta{},
		&struct {
			PesertaID uint `json:"peserta_id"`
			utils.TeamMeta
		}{},
	}

	for i, target := range targets {
		if _, err := schema.Parse(target, &sync.Map{}, ns); err != nil {
			t.Fatalf("schema.Parse target[%d] gagal: %v", i, err)
		}
	}
}
