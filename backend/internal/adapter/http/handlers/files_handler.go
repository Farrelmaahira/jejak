package handlers

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"image"
	_ "image/jpeg" // daftarkan decoder untuk image.DecodeConfig
	_ "image/png"
	"io"
	"log"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

const maxImageSide = 6000

type uploadRule struct {
	exts    map[string]string // ekstensi -> mime yang wajib cocok dengan isi file
	max     int64
	tooBig  string
	badType string
}

var uploadRules = map[string]uploadRule{
	"progres": {
		exts: map[string]string{".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf"},
		max:  domain.MaxUploadBytes, tooBig: "Ukuran file maksimal 5 MB.",
		badType: "Jenis file tidak diizinkan. Gunakan JPG, PNG, WEBP, atau PDF.",
	},
	"logo": {
		exts: map[string]string{".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"},
		max:  1 << 20, tooBig: "Ukuran logo maksimal 1 MB.",
		badType: "Jenis logo tidak diizinkan. Gunakan JPG, PNG, atau WEBP.",
	},
}

// servedMime: hanya tipe ini yang pernah dikirim balik; sisanya (text/uri-list, dll.) 404.
var servedMime = map[string]bool{"image/jpeg": true, "image/png": true, "image/webp": true, "application/pdf": true}

type UploadFileResponse struct {
	ID     int64  `json:"id"`
	Mime   string `json:"mime"`
	Ukuran int64  `json:"ukuran"`
	URL    string `json:"url"`
}

// HandleUploadFile: POST /files?tujuan=progres|logo, multipart field "file".
func HandleUploadFile(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sc := scopeOf(r)
		tujuan := r.URL.Query().Get("tujuan")
		rule, ok := uploadRules[tujuan]
		if !ok {
			badInput(w, "Parameter tujuan harus progres atau logo.")
			return
		}
		if !usecase.IsDesa(sc.Role) && !(tujuan == "progres" && sc.Role == domain.RolePenyedia) {
			if tujuan == "logo" {
				forbid(w, "Hanya kepala desa atau perangkat desa yang dapat mengunggah logo.")
			} else {
				forbid(w, "Hanya penyedia atau perangkat desa yang dapat mengunggah bukti progres.")
			}
			return
		}
		if !usecase.Allow(r.Context(), d.Limiter, usecase.KeyRLUpload(sc.UserID), usecase.LimitUpload, usecase.WindowUpload) {
			w.Header().Set("Retry-After", strconv.Itoa(int(usecase.WindowUpload.Seconds())))
			WriteErrorCode(w, http.StatusTooManyRequests, "RATE_LIMITED", "Terlalu banyak unggahan. Coba lagi beberapa menit lagi.")
			return
		}

		// Ruang 64 KB untuk header multipart; file di atas batas ditolak sebelum dibaca habis.
		r.Body = http.MaxBytesReader(w, r.Body, rule.max+64<<10)
		file, hdr, err := r.FormFile("file")
		if r.MultipartForm != nil {
			defer r.MultipartForm.RemoveAll()
		}
		if err != nil {
			var mbe *http.MaxBytesError
			if errors.As(err, &mbe) || r.ContentLength > rule.max+64<<10 {
				badInput(w, rule.tooBig)
			} else {
				badInput(w, "File wajib dikirim pada field \"file\".")
			}
			return
		}
		defer file.Close()

		// Nama file klien hanya dipakai untuk membaca ekstensi; tidak pernah masuk ke kunci penyimpanan.
		ext := strings.ToLower(filepath.Ext(hdr.Filename))
		mime, ok := rule.exts[ext]
		if !ok {
			badInput(w, rule.badType)
			return
		}
		data, err := io.ReadAll(io.LimitReader(file, rule.max+1))
		if err != nil {
			badInput(w, "File tidak dapat dibaca.")
			return
		}
		if msg := checkContent(data, mime, rule); msg != "" {
			badInput(w, msg)
			return
		}

		rnd := make([]byte, 16)
		if _, err := rand.Read(rnd); err != nil {
			WriteError(w, http.StatusInternalServerError, "Gagal menyimpan file.")
			return
		}
		key := fmt.Sprintf("%s/%s/%s%s", tujuan, time.Now().UTC().Format("2006/01"), hex.EncodeToString(rnd), ext)
		saved, err := d.Storage.Save(r.Context(), key, bytes.NewReader(data), int64(len(data)), mime)
		if err != nil {
			log.Printf("upload: simpan %s gagal: %v", key, err)
			WriteError(w, http.StatusInternalServerError, "Gagal menyimpan file.")
			return
		}
		id, err := d.Store.SaveUploadedFile(r.Context(), saved, mime, int64(len(data)), sc.UserID)
		if err != nil {
			log.Printf("upload: catat %s gagal: %v", saved, err)
			WriteError(w, http.StatusInternalServerError, "Gagal menyimpan file.")
			return
		}
		WriteJSON(w, http.StatusCreated, UploadFileResponse{ID: id, Mime: mime, Ukuran: int64(len(data)), URL: fmt.Sprintf("/api/v1/files/%d", id)})
	}
}

