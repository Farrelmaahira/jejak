package handlers

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"mime/multipart"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

const (
	maxReportDeskripsi = 5000
	maxReportPhotos    = 5
	// Semua foto pada batas ukuran + 1 MB untuk field teks dan header multipart.
	maxReportBody = maxReportPhotos*domain.MaxUploadBytes + 1<<20
)

// Foto laporan: hanya gambar, batas ukuran sama dengan bukti progres.
var (
	reportPhotoRule = uploadRule{max: domain.MaxUploadBytes, tooBig: "Ukuran foto maksimal 5 MB.",
		badType: "Foto laporan harus berupa JPG, PNG, atau WEBP."}
	reportPhotoExt = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
)

type reportPhoto struct {
	data []byte
	mime string
}

// readImage membaca satu gambar dan menentukan jenisnya dari magic byte (JPG/PNG/WEBP); pesan != "" berarti ditolak.
func readImage(fh *multipart.FileHeader, rule uploadRule) (reportPhoto, string) {
	if fh.Size > rule.max {
		return reportPhoto{}, rule.tooBig
	}
	f, err := fh.Open()
	if err != nil {
		return reportPhoto{}, "Gambar tidak dapat dibaca."
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, rule.max+1))
	if err != nil {
		return reportPhoto{}, "Gambar tidak dapat dibaca."
	}
	if int64(len(data)) > rule.max {
		return reportPhoto{}, rule.tooBig
	}
	mime := http.DetectContentType(data)
	if _, ok := reportPhotoExt[mime]; !ok {
		return reportPhoto{}, "Isi file tidak sesuai dengan jenisnya. " + rule.badType
	}
	if msg := checkContent(data, mime, rule); msg != "" {
		return reportPhoto{}, msg
	}
	return reportPhoto{data: data, mime: mime}, ""
}

type CreateReportJSONRequest struct {
	ContractID int64    `json:"contractId"`
	Kategori   string   `json:"kategori"`
	Deskripsi  string   `json:"deskripsi"`
	LokasiLat  *float64 `json:"lokasiLat,omitempty"`
	LokasiLng  *float64 `json:"lokasiLng,omitempty"`
}

