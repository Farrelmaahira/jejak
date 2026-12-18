package handlers_test

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"strings"
	"testing"
	"time"

	"jejak-backend/internal/adapter/http/handlers"
	"jejak-backend/internal/adapter/storage"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// fileStore memalsukan tabel files; contractOK = kontrak yang boleh dilihat per user id.
type fileStore struct {
	usecase.Store
	files      map[int64]usecase.StoredFile
	contractOK map[int64]bool
}

func (m *fileStore) SaveUploadedFile(_ context.Context, key, mime string, size, by int64) (int64, error) {
	id := int64(len(m.files) + 1)
	m.files[id] = usecase.StoredFile{ID: id, Key: key, Mime: mime, Ukuran: size, UploadedBy: by}
	return id, nil
}

func (m *fileStore) UploadedFileByID(_ context.Context, id int64) (usecase.StoredFile, error) {
	f, ok := m.files[id]
	if !ok {
		return f, domain.ErrNotFound
	}
	return f, nil
}

// CreateCitizenReport menautkan foto ke kontrak laporan, seperti report_attachments di Postgres.
func (m *fileStore) CreateCitizenReport(_ context.Context, r domain.CitizenReport, fileIDs []int64) (domain.CitizenReport, error) {
	for _, id := range fileIDs {
		f := m.files[id]
		f.ContractIDs = []int64{r.ContractID}
		m.files[id] = f
	}
	r.ID = 1
	return r, nil
}

func (m *fileStore) ContractByID(_ context.Context, _ string, sc usecase.Scope) (domain.Contract, error) {
	if m.contractOK[sc.UserID] {
		return domain.Contract{}, nil
	}
	return domain.Contract{}, domain.ErrNotFound
}

func newFileTest(t *testing.T) (*fileStore, http.Handler, func(int64, domain.UserRole) string) {
	t.Helper()
	st, err := storage.NewLocalStorage(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	fs := &fileStore{files: map[int64]usecase.StoredFile{}, contractOK: map[int64]bool{}}
	d := &handlers.Deps{Store: fs, Storage: st, Secret: "secret-key-for-files-unit-testing-min32bytes"}
	mux := http.NewServeMux()
	mux.Handle("POST /api/v1/files", handlers.RequireAuth(d.Secret)(handlers.HandleUploadFile(d)))
	mux.Handle("POST /api/v1/reports", handlers.RequireAuth(d.Secret)(handlers.HandleCreateCitizenReport(d)))
	mux.Handle("GET /api/v1/files/{id}", handlers.OptionalAuth(d.Secret)(handlers.HandleGetFile(d)))
	vid := int64(1)
	tok := func(uid int64, role domain.UserRole) string {
		s, _ := usecase.IssueToken(uid, role, &vid, d.Secret, time.Hour)
		return s
	}
	return fs, mux, tok
}

func upload(t *testing.T, h http.Handler, token, tujuan, filename string, content []byte) *httptest.ResponseRecorder {
	t.Helper()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, _ := mw.CreateFormFile("file", filename)
	_, _ = fw.Write(content)
	_ = mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/files?tujuan="+tujuan, &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func tinyPNG(t *testing.T) []byte {
	t.Helper()
	var b bytes.Buffer
	if err := png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 4, 3))); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