// checkContent memeriksa isi file (sudah dibaca, maks. rule.max+1 byte) terhadap mime yang diharapkan; "" berarti lolos.
func checkContent(data []byte, mime string, rule uploadRule) string {
	if int64(len(data)) > rule.max {
		return rule.tooBig
	}
	if len(data) == 0 {
		return "File kosong."
	}
	if !strings.HasPrefix(http.DetectContentType(data), mime) {
		return "Isi file tidak sesuai dengan jenisnya. " + rule.badType
	}
	// shortcut: webp hanya dicek magic byte (golang.org/x/image/webp belum ada di go.mod); tambahkan decoder bila dependensi itu masuk.
	if mime == "image/jpeg" || mime == "image/png" {
		cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
		if err != nil || cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > maxImageSide || cfg.Height > maxImageSide {
			return "Gambar rusak atau ukurannya tidak valid (maks. 6000 x 6000 piksel)."
		}
	}
	return ""
}

// HandleGetFile: GET /files/{id}. logo/ publik; progres/, reports/, dan ttd/ (gambar tanda tangan) hanya pengunggah
// atau yang bisa melihat kontrak yang menautkannya.
// Semua penolakan dijawab 404 agar id tidak bisa ditebak.
func HandleGetFile(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		notFound := func() { WriteErrorCode(w, http.StatusNotFound, "NOT_FOUND", "File tidak ditemukan.") }
		id, ok := pathID(w, r, "id")
		if !ok {
			return
		}
		f, err := d.Store.UploadedFileByID(r.Context(), id)
		if err != nil || !servedMime[f.Mime] {
			notFound()
			return
		}
		public := strings.HasPrefix(f.Key, "logo/")
		linked := strings.HasPrefix(f.Key, "progres/") || strings.HasPrefix(f.Key, "reports/") || strings.HasPrefix(f.Key, "ttd/")
		if !public && !(linked && canSeeLinkedFile(r, d, f)) {
			notFound()
			return
		}
		rc, size, _, err := d.Storage.Open(r.Context(), f.Key)
		if err != nil {
			notFound()
			return
		}
		defer rc.Close()

		h := w.Header()
		h.Set("Content-Type", f.Mime)
		h.Set("Content-Length", strconv.FormatInt(size, 10))
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox")
		if f.Mime == "application/pdf" {
			h.Set("Content-Disposition", fmt.Sprintf(`attachment; filename="bukti-%d.pdf"`, id))
		} else {
			h.Set("Content-Disposition", "inline")
		}
		if public {
			h.Set("Cache-Control", "public, max-age=86400")
		} else {
			h.Set("Cache-Control", "private, max-age=3600")
		}
		w.WriteHeader(http.StatusOK)
		_, _ = io.Copy(w, rc)
	}
}

// canSeeLinkedFile: pengunggah (penyedia/desa untuk progres, warga pelapor untuk foto laporan)
// atau siapa pun yang lolos scope kontrak yang menautkan file itu.
func canSeeLinkedFile(r *http.Request, d *Deps, f usecase.StoredFile) bool {
	sc := scopeOf(r)
	if sc.UserID == 0 {
		return false
	}
	if f.UploadedBy == sc.UserID {
		return true
	}
	for _, cid := range f.ContractIDs {
		if _, err := d.Store.ContractByID(r.Context(), strconv.FormatInt(cid, 10), sc); err == nil {
			return true
		}
	}
	return false
}
