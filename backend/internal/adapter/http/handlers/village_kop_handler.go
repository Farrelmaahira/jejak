package handlers

import (
	"net/http"

	"jejak-backend/internal/usecase"
)

// HandleGetVillageKop: GET /villages/{id}/kop — kades/perangkat desa itu, atau siapa pun yang boleh melihat salah satu kontraknya.
// {villageId, kop: null} bila desa belum pernah menyimpan kop.
func HandleGetVillageKop(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r, "id")
		if !ok {
			return
		}
		kop, err := d.Store.GetVillageKop(r.Context(), id, scopeOf(r))
		if err != nil {
			writeDomainErr(w, err, "desa tidak ditemukan")
			return
		}
		WriteJSON(w, http.StatusOK, kop)
	}
}

// HandlePutVillageKop: PUT /villages/{id}/kop — hanya kades/perangkat desa itu. Field di luar allowlist diabaikan.
func HandlePutVillageKop(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sc := scopeOf(r)
		if !usecase.IsDesa(sc.Role) {
			forbid(w, "hanya perangkat desa yang dapat mengubah kop surat")
			return
		}
		id, ok := pathID(w, r, "id")
		if !ok {
			return
		}
		var raw map[string]any
		if !decodeBody(w, r, &raw) {
			return
		}
		kop, err := d.Store.SaveVillageKop(r.Context(), usecase.SaveKopParams{Scope: sc, VillageID: id, Raw: raw, ActorIP: ClientIP(r, d.TrustedProxies)})
		if err != nil {
			writeDomainErr(w, err, "desa tidak ditemukan")
			return
		}
		WriteJSON(w, http.StatusOK, kop)
	}
}
