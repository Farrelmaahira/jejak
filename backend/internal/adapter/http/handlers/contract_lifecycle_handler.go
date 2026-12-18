package handlers

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// DTO Payloads untuk Contract Lifecycle

type ReviseContractPayload struct {
	JawabanForm      map[string]any `json:"jawabanForm"`
	DrafTeksOverride string         `json:"drafTeksOverride,omitempty"`
	// Clauses diisi editor pasal manual: pasal bisa ditambah, dihapus, diurutkan ulang (versi sumber='manual').
	Clauses *[]domain.Clause `json:"clauses,omitempty"`
}

type SubmitContractReviewPayload struct {
	ClauseID  *int64 `json:"clauseId,omitempty"`
	KodePasal string `json:"kodePasal,omitempty"` // dipakai FE; diselesaikan ke clause_id versi terbaru
	Komentar  string `json:"komentar"`
	Status    string `json:"status"` // "setuju" | "minta_revisi" | "komentar"
}

type SignContractJSONPayload struct {
	Metode        string `json:"metode,omitempty"`        // diabaikan: selalu "simulasi" (belum ada integrasi PSrE)
	Referensi     string `json:"referensi,omitempty"`     // referensi bebas (maks. 100), bukan kunci file ttd/
	MeteraiSerial string `json:"meteraiSerial,omitempty"` // nomor seri e-meterai, hanya pihak pertama (desa)
}

// Gambar tanda tangan: PNG/JPG/WEBP hasil sniff, maks. 1 MB, disimpan di ttd/ dan dilayani GET /files/{id} sesuai cakupan kontrak.
const maxSignatureBytes = 1 << 20

var signatureRule = uploadRule{max: maxSignatureBytes, tooBig: "Ukuran gambar tanda tangan maksimal 1 MB.",
	badType: "Tanda tangan harus berupa PNG, JPG, atau WEBP."}

type SignContractResponse struct {
	Signature domain.Signature     `json:"signature"`
	Seal      *domain.DocumentSeal `json:"seal,omitempty"`
	IsSealed  bool                 `json:"isSealed"`
	Message   string               `json:"message"`
}

// HandleReviseContract menangani revisi draf kontrak oleh Kades (membuat versi N+1).
func HandleReviseContract(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, role, userVillageID := ClaimsFromContext(r.Context())
		if role != domain.RoleKades {
			WriteError(w, http.StatusForbidden, "hanya Kepala Desa yang berhak merevisi draf kontrak")
			return
		}

		contractIDStr := r.PathValue("id")
		contractID, err := strconv.ParseInt(contractIDStr, 10, 64)
		if err != nil || contractID <= 0 {
			WriteError(w, http.StatusBadRequest, "ID kontrak tidak valid")
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxDraftBody)
		var req ReviseContractPayload
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			WriteError(w, http.StatusBadRequest, "payload JSON revisi kontrak tidak valid")
			return
		}

		if req.Clauses == nil && len(req.JawabanForm) == 0 && strings.TrimSpace(req.DrafTeksOverride) == "" {
			WriteError(w, http.StatusBadRequest, "clauses, jawabanForm, atau drafTeksOverride wajib diisi")
			return
		}

		// Kades tanpa desa tidak boleh merevisi apa pun (store hanya memeriksa desa bila > 0).
		if userVillageID == nil || *userVillageID <= 0 {
			WriteError(w, http.StatusForbidden, "akun Kepala Desa belum terikat ke desa")
			return
		}
		villageID := *userVillageID

		params := usecase.ReviseContractParams{
			ContractID:       contractID,
			KadesUserID:      userID,
			VillageID:        villageID,
			JawabanForm:      req.JawabanForm,
			DrafTeksOverride: req.DrafTeksOverride,
			ActorIP:          ClientIP(r, d.TrustedProxies),
		}
		if req.Clauses != nil {
			if len(*req.Clauses) == 0 {
				WriteError(w, http.StatusBadRequest, "versi manual minimal berisi 1 pasal")
				return
			}
			opts, err := loadDraftingOptions(r, d, userVillageID)
			if err != nil {
				slog.Error("gagal memuat opsi drafting", "err", err)
				WriteError(w, http.StatusInternalServerError, "gagal memuat daftar dasar hukum")
				return
			}
			if params.Clauses, err = usecase.NormalizeClauses(*req.Clauses, usecase.LegalRefIDs(opts.LegalReferences)); err != nil {
				writeInvalid(w, err)
				return
			}
		}

		version, err := d.Store.ReviseContract(r.Context(), params)
		if err != nil {
			if errors.Is(err, domain.ErrNotFound) {
				WriteError(w, http.StatusNotFound, "kontrak tidak ditemukan")
				return
			}
			if errors.Is(err, domain.ErrForbidden) {
				WriteError(w, http.StatusForbidden, "Anda tidak berhak merevisi kontrak desa lain")
				return
			}
			if errors.Is(err, domain.ErrContractNotEditable) {
				WriteErrorCode(w, http.StatusConflict, "CONTRACT_LOCKED", "kontrak tidak dapat direvisi karena sudah ditandatangani atau ditutup")
				return
			}
			slog.Error("gagal merevisi kontrak", "contract_id", contractID, "err", err)
			WriteError(w, http.StatusInternalServerError, "gagal merevisi draf kontrak")
			return
		}

		usecase.InvalidateMetrics(r.Context(), d.Cache)
		WriteJSON(w, http.StatusOK, version)
	}
}

