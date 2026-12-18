package handlers_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"jejak-backend/internal/adapter/http/handlers"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// threadStore meniru cakupan store: kontrak 42 / tinjauan 7 di desa 1; selain itu ErrNotFound.
type threadStore struct {
	usecase.Store
	lastReply   usecase.ReviewReplyParams
	resolved    int
	lastKop     usecase.SaveKopParams
	savedKop    *domain.PublicKop
	replyErrFor domain.UserRole
}

func (m *threadStore) inScope(sc usecase.Scope, contractID, reviewID int64) bool {
	if contractID != 42 || reviewID != 7 {
		return false
	}
	return sc.Role == domain.RolePenyedia || (sc.VillageID != nil && *sc.VillageID == 1)
}

func (m *threadStore) AddReviewReply(_ context.Context, p usecase.ReviewReplyParams) (domain.ReviewReply, error) {
	m.lastReply = p
	if !m.inScope(p.Scope, p.ContractID, p.ReviewID) {
		return domain.ReviewReply{}, domain.ErrNotFound
	}
	role := "penyedia"
	if usecase.IsDesa(p.Scope.Role) {
		role = "desa"
	}
	return domain.ReviewReply{ID: 1, ReviewID: p.ReviewID, AuthorRole: role, AuthorName: "CV Maju Bersama", Isi: p.Isi, Waktu: time.Now()}, nil
}

func (m *threadStore) ResolveReview(_ context.Context, p usecase.ResolveReviewParams) error {
	if !m.inScope(p.Scope, p.ContractID, p.ReviewID) {
		return domain.ErrNotFound
	}
	m.resolved++
	return nil
}

func (m *threadStore) GetVillageKop(_ context.Context, id int64, sc usecase.Scope) (domain.VillageKop, error) {
	if id != 1 || sc.VillageID == nil || *sc.VillageID != 1 {
		return domain.VillageKop{}, domain.ErrNotFound
	}
	return domain.VillageKop{VillageID: 1, Kop: m.savedKop}, nil
}

func (m *threadStore) SaveVillageKop(_ context.Context, p usecase.SaveKopParams) (domain.VillageKop, error) {
	m.lastKop = p
	if p.Scope.VillageID == nil || *p.Scope.VillageID != p.VillageID {
		return domain.VillageKop{}, domain.ErrNotFound
	}
	kop, err := usecase.ValidateKop(p.Raw, func(id int64) bool { return id == 9 })
	if err != nil {
		return domain.VillageKop{}, err
	}
	m.savedKop = kop
	return domain.VillageKop{VillageID: p.VillageID, Kop: kop}, nil
}

func TestReviewReplies_PermissionValidationShape(t *testing.T) {
	ms := &threadStore{}
	secret := "secret-key-for-thread-unit-testing-min32bytes"
	deps := &handlers.Deps{Store: ms, Secret: secret}
	v1, v2 := int64(1), int64(2)
	tok := func(uid int64, role domain.UserRole, v *int64) string {
		s, _ := usecase.IssueToken(uid, role, v, secret, time.Hour)
		return s
	}
	mux := http.NewServeMux()
	mux.Handle("POST /api/v1/contracts/{id}/reviews/{reviewId}/replies", handlers.RequireAuth(secret)(handlers.HandleAddReviewReply(deps)))
	mux.Handle("POST /api/v1/contracts/{id}/reviews/{reviewId}/resolve", handlers.RequireAuth(secret)(handlers.HandleResolveReview(deps)))
	do := func(token, url, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, url, bytes.NewReader([]byte(body)))
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		return w
	}
	const url = "/api/v1/contracts/42/reviews/7/replies"

	w := do(tok(30, domain.RolePenyedia, nil), url, `{"isi":"  Baik, kami sesuaikan.  "}`)
	if w.Code != http.StatusCreated {
		t.Fatalf("penyedia membalas: %d %s", w.Code, w.Body.String())
	}
	var got map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &got)
	for _, k := range []string{"id", "reviewId", "authorRole", "authorName", "isi", "waktu"} {
		if _, ok := got[k]; !ok {
			t.Errorf("respons balasan tanpa %q: %v", k, got)
		}
	}
	if got["isi"] != "Baik, kami sesuaikan." || got["authorRole"] != "penyedia" {
		t.Errorf("isi/peran salah: %v", got)
	}
	if w := do(tok(10, domain.RoleKades, &v1), url, `{"isi":"Silakan."}`); w.Code != http.StatusCreated || !strings.Contains(w.Body.String(), `"authorRole":"desa"`) {
		t.Errorf("kades membalas: %d %s", w.Code, w.Body.String())
	}

	for name, c := range map[string]struct {
		token, url, body string
		code             int
	}{
		"bpd dilarang":        {tok(4, domain.RoleBPD, &v1), url, `{"isi":"x"}`, http.StatusForbidden},
		"warga dilarang":      {tok(3, domain.RoleWarga, &v1), url, `{"isi":"x"}`, http.StatusForbidden},
		"kades desa lain":     {tok(11, domain.RoleKades, &v2), url, `{"isi":"x"}`, http.StatusNotFound},
		"tinjauan lain":       {tok(30, domain.RolePenyedia, nil), "/api/v1/contracts/42/reviews/8/replies", `{"isi":"x"}`, http.StatusNotFound},
		"isi kosong":          {tok(30, domain.RolePenyedia, nil), url, `{"isi":"   "}`, http.StatusBadRequest},
		"isi terlalu panjang": {tok(30, domain.RolePenyedia, nil), url, `{"isi":"` + strings.Repeat("a", 2001) + `"}`, http.StatusBadRequest},
		"field asing":         {tok(30, domain.RolePenyedia, nil), url, `{"isi":"x","authorRole":"desa"}`, http.StatusBadRequest},
		"resolve penyedia":    {tok(30, domain.RolePenyedia, nil), "/api/v1/contracts/42/reviews/7/resolve", ``, http.StatusForbidden},
		"resolve desa lain":   {tok(11, domain.RoleKades, &v2), "/api/v1/contracts/42/reviews/7/resolve", ``, http.StatusNotFound},
	} {
		if w := do(c.token, c.url, c.body); w.Code != c.code {
			t.Errorf("%s: expected %d, got %d %s", name, c.code, w.Code, w.Body.String())
		}
	}
	if w := do(tok(10, domain.RoleKades, &v1), "/api/v1/contracts/42/reviews/7/resolve", ``); w.Code != http.StatusNoContent || ms.resolved != 1 {
		t.Errorf("resolve kades: %d resolved=%d", w.Code, ms.resolved)
	}
}