func TestUploadFile_RejectsMaliciousAndOversized(t *testing.T) {
	_, h, tok := newFileTest(t)
	kades, penyedia := tok(1, domain.RoleKades), tok(2, domain.RolePenyedia)
	big := append(tinyPNG(t), bytes.Repeat([]byte{0}, 1<<20)...)
	hugeDims := tinyPNG(t)
	hugeDims[16], hugeDims[17] = 0, 0x01 // ubah lebar IHDR jadi 65540+ px (header palsu/bom dekompresi)

	cases := []struct {
		name, token, tujuan, filename string
		content                       []byte
		want                          int
		msg                           string
	}{
		{"shell script berkedok jpg", penyedia, "progres", "foto.jpg", []byte("#!/bin/sh\nrm -rf /\n"), 400, "tidak sesuai"},
		{"svg dengan script", penyedia, "progres", "x.svg", []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`), 400, ""},
		{"html berkedok png", kades, "logo", "x.png", []byte("<html><script>alert(1)</script></html>"), 400, ""},
		{"php", penyedia, "progres", "x.php", []byte("<?php system($_GET['c']); ?>"), 400, ""},
		{"logo di atas 1 MB", kades, "logo", "logo.png", big, 400, "maksimal 1 MB"},
		{"logo 3 MB (dipotong MaxBytesReader)", kades, "logo", "logo.png", append(tinyPNG(t), make([]byte, 3<<20)...), 400, "maksimal 1 MB"},
		{"progres 6 MB", penyedia, "progres", "foto.png", append(tinyPNG(t), make([]byte, 6<<20)...), 400, "maksimal 5 MB"},
		{"dimensi palsu", kades, "logo", "logo.png", hugeDims, 400, ""},
		{"logo oleh penyedia", penyedia, "logo", "logo.png", tinyPNG(t), 403, ""},
		{"warga unggah progres", tok(3, domain.RoleWarga), "progres", "foto.png", tinyPNG(t), 403, ""},
		{"tujuan tak dikenal", kades, "lain", "foto.png", tinyPNG(t), 400, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			rec := upload(t, h, c.token, c.tujuan, c.filename, c.content)
			if rec.Code != c.want || !strings.Contains(rec.Body.String(), c.msg) {
				t.Fatalf("status %d, mau %d (%q): %s", rec.Code, c.want, c.msg, rec.Body.String())
			}
		})
	}
}

func TestUploadFile_PNGRoundTripAndAccess(t *testing.T) {
	fs, h, tok := newFileTest(t)
	img := tinyPNG(t)

	rec := upload(t, h, tok(2, domain.RolePenyedia), "progres", "../../etc/passwd.png", img)
	if rec.Code != http.StatusCreated {
		t.Fatalf("upload status %d: %s", rec.Code, rec.Body.String())
	}
	var res handlers.UploadFileResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &res)
	if res.ID == 0 || res.Mime != "image/png" || res.URL != "/api/v1/files/1" || res.Ukuran != int64(len(img)) {
		t.Fatalf("respons salah: %+v", res)
	}
	key := fs.files[res.ID].Key
	if !strings.HasPrefix(key, "progres/") || strings.Contains(key, "passwd") || strings.Contains(key, "..") {
		t.Fatalf("kunci memakai nama file klien: %q", key)
	}

	get := func(token string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, res.URL, nil)
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	got := get(tok(2, domain.RolePenyedia))
	if got.Code != 200 || !bytes.Equal(got.Body.Bytes(), img) {
		t.Fatalf("pengunggah gagal unduh: %d", got.Code)
	}
	if got.Header().Get("Content-Type") != "image/png" || got.Header().Get("X-Content-Type-Options") != "nosniff" ||
		!strings.Contains(got.Header().Get("Content-Security-Policy"), "sandbox") || got.Header().Get("Cache-Control") != "private, max-age=3600" {
		t.Fatalf("header salah: %v", got.Header())
	}
	if c := get(tok(9, domain.RolePenyedia)).Code; c != 404 {
		t.Fatalf("user tak terkait harus 404, dapat %d", c)
	}
	if c := get("").Code; c != 404 {
		t.Fatalf("tanpa token harus 404, dapat %d", c)
	}
	fs.files[res.ID] = usecase.StoredFile{ID: res.ID, Key: key, Mime: "image/png", UploadedBy: 2, ContractIDs: []int64{5}}
	fs.contractOK[7] = true
	if c := get(tok(7, domain.RoleKades)).Code; c != 200 {
		t.Fatalf("pihak kontrak harus bisa lihat, dapat %d", c)
	}

	// Logo publik tanpa token, cache publik.
	rec = upload(t, h, tok(1, domain.RoleKades), "logo", "Logo.PNG", img)
	if rec.Code != http.StatusCreated {
		t.Fatalf("upload logo status %d: %s", rec.Code, rec.Body.String())
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &res)
	res.URL = "/api/v1/files/2"
	if got := get(""); got.Code != 200 || got.Header().Get("Cache-Control") != "public, max-age=86400" {
		t.Fatalf("logo publik gagal: %d %v", got.Code, got.Header())
	}

	// Bukti berupa tautan (text/uri-list) tidak pernah dilayani.
	fs.files[3] = usecase.StoredFile{ID: 3, Key: "https://evil.example/x", Mime: "text/uri-list", UploadedBy: 2}
	res.URL = "/api/v1/files/3"
	if c := get(tok(2, domain.RolePenyedia)).Code; c != 404 {
		t.Fatalf("text/uri-list harus 404, dapat %d", c)
	}
}

// reportUpload mengirim laporan multipart; Content-Type part sengaja "text/html" untuk membuktikan header klien diabaikan.
func reportUpload(t *testing.T, h http.Handler, token string, names []string, contents [][]byte) *httptest.ResponseRecorder {
	t.Helper()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	_ = mw.WriteField("contractId", "10")
	_ = mw.WriteField("kategori", "kualitas_rendah")
	_ = mw.WriteField("deskripsi", "Material tidak sesuai spesifikasi kontrak.")
	for i, name := range names {
		hdr := textproto.MIMEHeader{}
		hdr.Set("Content-Disposition", `form-data; name="photos"; filename="`+name+`"`)
		hdr.Set("Content-Type", "text/html")
		pw, _ := mw.CreatePart(hdr)
		_, _ = pw.Write(contents[i])
	}
	_ = mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/reports", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestReportPhotos_UploadValidationAndAccess(t *testing.T) {
	fs, h, tok := newFileTest(t)
	warga := tok(3, domain.RoleWarga)
	img := tinyPNG(t)

	bad := []struct {
		name     string
		names    []string
		contents [][]byte
		msg      string
	}{
		{"shell script berkedok jpg", []string{"foto.jpg"}, [][]byte{[]byte("#!/bin/sh\nrm -rf /\n")}, "tidak sesuai"},
		{"html berkedok png", []string{"foto.png"}, [][]byte{[]byte("<html><script>alert(1)</script></html>")}, "JPG, PNG, atau WEBP"},
		{"pdf bukan foto", []string{"foto.jpg"}, [][]byte{[]byte("%PDF-1.4\n%")}, "tidak sesuai"},
		{"lebih dari 5 foto", []string{"1.png", "2.png", "3.png", "4.png", "5.png", "6.png"}, [][]byte{img, img, img, img, img, img}, "Maksimal 5 foto"},
		{"foto 6 MB", []string{"besar.png"}, [][]byte{append(tinyPNG(t), make([]byte, 6<<20)...)}, "maksimal 5 MB"},
	}
	for _, c := range bad {
		t.Run(c.name, func(t *testing.T) {
			rec := reportUpload(t, h, warga, c.names, c.contents)
			if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), c.msg) {
				t.Fatalf("status %d, mau 400 (%q): %s", rec.Code, c.msg, rec.Body.String())
			}
		})
	}
	if len(fs.files) != 0 {
		t.Fatalf("foto yang ditolak tidak boleh tersimpan: %d file", len(fs.files))
	}

	// PNG asli bernama .jpg dengan header text/html: mime dan ekstensi mengikuti isi file.
	rec := reportUpload(t, h, warga, []string{"../bukti.jpg"}, [][]byte{img})
	if rec.Code != http.StatusCreated {
		t.Fatalf("upload status %d: %s", rec.Code, rec.Body.String())
	}
	f := fs.files[1]
	if f.Mime != "image/png" || !strings.HasPrefix(f.Key, "reports/") || !strings.HasSuffix(f.Key, ".png") ||
		strings.Contains(f.Key, "bukti") || f.UploadedBy != 3 || len(f.ContractIDs) != 1 {
		t.Fatalf("file tersimpan salah: %+v", f)
	}

	get := func(token string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/files/1", nil)
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	got := get(warga)
	if got.Code != 200 || !bytes.Equal(got.Body.Bytes(), img) {
		t.Fatalf("pelapor gagal melihat fotonya: %d", got.Code)
	}
	if got.Header().Get("Content-Type") != "image/png" || got.Header().Get("X-Content-Type-Options") != "nosniff" ||
		!strings.Contains(got.Header().Get("Content-Security-Policy"), "sandbox") {
		t.Fatalf("header salah: %v", got.Header())
	}
	fs.contractOK[7] = true // mis. kades desa kontrak atau penyedia pihak kontrak
	if c := get(tok(7, domain.RoleKades)).Code; c != 200 {
		t.Fatalf("pihak yang bisa melihat kontrak harus bisa lihat foto, dapat %d", c)
	}
	if c := get(tok(9, domain.RoleWarga)).Code; c != 404 {
		t.Fatalf("warga lain harus 404, dapat %d", c)
	}
	if c := get(tok(8, domain.RolePenyedia)).Code; c != 404 {
		t.Fatalf("penyedia tak terkait harus 404, dapat %d", c)
	}
	if c := get("").Code; c != 404 {
		t.Fatalf("tanpa token harus 404, dapat %d", c)
	}
}
