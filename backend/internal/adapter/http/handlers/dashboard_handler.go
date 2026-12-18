package handlers

import (
	"net/http"

	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// Handlers untuk modul dashboard

func HandleDashboardMetrics(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sc := scopeOf(r)
		key := usecase.KeyMetrics(sc.UserID) // role & desa melekat ke user, jadi kunci per user tidak bocor lintas desa
		var metrics domain.DashboardMetrics
		if usecase.CacheGetJSON(r.Context(), d.Cache, key, &metrics) {
			WriteJSON(w, http.StatusOK, metrics)
			return
		}
		metrics, err := d.Store.GetDashboardMetrics(r.Context(), sc)
		if err != nil {
			WriteError(w, http.StatusInternalServerError, "failed to fetch dashboard metrics")
			return
		}
		usecase.CacheSetJSON(r.Context(), d.Cache, key, metrics, usecase.TTLMetrics)
		WriteJSON(w, http.StatusOK, metrics)
	}
}