// HandleGetContractLifecycle mengambil detail kontrak beserta seluruh riwayat versi, tanggapan, dan tanda tangan.
func HandleGetContractLifecycle(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, role, userVillageID := ClaimsFromContext(r.Context())
		if role != domain.RoleKades && role != domain.RolePerangkatDesa && role != domain.RoleBPD && role != domain.RoleInspektorat && role != domain.RolePenyedia {
			WriteError(w, http.StatusForbidden, "role tidak memiliki akses ke siklus hidup kontrak")
			return
		}

		contractIDStr := r.PathValue("id")
		contractID, err := strconv.ParseInt(contractIDStr, 10, 64)
		if err != nil || contractID <= 0 {
			WriteError(w, http.StatusBadRequest, "ID kontrak tidak valid")
			return
		}

		lifecycle, err := d.Store.GetContractLifecycleDetail(r.Context(), contractID, userID, role, userVillageID)
		if err != nil {
			if errors.Is(err, domain.ErrNotFound) {
				WriteError(w, http.StatusNotFound, "kontrak tidak ditemukan")
				return
			}
			if errors.Is(err, domain.ErrForbidden) {
				WriteError(w, http.StatusForbidden, "akses ditolak: Anda tidak memiliki wewenang pada kontrak ini")
				return
			}
			WriteError(w, http.StatusInternalServerError, "gagal memuat data siklus hidup kontrak: "+err.Error())
			return
		}

		WriteJSON(w, http.StatusOK, lifecycle)
	}
}

// HandleSubmitContractReview menangani tanggapan persetujuan atau permintaan revisi dari rekanan/penyedia.
func HandleSubmitContractReview(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, role, _ := ClaimsFromContext(r.Context())
		if role != domain.RolePenyedia {
			WriteError(w, http.StatusForbidden, "hanya rekanan/penyedia yang berhak mengirimkan ulasan kontrak")
			return
		}

		contractIDStr := r.PathValue("id")
		contractID, err := strconv.ParseInt(contractIDStr, 10, 64)
		if err != nil || contractID <= 0 {
			WriteError(w, http.StatusBadRequest, "ID kontrak tidak valid")
			return
		}

		var req SubmitContractReviewPayload
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			WriteError(w, http.StatusBadRequest, "payload JSON ulasan tidak valid")
			return
		}

		status, komentar, err := usecase.NormalizeReview(req.Status, req.Komentar, req.ClauseID)
		if err != nil {
			writeDomainErr(w, err, "kontrak tidak ditemukan")
			return
		}

		params := usecase.SubmitReviewParams{
			ContractID:   contractID,
			VendorUserID: userID,
			ClauseID:     req.ClauseID,
			KodePasal:    strings.TrimSpace(req.KodePasal),
			Komentar:     komentar,
			Status:       status,
			ActorIP:      ClientIP(r, d.TrustedProxies),
		}

		review, err := d.Store.SubmitContractReview(r.Context(), params)
		if err != nil {
			// ErrInvalidInput (mis. clauseId bukan pasal versi terbaru) = 400, ErrNotFound = 404, ErrInvalidState = 409.
			writeDomainErr(w, err, "kontrak tidak ditemukan")
			return
		}

		usecase.InvalidateMetrics(r.Context(), d.Cache)
		WriteJSON(w, http.StatusCreated, review)
	}
}

