package handlers

import (
	"net/http"
	"strings"
	"time"

	"jejak-backend/internal/usecase"
)

// maxSummaryText = batas isi_teks di ai-engine (SummarizeRequest.isi_teks).
const maxSummaryText = 12_000

// HandleGetPublicContractSummary: GET /public/contracts/{id}/ringkasan — ringkasan AI berbahasa awam
// untuk warga. Hanya hasil LLM: bila AI tidak tersedia jawabnya 503, tidak pernah ringkasan karangan.
// shortcut: tanpa REDIS_URL cache ini mati, jadi tiap klik baru (di luar cache browser 1 jam) memanggil LLM; pasang Redis di produksi.
func HandleGetPublicContractSummary(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		detail, ok := publicDetail(w, r, d)
		if !ok {
			return
		}
		ctx := r.Context()
		key := usecase.KeyPublicSummary(detail.ID, detail.SHA256Hash)
		var out usecase.SummarizeOutput
		if usecase.CacheGetJSON(ctx, d.Cache, key, &out) {
			WriteJSONCached(w, r, out, time.Hour)
			return
		}
		if !usecase.Allow(ctx, d.Limiter, usecase.KeyRLSummary(ClientIP(r, d.TrustedProxies)), usecase.LimitSummary, usecase.WindowSummary) {
			rateLimited(w)
			return
		}
		text := []rune(detail.IsiTeks)
		if len(text) > maxSummaryText {
			text = text[:maxSummaryText]
		}
		pihakPertama := "Pemerintah Desa"
		if detail.VillageName != "" {
			pihakPertama = "Pemerintah " + detail.VillageName
		}
		out, err := d.AIEngine.SummarizeContract(ctx, usecase.SummarizeInput{
			Judul:        detail.Judul,
			Jenis:        strings.ReplaceAll(detail.Jenis, "_", " "),
			Nilai:        detail.Nilai,
			Tenggat:      usecase.TanggalID(detail.Tenggat),
			PihakPertama: pihakPertama,
			PihakKedua:   detail.CounterpartyNama,
			IsiTeks:      string(text),
		})
		if err != nil {
			WriteAIError(w, err)
			return
		}
		usecase.CacheSetJSON(ctx, d.Cache, key, out, usecase.TTLPublicSummary)
		WriteJSONCached(w, r, out, time.Hour)
	}
}