func TestVillageKop_Handlers(t *testing.T) {
	ms := &threadStore{}
	secret := "secret-key-for-thread-unit-testing-min32bytes"
	deps := &handlers.Deps{Store: ms, Secret: secret}
	v1, v2 := int64(1), int64(2)
	tok := func(uid int64, role domain.UserRole, v *int64) string {
		s, _ := usecase.IssueToken(uid, role, v, secret, time.Hour)
		return s
	}
	mux := http.NewServeMux()
	mux.Handle("GET /api/v1/villages/{id}/kop", handlers.RequireAuth(secret)(handlers.HandleGetVillageKop(deps)))
	mux.Handle("PUT /api/v1/villages/{id}/kop", handlers.RequireAuth(secret)(handlers.HandlePutVillageKop(deps)))
	do := func(method, token, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/api/v1/villages/1/kop", bytes.NewReader([]byte(body)))
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		return w
	}
	kades := tok(10, domain.RoleKades, &v1)

	if w := do("GET", kades, ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"kop":null`) {
		t.Fatalf("kop kosong: %d %s", w.Code, w.Body.String())
	}
	body := `{"kabupaten":"Banyumas","kecamatan":"Cibeber","desa":"Sukamaju","alamat":"Jl. Raya 1","kontak":"0812","logo":"/api/v1/files/9","logoProvinsi":"https://cdn.example.id/jateng.png","rahasia":"x"}`
	w := do("PUT", kades, body)
	if w.Code != http.StatusOK {
		t.Fatalf("simpan kop: %d %s", w.Code, w.Body.String())
	}
	var got domain.VillageKop
	_ = json.Unmarshal(w.Body.Bytes(), &got)
	if got.VillageID != 1 || got.Kop == nil || got.Kop.Desa != "Sukamaju" || got.Kop.Logo != "/api/v1/files/9" || strings.Contains(w.Body.String(), "rahasia") {
		t.Fatalf("kop tersimpan salah: %s", w.Body.String())
	}
	if w := do("GET", kades, ""); !strings.Contains(w.Body.String(), `"desa":"Sukamaju"`) {
		t.Errorf("GET setelah PUT: %s", w.Body.String())
	}

	for name, c := range map[string]struct {
		method, token, body string
		code                int
	}{
		"penyedia PUT":         {"PUT", tok(30, domain.RolePenyedia, nil), body, http.StatusForbidden},
		"kades desa lain PUT":  {"PUT", tok(11, domain.RoleKades, &v2), body, http.StatusNotFound},
		"kades desa lain GET":  {"GET", tok(11, domain.RoleKades, &v2), "", http.StatusNotFound},
		"logo http":            {"PUT", kades, `{"desa":"A","logo":"http://evil.example/x.png"}`, http.StatusBadRequest},
		"logo javascript":      {"PUT", kades, `{"desa":"A","logo":"javascript:alert(1)"}`, http.StatusBadRequest},
		"logo file bukan logo": {"PUT", kades, `{"desa":"A","logoFileId":"8"}`, http.StatusBadRequest},
		"desa terlalu panjang": {"PUT", kades, `{"desa":"` + strings.Repeat("a", 101) + `"}`, http.StatusBadRequest},
		"desa bukan teks":      {"PUT", kades, `{"desa":5}`, http.StatusBadRequest},
		"body bukan objek":     {"PUT", kades, `[1]`, http.StatusBadRequest},
	} {
		if w := do(c.method, c.token, c.body); w.Code != c.code {
			t.Errorf("%s: expected %d, got %d %s", name, c.code, w.Code, w.Body.String())
		}
	}
}