// HandleSignContract menangani pembubuhan tanda tangan bilateral oleh Kades atau Rekanan.
func HandleSignContract(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, role, userVillageID := ClaimsFromContext(r.Context())
		if role != domain.RoleKades && role != domain.RolePenyedia {
			WriteError(w, http.StatusForbidden, "hanya Kepala Desa dan Penyedia yang dapat menandatangani kontrak")
			return
		}

		contractIDStr := r.PathValue("id")
		contractID, err := strconv.ParseInt(contractIDStr, 10, 64)
		if err != nil || contractID <= 0 {
			WriteError(w, http.StatusBadRequest, "ID kontrak tidak valid")
			return
		}

		var storageKey, meteraiRaw string
		var img *reportPhoto
		if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
			r.Body = http.MaxBytesReader(w, r.Body, maxSignatureBytes+64<<10)
			err := r.ParseMultipartForm(2 << 20)
			if r.MultipartForm != nil {
				defer r.MultipartForm.RemoveAll()
			}
			if err != nil {
				badInput(w, signatureRule.tooBig)
				return
			}
			meteraiRaw = r.FormValue("meteraiSerial")
			files := r.MultipartForm.File["signature_image"]
			if len(files) == 0 {
				files = r.MultipartForm.File["file"]
			}
			if len(files) > 1 {
				badInput(w, "kirim satu gambar tanda tangan")
				return
			}
			if len(files) == 1 {
				p, msg := readImage(files[0], signatureRule)
				if msg != "" {
					badInput(w, msg)
					return
				}
				img = &p
			}
		} else {
			var req SignContractJSONPayload
			r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
			if err := json.NewDecoder(r.Body).Decode(&req); err != nil && !errors.Is(err, io.EOF) {
				badInput(w, "payload JSON tanda tangan tidak valid")
				return
			}
			storageKey = strings.TrimSpace(req.Referensi)
			// ttd/ dicadangkan untuk unggahan server: referensi klien tidak boleh menunjuk file tanda tangan orang lain.
			if strings.HasPrefix(storageKey, "ttd/") || utf8.RuneCountInString(storageKey) > 100 {
				badInput(w, "referensi tanda tangan tidak valid (maks. 100 karakter)")
				return
			}
			meteraiRaw = req.MeteraiSerial
		}
		meteraiSerial, err := usecase.NormalizeMeteraiSerial(meteraiRaw)
		if err != nil {
			writeDomainErr(w, err, "")
			return
		}
		if meteraiSerial != "" && role != domain.RoleKades {
			badInput(w, "e-meterai dibubuhkan oleh pihak pertama (desa)")
			return
		}
		if storageKey == "" {
			storageKey = fmt.Sprintf("simulated_sig_user_%d_contract_%d", userID, contractID)
		}

		// Gambar disimpan setelah semua validasi lolos. shortcut: bila tanda tangan lalu ditolak (mis. 409), file ttd/ tertinggal tanpa tautan (hanya pengunggah yang bisa membukanya); bersihkan berkala bila menumpuk.
		var fileID *int64
		if img != nil {
			rnd := make([]byte, 16)
			if _, err := rand.Read(rnd); err != nil {
				WriteError(w, http.StatusInternalServerError, "gagal menyimpan gambar tanda tangan")
				return
			}
			key := fmt.Sprintf("ttd/%s/%s%s", time.Now().UTC().Format("2006/01"), hex.EncodeToString(rnd), reportPhotoExt[img.mime])
			saved, err := d.Storage.Save(r.Context(), key, bytes.NewReader(img.data), int64(len(img.data)), img.mime)
			if err != nil {
				slog.Error("tanda tangan: simpan gambar gagal", "key", key, "err", err)
				WriteError(w, http.StatusInternalServerError, "gagal menyimpan gambar tanda tangan")
				return
			}
			id, err := d.Store.SaveUploadedFile(r.Context(), saved, img.mime, int64(len(img.data)), userID)
			if err != nil {
				slog.Error("tanda tangan: catat gambar gagal", "key", saved, "err", err)
				WriteError(w, http.StatusInternalServerError, "gagal menyimpan gambar tanda tangan")
				return
			}
			storageKey, fileID = saved, &id
		}

		params := usecase.SignContractParams{
			ContractID:    contractID,
			UserID:        userID,
			CallerRole:    role,
			StorageKey:    storageKey,
			FileID:        fileID,
			MeteraiSerial: meteraiSerial,
			Metode:        "simulasi",
			VillageID:     userVillageID,
			ActorIP:       ClientIP(r, d.TrustedProxies),
		}

		sig, seal, err := d.Store.SignContract(r.Context(), params)
		if err != nil {
			if errors.Is(err, domain.ErrNotFound) {
				WriteError(w, http.StatusNotFound, "kontrak tidak ditemukan")
				return
			}
			if errors.Is(err, domain.ErrForbidden) {
				WriteError(w, http.StatusForbidden, "Anda tidak berhak menandatangani kontrak ini")
				return
			}
			if errors.Is(err, domain.ErrConflict) {
				WriteError(w, http.StatusConflict, errMsg(err, domain.ErrConflict, "pihak Anda telah menandatangani versi kontrak ini sebelumnya"))
				return
			}
			if errors.Is(err, domain.ErrContractNotEditable) {
				writeContractLocked(w, "kontrak sudah disegel atau dibatalkan, tidak dapat ditandatangani lagi")
				return
			}
			if errors.Is(err, domain.ErrInvalidState) {
				WriteErrorCode(w, http.StatusConflict, "INVALID_STATE", errMsg(err, domain.ErrInvalidState, "kontrak belum dapat ditandatangani"))
				return
			}
			// error DB tak dikenal: jangan bocorkan pesan mentah ke klien
			slog.Error("gagal menandatangani kontrak", "contract_id", contractID, "err", err)
			WriteError(w, http.StatusInternalServerError, "gagal menyimpan tanda tangan")
			return
		}

		resp := SignContractResponse{
			Signature: sig,
			Seal:      seal,
			IsSealed:  seal != nil,
			Message:   "tanda tangan berhasil dicatat",
		}
		if seal != nil {
			resp.Message = "tanda tangan berhasil dicatat dan dokumen kontrak telah resmi disegel secara otomatis"
		} else {
			resp.Message = "tanda tangan berhasil dicatat, menunggu tanda tangan pihak lawan"
		}

		// status (ditinjau → ditandatangani) dan jumlah kontrak tersegel berubah
		usecase.InvalidateMetrics(r.Context(), d.Cache)
		WriteJSON(w, http.StatusCreated, resp)
	}
}