// HandleCreateCitizenReport menangani pembuatan laporan pengaduan masyarakat (JSON atau multipart upload).
func HandleCreateCitizenReport(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, role, _ := ClaimsFromContext(r.Context())
		if role != domain.RoleWarga {
			WriteError(w, http.StatusForbidden, "hanya warga terdaftar yang dapat membuat pengaduan masyarakat")
			return
		}

		var contractID int64
		var kategori, deskripsi string
		var lokasiLat, lokasiLng *float64
		var fileIDs []int64
		var photos []reportPhoto

		contentType := r.Header.Get("Content-Type")
		if strings.HasPrefix(contentType, "multipart/form-data") {
			r.Body = http.MaxBytesReader(w, r.Body, maxReportBody)
			err := r.ParseMultipartForm(10 << 20) // sisa di atas 10 MB ditulis ke file sementara
			if r.MultipartForm != nil {
				defer r.MultipartForm.RemoveAll()
			}
			if err != nil {
				var mbe *http.MaxBytesError
				if errors.As(err, &mbe) {
					badInput(w, fmt.Sprintf("Total unggahan maksimal %d foto @ 5 MB.", maxReportPhotos))
					return
				}
				WriteError(w, http.StatusBadRequest, "gagal memproses multipart form data")
				return
			}

			cID, err := strconv.ParseInt(r.FormValue("contractId"), 10, 64)
			if err != nil || cID <= 0 {
				WriteError(w, http.StatusBadRequest, "contractId tidak valid")
				return
			}
			contractID = cID
			kategori = strings.TrimSpace(r.FormValue("kategori"))
			deskripsi = strings.TrimSpace(r.FormValue("deskripsi"))

			if latStr := r.FormValue("lokasiLat"); latStr != "" {
				if lat, err := strconv.ParseFloat(latStr, 64); err == nil {
					lokasiLat = &lat
				}
			}
			if lngStr := r.FormValue("lokasiLng"); lngStr != "" {
				if lng, err := strconv.ParseFloat(lngStr, 64); err == nil {
					lokasiLng = &lng
				}
			}

			// Foto hanya divalidasi di sini; disimpan setelah semua validasi lain lolos agar tidak ada file yatim.
			files := r.MultipartForm.File["photos"]
			if len(files) > maxReportPhotos {
				badInput(w, fmt.Sprintf("Maksimal %d foto per laporan.", maxReportPhotos))
				return
			}
			for _, fHeader := range files {
				p, msg := readImage(fHeader, reportPhotoRule)
				if msg != "" {
					badInput(w, msg)
					return
				}
				photos = append(photos, p)
			}
		} else {
			// Fallback ke JSON payload
			var req CreateReportJSONRequest
			r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
			if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
				WriteError(w, http.StatusBadRequest, "invalid request body")
				return
			}
			contractID = req.ContractID
			kategori = strings.TrimSpace(req.Kategori)
			deskripsi = strings.TrimSpace(req.Deskripsi)
			lokasiLat = req.LokasiLat
			lokasiLng = req.LokasiLng
		}

		if contractID <= 0 {
			WriteError(w, http.StatusBadRequest, "contractId wajib diisi")
			return
		}
		if kategori == "" {
			WriteError(w, http.StatusBadRequest, "kategori kejanggalan wajib dipilih")
			return
		}
		if len(deskripsi) < 15 {
			WriteError(w, http.StatusBadRequest, "deskripsi laporan minimal 15 karakter")
			return
		}
		// FE menggabungkan "[pasal] teks - Lokasi: ..." ke deskripsi (tidak ada kolom pasal/lokasi teks), jadi batasnya longgar.
		if utf8.RuneCountInString(deskripsi) > maxReportDeskripsi {
			WriteErrorCode(w, http.StatusBadRequest, "INVALID_INPUT", "deskripsi laporan maksimal 5000 karakter")
			return
		}
		if utf8.RuneCountInString(kategori) > 255 {
			WriteErrorCode(w, http.StatusBadRequest, "INVALID_INPUT", "kategori maksimal 255 karakter")
			return
		}

		// Anti-spam laporan warga per akun (SWOT #2). Tanpa Redis tetap dibatasi in-memory.
		if !usecase.Allow(r.Context(), d.Limiter, usecase.KeyRLReport(userID), usecase.LimitReportPerHr, usecase.WindowReportRL) {
			w.Header().Set("Retry-After", strconv.Itoa(int(usecase.WindowReportRL.Seconds())))
			WriteErrorCode(w, http.StatusTooManyRequests, "RATE_LIMITED", "batas laporan tercapai (maks. 5 per jam), coba lagi nanti")
			return
		}

		for _, p := range photos {
			rnd := make([]byte, 16)
			if _, err := rand.Read(rnd); err != nil {
				WriteError(w, http.StatusInternalServerError, "Gagal menyimpan foto.")
				return
			}
			// Ekstensi dan mime dari hasil sniff isi file, bukan dari nama/header klien.
			key := fmt.Sprintf("reports/%s/%s%s", time.Now().UTC().Format("2006/01"), hex.EncodeToString(rnd), reportPhotoExt[p.mime])
			saved, err := d.Storage.Save(r.Context(), key, bytes.NewReader(p.data), int64(len(p.data)), p.mime)
			if err != nil {
				log.Printf("laporan: simpan %s gagal: %v", key, err)
				WriteError(w, http.StatusInternalServerError, "Gagal menyimpan foto.")
				return
			}
			fID, err := d.Store.SaveUploadedFile(r.Context(), saved, p.mime, int64(len(p.data)), userID)
			if err != nil {
				log.Printf("laporan: catat %s gagal: %v", saved, err)
				WriteError(w, http.StatusInternalServerError, "Gagal menyimpan foto.")
				return
			}
			fileIDs = append(fileIDs, fID)
		}

		reportInput := domain.CitizenReport{
			ContractID:    contractID,
			PelaporUserID: userID,
			Kategori:      kategori,
			Deskripsi:     deskripsi,
			LokasiLat:     lokasiLat,
			LokasiLng:     lokasiLng,
		}

		created, err := d.Store.CreateCitizenReport(r.Context(), reportInput, fileIDs)
		if err != nil {
			if errors.Is(err, domain.ErrNotFound) {
				WriteError(w, http.StatusNotFound, "kontrak tidak ditemukan")
				return
			}
			WriteError(w, http.StatusInternalServerError, "gagal menyimpan laporan pengaduan")
			return
		}

		WriteJSON(w, http.StatusCreated, created)
	}
}

