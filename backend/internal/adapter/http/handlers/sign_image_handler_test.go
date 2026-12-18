package handlers_test

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"jejak-backend/internal/adapter/http/handlers"
	"jejak-backend/internal/adapter/storage"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// signStore: tanda tangan menautkan gambar ttd/ ke kontrak (seperti signatures.referensi di Postgres).
type signStore struct {
	*fileStore
	last usecase.SignContractParams
}

func (m *signStore) SignContract(_ context.Context, p usecase.SignContractParams) (domain.Signature, *domain.DocumentSeal, error) {
	m.last = p
	sig := domain.Signature{ID: 1, Referensi: p.StorageKey, FileID: p.FileID}
	if p.FileID != nil {
		f := m.files[*p.FileID]
		f.ContractIDs = []int64{p.ContractID}
		m.files[*p.FileID] = f
		sig.GambarURL = domain.SignatureImageURL(*p.FileID)
	}
	return sig, nil, nil
}

func TestSignContract_ImageAndMeterai(t *testing.T) {
	st, err := storage.NewLocalStorage(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	ms := &signStore{fileStore: &fileStore{files: map[int64]usecase.StoredFile{}, contractOK: map[int64]bool{10: true, 20: true}}}
	d := &handlers.Deps{Store: ms, Storage: st, Secret: "secret-key-for-sign-unit-testing-min32bytes"}
	mux := http.NewServeMux()
	mux.Handle("POST /api/v1/contracts/{id}/sign", handlers.RequireAuth(d.Secret)(handlers.HandleSignContract(d)))
	mux.Handle("GET /api/v1/files/{id}", handlers.OptionalAuth(d.Secret)(handlers.HandleGetFile(d)))
	v1 := int64(1)
	kades, _ := usecase.IssueToken(10, domain.RoleKades, &v1, d.Secret, time.Hour)
	penyedia, _ := usecase.IssueToken(30, domain.RolePenyedia, nil, d.Secret, time.Hour)
	other, _ := usecase.IssueToken(20, domain.RoleBPD, &v1, d.Secret, time.Hour)
	outsider, _ := usecase.IssueToken(99, domain.RoleKades, &v1, d.Secret, time.Hour)

	multi := func(token string, fields map[string]string, img []byte) *httptest.ResponseRecorder {
		var body bytes.Buffer
		mw := multipart.NewWriter(&body)
		for k, v := range fields {
			_ = mw.WriteField(k, v)
		}
		if img != nil {
			fw, _ := mw.CreateFormFile("signature_image", "ttd.png")
			_, _ = fw.Write(img)
		}
		_ = mw.Close()
		req := httptest.NewRequest(http.MethodPost, "/api/v1/contracts/42/sign", &body)
		req.Header.Set("Content-Type", mw.FormDataContentType())
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		return w
	}
	asJSON := func(token, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/contracts/42/sign", strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		return w
	}
	getFile := func(token string, id int64) int {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/files/"+strconv.FormatInt(id, 10), nil)
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		if w.Code == http.StatusOK && (w.Header().Get("X-Content-Type-Options") != "nosniff" || !strings.Contains(w.Header().Get("Content-Security-Policy"), "sandbox")) {
			t.Errorf("header keamanan file hilang: %v", w.Header())
		}
		return w.Code
	}

	// Gambar sah + e-meterai desa: kunci ttd/, file tercatat, serial dinormalisasi, metode selalu simulasi.
	w := multi(kades, map[string]string{"meteraiSerial": " sim-10000-1234 ", "metode": "psre"}, tinyPNG(t))
	if w.Code != http.StatusCreated {
		t.Fatalf("tanda tangan bergambar: %d %s", w.Code, w.Body.String())
	}
	if ms.last.FileID == nil || !strings.HasPrefix(ms.last.StorageKey, "ttd/") || ms.last.MeteraiSerial != "SIM-10000-1234" || ms.last.Metode != "simulasi" {
		t.Fatalf("params ke store salah: %+v", ms.last)
	}
	var res handlers.SignContractResponse
	_ = json.Unmarshal(w.Body.Bytes(), &res)
	if res.Signature.GambarURL != "/api/v1/files/"+strconv.FormatInt(*ms.last.FileID, 10) {
		t.Errorf("gambarUrl: %+v", res.Signature)
	}
	fid := *ms.last.FileID
	// Pengunggah dan siapa pun yang boleh melihat kontrak bisa membuka gambar; lainnya 404.
	if c := getFile(kades, fid); c != http.StatusOK {
		t.Errorf("pengunggah membuka ttd: %d", c)
	}
	if c := getFile(other, fid); c != http.StatusOK {
		t.Errorf("BPD dalam cakupan membuka ttd: %d", c)
	}
	if c := getFile(outsider, fid); c != http.StatusNotFound {
		t.Errorf("di luar cakupan harus 404: %d", c)
	}
	if c := getFile("", fid); c != http.StatusNotFound {
		t.Errorf("tanpa login harus 404: %d", c)
	}

	for name, c := range map[string]*httptest.ResponseRecorder{
		"bukan gambar":            multi(kades, nil, []byte("<html><script>alert(1)</script></html>")),
		"di atas 1 MB":            multi(kades, nil, append(tinyPNG(t), make([]byte, 1<<20)...)),
		"serial salah":            multi(kades, map[string]string{"meteraiSerial": "<script>"}, nil),
		"serial terlalu pendek":   asJSON(kades, `{"meteraiSerial":"AB1"}`),
		"meterai oleh penyedia":   asJSON(penyedia, `{"meteraiSerial":"SIM-10000-1234"}`),
		"referensi menunjuk ttd/": asJSON(kades, `{"referensi":"ttd/2026/12/curian.png"}`),
		"json rusak":              asJSON(kades, `{"metode":`),
	} {
		if c.Code != http.StatusBadRequest {
			t.Errorf("%s: expected 400, got %d %s", name, c.Code, c.Body.String())
		}
	}
	// Tanpa body (mode simulasi lama) tetap diterima.
	if w := asJSON(penyedia, ``); w.Code != http.StatusCreated || ms.last.FileID != nil || ms.last.MeteraiSerial != "" {
		t.Errorf("tanda tangan tanpa body: %d %+v", w.Code, ms.last)
	}
}