// HandleAddReviewReply: POST /contracts/{id}/reviews/{reviewId}/replies {isi} — penyedia pihak kedua atau
// kades/perangkat desa kontrak. Di luar cakupan = 404.
func HandleAddReviewReply(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sc := scopeOf(r)
		if !usecase.IsDesa(sc.Role) && sc.Role != domain.RolePenyedia {
			forbid(w, "hanya penyedia atau perangkat desa yang dapat membalas komentar")
			return
		}
		contractID, ok := pathID(w, r, "id")
		if !ok {
			return
		}
		reviewID, ok := pathID(w, r, "reviewId")
		if !ok {
			return
		}
		var req struct {
			Isi string `json:"isi"`
		}
		if !decodeBody(w, r, &req) {
			return
		}
		isi, err := usecase.NormalizeReplyIsi(req.Isi)
		if err != nil {
			writeDomainErr(w, err, "")
			return
		}
		reply, err := d.Store.AddReviewReply(r.Context(), usecase.ReviewReplyParams{Scope: sc, ContractID: contractID, ReviewID: reviewID,
			Isi: isi, ActorIP: ClientIP(r, d.TrustedProxies)})
		if err != nil {
			writeDomainErr(w, err, "kontrak atau komentar tidak ditemukan")
			return
		}
		WriteJSON(w, http.StatusCreated, reply)
	}
}

// HandleResolveReview: POST /contracts/{id}/reviews/{reviewId}/resolve — kades/perangkat desa menandai komentar selesai (204, idempoten).
func HandleResolveReview(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sc := scopeOf(r)
		if !usecase.IsDesa(sc.Role) {
			forbid(w, "hanya perangkat desa yang dapat menandai komentar selesai")
			return
		}
		contractID, ok := pathID(w, r, "id")
		if !ok {
			return
		}
		reviewID, ok := pathID(w, r, "reviewId")
		if !ok {
			return
		}
		if err := d.Store.ResolveReview(r.Context(), usecase.ResolveReviewParams{Scope: sc, ContractID: contractID, ReviewID: reviewID,
			ActorIP: ClientIP(r, d.TrustedProxies)}); err != nil {
			writeDomainErr(w, err, "kontrak atau komentar tidak ditemukan")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