// HandleListReports mengembalikan laporan dalam cakupan pemanggil (deny-by-default, lihat store.ListCitizenReports):
// warga = laporan sendiri; kades/perangkat/BPD = desanya; inspektorat/admin daerah = wilayahnya; role lain = kosong.
// Identitas pelapor hanya terlihat oleh pelapor sendiri.
func HandleListReports(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sc := scopeOf(r)
		if sc.UserID <= 0 {
			WriteError(w, http.StatusUnauthorized, "pengguna tidak terautentikasi")
			return
		}

		filter := usecase.ListReportsFilter{Scope: sc, Search: r.URL.Query().Get("q")}

		// villageId hanya mempersempit cakupan (di-AND dengan scope), jadi tidak bisa membuka desa di luar cakupan.
		if vID, err := strconv.ParseInt(r.URL.Query().Get("villageId"), 10, 64); err == nil && vID > 0 {
			filter.VillageID = vID
		}

		if cParam := r.URL.Query().Get("contractId"); cParam != "" {
			if cID, err := strconv.ParseInt(cParam, 10, 64); err == nil && cID > 0 {
				filter.ContractID = &cID
			}
		}

		if sParam := r.URL.Query().Get("status"); sParam != "" {
			st := domain.ReportStatus(sParam)
			filter.Status = &st
		}

		reports, err := d.Store.ListCitizenReports(r.Context(), filter)
		if err != nil {
			WriteError(w, http.StatusInternalServerError, "gagal memuat daftar laporan: "+err.Error())
			return
		}

		WriteJSON(w, http.StatusOK, reports)
	}
}

// HandleListMyReports adalah alias untuk kompatibilitas mundur.
func HandleListMyReports(d *Deps) http.HandlerFunc {
	return HandleListReports(d)
}

// HandleListContractReports mengembalikan seluruh laporan warga pada suatu kontrak untuk peran Kades/BPD/Inspektorat dengan validasi kepemilikan desa (anti-IDOR).
func HandleListContractReports(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		idStr := r.PathValue("id")
		contractID, err := strconv.ParseInt(idStr, 10, 64)
		if err != nil {
			parts := strings.Split(idStr, "-")
			if len(parts) > 0 {
				contractID, _ = strconv.ParseInt(parts[len(parts)-1], 10, 64)
			}
		}
		if contractID <= 0 {
			WriteError(w, http.StatusBadRequest, "parameter ID kontrak tidak valid")
			return
		}

		sc := scopeOf(r)
		if sc.Role != domain.RoleKades && sc.Role != domain.RolePerangkatDesa && sc.Role != domain.RoleBPD && sc.Role != domain.RoleInspektorat {
			WriteError(w, http.StatusForbidden, "hanya perangkat desa, BPD, atau inspektorat yang dapat melihat daftar laporan kontrak")
			return
		}

		reports, err := d.Store.ListCitizenReportsByContract(r.Context(), contractID, sc)
		if err != nil {
			if errors.Is(err, domain.ErrNotFound) {
				WriteError(w, http.StatusNotFound, "kontrak tidak ditemukan")
				return
			}
			if errors.Is(err, domain.ErrForbidden) {
				WriteError(w, http.StatusForbidden, "Anda tidak memiliki akses melihat laporan kontrak desa lain")
				return
			}
			WriteError(w, http.StatusInternalServerError, "gagal memuat daftar laporan kontrak: "+err.Error())
			return
		}

		WriteJSON(w, http.StatusOK, reports)
	}
}

// HandleGetReportDetail mengembalikan detail laporan beserta hak akses dan perlindungan identitas pelapor.
func HandleGetReportDetail(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		idStr := r.PathValue("id")
		reportID, err := strconv.ParseInt(idStr, 10, 64)
		if err != nil || reportID <= 0 {
			WriteError(w, http.StatusBadRequest, "parameter ID laporan tidak valid")
			return
		}

		report, err := d.Store.GetCitizenReportByID(r.Context(), reportID, scopeOf(r))
		if err != nil {
			// Laporan di luar cakupan juga 404 (bukan 403) agar id tidak bisa ditebak.
			writeDomainErr(w, err, "laporan pengaduan tidak ditemukan")
			return
		}

		WriteJSON(w, http.StatusOK, report)
	}
}
