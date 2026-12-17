package handlers

import (
	"context"
	"log/slog"
	"net/http"
	"regexp"
	"sync/atomic"
	"time"
)

// aiModelPattern: "provider:model" seperti di GET /ai/status. ai-engine tetap hanya memakai model di rantainya.
var aiModelPattern = regexp.MustCompile(`^[a-z]+:[A-Za-z0-9._/:-]{1,100}$`)

func validAIModel(m string) bool { return m == "" || aiModelPattern.MatchString(m) }

type AIStatusResponse struct {
	Siap   bool     `json:"siap"`   // false = ai-engine belum menjawab (cold start ±20 dtk); panggilan ini sudah membangunkannya
	Models []string `json:"models"` // "provider:model", urutan coba; kosong saat belum siap
}

// HandleAIStatus: GET /ai/status — FE memanggilnya berkala di wizard untuk indikator "AI siap" dan daftar model.
func HandleAIStatus(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		out := AIStatusResponse{Models: []string{}}
		if d.AIEngine != nil {
			if models, err := d.AIEngine.Status(r.Context()); err == nil && len(models) > 0 {
				out = AIStatusResponse{Siap: true, Models: models}
			}
		}
		w.Header().Set("Cache-Control", "no-store")
		WriteJSON(w, http.StatusOK, out)
	}
}

// warmupEvery membatasi satu panggilan bangun per instance API per menit, berapa pun pengguna yang membuka wizard.
const warmupEvery = time.Minute

// HandleAIWarmup: POST /ai/warmup — dipanggil FE saat pengguna akan memakai AI. ai-engine di Azure
// scale-to-zero (cold start ±20 dtk), jadi kami membangunkannya lebih dulu dengan RedactText kecil
// (tanpa LLM). Langsung 202; panggilannya berjalan di latar belakang.
func HandleAIWarmup(d *Deps) http.HandlerFunc {
	var last atomic.Int64
	return func(w http.ResponseWriter, r *http.Request) {
		now := time.Now().UnixNano()
		prev := last.Load()
		if d.AIEngine != nil && now-prev >= int64(warmupEvery) && last.CompareAndSwap(prev, now) {
			go func() {
				// Konteks sendiri: permintaan HTTP sudah selesai saat ai-engine masih menyala.
				ctx, cancel := context.WithTimeout(context.Background(), 40*time.Second)
				defer cancel()
				start := time.Now()
				if _, err := d.AIEngine.RedactText(ctx, "warmup"); err != nil {
					slog.Info("ai warmup belum siap", "err", err, "dur", time.Since(start))
					return
				}
				slog.Info("ai warmup siap", "dur", time.Since(start))
			}()
		}
		w.WriteHeader(http.StatusAccepted)
	}
}
