package handlers

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// DTO untuk modul kontrak

type ContractOptionItem struct {
	Value       string `json:"value"`
	Label       string `json:"label"`
	Description string `json:"description,omitempty"`
}

type ContractOptionsResponse struct {
	JenisKontrak    []ContractOptionItem `json:"jenisKontrak"`
	MetodePemilihan []ContractOptionItem `json:"metodePemilihan"`
	SkemaPembayaran []ContractOptionItem `json:"skemaPembayaran"`
	// LegalReferences: daftar dasar hukum yang sah (juga yang dikirim ke AI).
	LegalReferences []domain.LegalReference `json:"legalReferences"`
	// Clauses: template pasal clause_library untuk ?jenis= (kosong bila jenis tidak diisi/tidak ada template).
	Clauses []domain.LibraryClause `json:"clauses"`
}

type WizardQuestionsRequest struct {
	Jenis          string `json:"jenis"`
	CounterpartyID int64  `json:"counterpartyId,omitempty"`
}

type WizardQuestionsResponse struct {
	Jenis      string                  `json:"jenis"`
	VendorName string                  `json:"vendorName,omitempty"`
	Questions  []domain.WizardQuestion `json:"questions"`
}

type WizardPreviewRequest struct {
	CounterpartyID   int64          `json:"counterpartyId"`
	Jenis            string         `json:"jenis"`
	Judul            string         `json:"judul"`
	Nilai            float64        `json:"nilai"`
	Tenggat          string         `json:"tenggat"` // "YYYY-MM-DD"
	SkemaPembayaran  string         `json:"skemaPembayaran"`
	MetodePemilihan  string         `json:"metodePemilihan"`
	JawabanForm      map[string]any `json:"jawabanForm"`
	DrafTeksOverride string         `json:"drafTeksOverride,omitempty"`
	Model            string         `json:"model,omitempty"` // "provider:model" dari GET /ai/status; kosong = otomatis
	// Clauses: pasal yang sudah disunting di wizard. Bila diisi, pasal ini hanya diaudit ulang (tanpa menyusun draf baru).
	Clauses []domain.Clause `json:"clauses,omitempty"`
}

type CreateContractPayload struct {
	CounterpartyID   int64          `json:"counterpartyId"`
	Jenis            string         `json:"jenis"`
	Judul            string         `json:"judul"`
	Nilai            float64        `json:"nilai"`
	Tenggat          string         `json:"tenggat"` // "YYYY-MM-DD"
	SkemaPembayaran  string         `json:"skemaPembayaran"`
	MetodePemilihan  string         `json:"metodePemilihan"`
	JawabanForm      map[string]any `json:"jawabanForm"`
	DrafTeksOverride string         `json:"drafTeksOverride,omitempty"`
	Sumber           string          `json:"sumber,omitempty"` // "ai" (default) | "manual"
	Clauses          []domain.Clause `json:"clauses,omitempty"`
}

type CreateContractRequest struct {
	ContractNumber string `json:"contractNumber"`
	Title          string `json:"title"`
	Category       string `json:"category"`
	VendorName     string `json:"vendorName"`
	Amount         int64  `json:"amount"`
	Volume         string `json:"volume"`
	FiscalYear     int    `json:"fiscalYear"`
	ContractText   string `json:"contractText"`
}

type VerifyContractRequest struct {
	ContractText string `json:"contractText"`
}

type AuditResponse struct {
	IntegrityScore     float64               `json:"integrityScore"`
	MandatoryFulfilled int                   `json:"mandatoryFulfilled"`
	TotalMandatory     int                   `json:"totalMandatory"`
	SHA256Hash         string                `json:"sha256Hash"`
	Summary            string                `json:"summary"`
	Model              string                `json:"model"`
	Findings           []domain.AuditFinding `json:"findings"`
}

// Handlers untuk modul kontrak

// HandleGetContractOptions mengembalikan daftar opsi enumerasi jenis kontrak, metode pemilihan, dan skema termin.
func HandleGetContractOptions(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		res := ContractOptionsResponse{
			JenisKontrak: []ContractOptionItem{
				{Value: "pengadaan", Label: "Pengadaan Barang & Jasa", Description: "Pengadaan barang fisik, material, atau pekerjaan konstruksi desa"},
				{Value: "hibah", Label: "Perjanjian Hibah Desa", Description: "Bantuan belanja hibah barang/uang kepada masyarakat atau kelompok desa"},
				{Value: "kerja_sama_bumdes", Label: "Kerja Sama BUMDes", Description: "Kemitraan usaha produktif dan bagi hasil bersama BUMDes"},
				{Value: "sewa_aset", Label: "Sewa Pemanfaatan Aset", Description: "Sewa tanah kas desa, gedung serbaguna, atau kios desa"},
				{Value: "umkm", Label: "Kemitraan UMKM Lokal", Description: "Pengadaan langsung ramah UMKM lokal desa"},
			},
			MetodePemilihan: []ContractOptionItem{
				{Value: "pengadaan_langsung", Label: "Pengadaan Langsung", Description: "Untuk nilai s.d ambang batas peraturan daerah"},
				{Value: "permintaan_penawaran", Label: "Permintaan Penawaran", Description: "Membandingkan minimal 2 penawaran penyedia"},
				{Value: "lelang_desa", Label: "Tender / Lelang Desa", Description: "Pengadaan terbuka skala besar di atas batas pengadaan langsung"},
				{Value: "swakelola", Label: "Swakelola Bersama Masyarakat", Description: "Dikerjakan gotong royong dengan partisipasi warga"},
			},
			SkemaPembayaran: []ContractOptionItem{
				{Value: "sekaligus", Label: "Pembayaran Sekaligus (100%)", Description: "Dibayar penuh setelah seluruh pekerjaan rampung & BAST disahkan"},
				{Value: "termin", Label: "Pembayaran Bertahap (Termin)", Description: "Dibayar bertahap sesuai progres fisik (misal: 30%, 70%, 100%)"},
				{Value: "uang_muka_termin", Label: "Uang Muka & Termin", Description: "Pemberian uang muka maksimal sesuai aturan daerah diikuti termin"},
			},
		}

		_, _, vID := ClaimsFromContext(r.Context())
		opts, err := loadDraftingOptions(r, d, vID)
		if err != nil {
			slog.Error("gagal memuat opsi drafting", "err", err)
			WriteError(w, http.StatusInternalServerError, "gagal memuat opsi kontrak")
			return
		}
		res.LegalReferences = opts.LegalReferences
		res.Clauses = []domain.LibraryClause{}
		if jenis := domain.ContractJenis(strings.ToLower(strings.TrimSpace(r.URL.Query().Get("jenis")))); jenis.Valid() {
			// Tanpa jawaban wizard: pasal dengan token {{...}}; dengan ?judul=&nilai=&tenggat=&skemaPembayaran=&lingkup=
			// pasal sudah terisi, sama dengan yang akan disimpan (POST /contracts tetap mengisi token yang tersisa).
			res.Clauses = append([]domain.LibraryClause(nil), usecase.TemplateWithPlaceholders(opts.Template(jenis)).Clauses...)
			if p, ok := placeholderQuery(r); ok {
				for i := range res.Clauses {
					c := &res.Clauses[i]
					c.Judul, c.Isi = usecase.FillPlaceholderText(c.Judul, p), usecase.FillPlaceholderText(c.Isi, p)
				}
			}
		}

		WriteJSON(w, http.StatusOK, res)
	}
}

// HandleWizardQuestions mengembalikan form kuesioner dinamis untuk jenis kontrak tertentu.
func HandleWizardQuestions(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req WizardQuestionsRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			WriteError(w, http.StatusBadRequest, "invalid request body")
			return
		}

		rawJenis := strings.ToLower(strings.TrimSpace(req.Jenis))
		jenis := domain.ContractJenis(rawJenis)
		if !jenis.Valid() {
			WriteError(w, http.StatusBadRequest, "jenis kontrak tidak valid")
			return
		}

		vendorName := ""
		if req.CounterpartyID > 0 {
			if cp, err := d.Store.CounterpartyByID(r.Context(), req.CounterpartyID); err == nil {
				vendorName = cp.Nama
			}
		}

		questions := usecase.GenerateWizardQuestions(jenis, vendorName)
		WriteJSON(w, http.StatusOK, WizardQuestionsResponse{
			Jenis:      string(jenis),
			VendorName: vendorName,
			Questions:  questions,
		})
	}
}

// HandleWizardPreview menghasilkan draf teks kontrak dan skor audit awal tanpa menyimpan ke database.
func HandleWizardPreview(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		uid, role, vID := ClaimsFromContext(r.Context())
		if role != domain.RoleKades && role != domain.RoleAdminDaerah {
			WriteError(w, http.StatusForbidden, "hanya kepala desa yang dapat melakukan pratinjau draf kontrak")
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxDraftBody)
		var req WizardPreviewRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			WriteError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		if !validAIModel(req.Model) {
			WriteError(w, http.StatusBadRequest, "model AI tidak valid")
			return
		}
		if !validEditedClauses(req.Clauses) {
			WriteError(w, http.StatusBadRequest, "pasal tidak valid: kode pasal wajib diisi dan unik, isi tidak boleh kosong (maks. 60 pasal)")
			return
		}

		rawJenis := strings.ToLower(strings.TrimSpace(req.Jenis))
		jenis := domain.ContractJenis(rawJenis)
		if !jenis.Valid() {
			WriteError(w, http.StatusBadRequest, "jenis kontrak tidak valid")
			return
		}

		if req.CounterpartyID <= 0 {
			WriteError(w, http.StatusBadRequest, "counterpartyId is required")
			return
		}

		cp, err := d.Store.CounterpartyByID(r.Context(), req.CounterpartyID)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "rekanan/pihak kedua tidak ditemukan")
			return
		}

		tenggat, _ := time.Parse("2006-01-02", req.Tenggat)
		if tenggat.IsZero() {
			tenggat = time.Now().AddDate(0, 1, 0)
		}
		params := draftParams(r, d, uid, jenis, req.Judul, cp, req.Nilai, tenggat, req.SkemaPembayaran, req.MetodePemilihan, req.JawabanForm)

		opts, err := loadDraftingOptions(r, d, vID)
		if err != nil {
			slog.Error("gagal memuat opsi drafting", "err", err)
			WriteError(w, http.StatusInternalServerError, "gagal memuat template kontrak")
			return
		}
		tpl := usecase.TemplateOrRule(opts.Template(jenis), params)

		var clauses []domain.Clause
		draftModel := "manual"
		draftText := strings.TrimSpace(req.DrafTeksOverride)
		if len(req.Clauses) > 0 {
			clauses, draftModel = req.Clauses, "disunting"
			draftText = usecase.ComposeContractText(params, clauses)
		} else if draftText != "" {
			clauses = usecase.ClausesFromText(draftText)
		} else {
			in := draftInput(jenis, params, tpl, opts.LegalReferences)
			in.Model = req.Model
			out, err := usecase.DraftClauses(r.Context(), d.AIEngine, in, tpl)
			if err != nil {
				WriteAIError(w, err)
				return
			}
			clauses, draftModel = out.Clauses, out.Model
			draftText = usecase.ComposeContractText(params, clauses)
		}

		// Draf yang sudah jadi tidak dibuang hanya karena audit gagal: kembalikan dengan auditTersedia=false.
		auditOK, auditMsg := true, ""
		ain := auditInput(jenis, clauses, tpl, opts)
		ain.Model = req.Model
		audit, err := usecase.AuditClauses(r.Context(), d.AIEngine, d.Cache, ain)
		if err != nil {
			slog.Warn("audit AI gagal saat pratinjau, draf tetap dikembalikan", "err", err)
			auditOK, auditMsg = false, "Audit AI belum tersedia. Draf tetap bisa disunting; jalankan audit ulang nanti."
			if errors.Is(err, usecase.ErrAIUnavailable) {
				auditMsg = usecase.AIUnavailableMessage(err)
			}
			audit = domain.AuditResult{Findings: []domain.AuditFinding{}}
		}

		WriteJSON(w, http.StatusOK, domain.ContractDraftPreview{
			Judul:              req.Judul,
			Jenis:              string(jenis),
			Nilai:              req.Nilai,
			TeksDraf:           draftText,
			SHA256Hash:         usecase.HashText(draftText),
			IntegrityScore:     audit.Score,
			MandatoryFulfilled: audit.Fulfilled,
			TotalMandatory:     audit.Total,
			Summary:            audit.Summary,
			AuditModel:         audit.Model,
			Findings:           audit.Findings,
			Clauses:            clauses,
			DraftModel:         draftModel,
			AuditTersedia:      auditOK,
			AuditPesan:         auditMsg,
		})
	}
}

// HandleCreateContractWizard memvalidasi otorisasi kades dan menyimpan kontrak baru secara atomik.
func HandleCreateContractWizard(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		uid, role, vID := ClaimsFromContext(r.Context())
		if role != domain.RoleKades {
			WriteError(w, http.StatusForbidden, "hanya kepala desa yang berhak membuat kontrak")
			return
		}
		if vID == nil || *vID <= 0 {
			WriteError(w, http.StatusBadRequest, "villageId is required for kades contract creation")
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxDraftBody)
		var req CreateContractPayload
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			WriteError(w, http.StatusBadRequest, "invalid request body")
			return
		}

		judul := strings.TrimSpace(req.Judul)
		if len(judul) < 3 {
			WriteError(w, http.StatusBadRequest, "judul kontrak minimal 3 karakter")
			return
		}

		rawJenis := strings.ToLower(strings.TrimSpace(req.Jenis))
		jenis := domain.ContractJenis(rawJenis)
		if !jenis.Valid() {
			WriteError(w, http.StatusBadRequest, "jenis kontrak tidak valid")
			return
		}

		if req.CounterpartyID <= 0 {
			WriteError(w, http.StatusBadRequest, "counterpartyId is required")
			return
		}

		cp, err := d.Store.CounterpartyByID(r.Context(), req.CounterpartyID)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "rekanan/pihak kedua tidak ditemukan")
			return
		}

		if req.Nilai <= 0 {
			WriteError(w, http.StatusBadRequest, "nilai kontrak harus lebih besar dari 0")
			return
		}

		tenggat, err := time.Parse("2006-01-02", req.Tenggat)
		if err != nil {
			tenggat = time.Now().AddDate(0, 1, 0)
		}

		sumber := strings.ToLower(strings.TrimSpace(req.Sumber))
		if sumber == "" {
			sumber = "ai"
		}
		if sumber != "ai" && sumber != "manual" {
			WriteError(w, http.StatusBadRequest, "sumber harus 'ai' atau 'manual'")
			return
		}

		opts, err := loadDraftingOptions(r, d, vID)
		if err != nil {
			slog.Error("gagal memuat opsi drafting", "err", err)
			WriteError(w, http.StatusInternalServerError, "gagal memuat template kontrak")
			return
		}
		params := draftParams(r, d, uid, jenis, judul, cp, req.Nilai, tenggat, req.SkemaPembayaran, req.MetodePemilihan, req.JawabanForm)
		tpl := usecase.TemplateOrRule(opts.Template(jenis), params)

		// Pasal dari editor/wizard (jalur manual boleh kosong = mulai dari template kosong).
		// Token isian dari GET /contracts/options diganti jawaban wizard sebelum disimpan.
		var clauses []domain.Clause
		draftText := usecase.FillPlaceholderText(strings.TrimSpace(req.DrafTeksOverride), params)
		switch {
		case len(req.Clauses) > 0 || sumber == "manual":
			if clauses, err = usecase.NormalizeClauses(usecase.FillPlaceholders(req.Clauses, params), usecase.LegalRefIDs(opts.LegalReferences)); err != nil {
				writeInvalid(w, err)
				return
			}
			draftText = usecase.ComposeContractText(params, clauses)
		case draftText == "":
			clauses = usecase.RuleDraftClauses(params)
			draftText = usecase.ComposeContractText(params, clauses)
		}
		auditClauses := clauses
		if auditClauses == nil {
			auditClauses = usecase.ClausesFromText(draftText)
		}

		// Jalur manual tidak bergantung pada AI: bila audit gagal, kontrak tetap tersimpan sebagai draf tanpa audit
		// (tidak ada skor pengganti dari rule engine); FE menjalankan "Audit ulang" lewat POST /contracts/{id}/audit.
		audit, err := usecase.AuditClauses(r.Context(), d.AIEngine, d.Cache, auditInput(jenis, auditClauses, tpl, opts))
		if err != nil {
			slog.Warn("audit AI gagal saat membuat kontrak, disimpan tanpa audit", "err", err)
			audit = domain.AuditResult{Findings: []domain.AuditFinding{}}
		}

		createParams := usecase.CreateContractParams{
			VillageID:       *vID,
			CounterpartyID:  req.CounterpartyID,
			Jenis:           jenis,
			Judul:           judul,
			Nilai:           req.Nilai,
			Tenggat:         tenggat,
			SkemaPembayaran: req.SkemaPembayaran,
			MetodePemilihan: req.MetodePemilihan,
			JawabanForm:     req.JawabanForm,
			IsiTeks:         draftText,
			CreatedBy:       uid,
			IntegrityScore:  audit.Score,
			SHA256Hash:      usecase.HashText(draftText),
			AuditModel:      audit.Model,
			AuditFindings:   audit.Findings,
			Sumber:          sumber,
			Clauses:         clauses,
			ActorIP:         ClientIP(r, d.TrustedProxies),
		}

		detail, err := d.Store.CreateContractWithDetails(r.Context(), createParams)
		if err != nil {
			slog.Error("gagal membuat kontrak", "err", err)
			WriteError(w, http.StatusInternalServerError, "gagal menyimpan kontrak")
			return
		}

		usecase.InvalidateMetrics(r.Context(), d.Cache)
		WriteJSON(w, http.StatusCreated, detail)
	}
}

// HandleListContracts mengambil daftar kontrak yang difilter berdasar desa/role.
func HandleListContracts(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		search := r.URL.Query().Get("q")
		list, err := d.Store.ListContracts(r.Context(), scopeOf(r), search)
		if err != nil {
			WriteError(w, http.StatusInternalServerError, "failed to query contracts: "+err.Error())
			return
		}
		WriteJSON(w, http.StatusOK, list)
	}
}

// HandleGetContract mengambil data spesifik kontrak dengan validasi otorisasi IDOR.
func HandleGetContract(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		contract, err := d.Store.ContractByID(r.Context(), r.PathValue("id"), scopeOf(r))
		if err != nil {
			writeDomainErr(w, err, "kontrak tidak ditemukan")
			return
		}
		WriteJSON(w, http.StatusOK, contract)
	}
}

// HandleAuditContract menjalankan audit teks kontrak melalui AI Engine atau fallback.
func HandleAuditContract(d *Deps) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, maxDraftBody)
		var req VerifyContractRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			WriteError(w, http.StatusBadRequest, "invalid request body")
			return
		}

		if strings.TrimSpace(req.ContractText) == "" || len(req.ContractText) > 50_000 {
			WriteError(w, http.StatusBadRequest, "contractText wajib diisi (maks. 50.000 karakter)")
			return
		}

		audit, err := usecase.AuditText(r.Context(), d.AIEngine, d.Cache, "", req.ContractText)
		if err != nil {
			WriteAIError(w, err)
			return
		}
		WriteJSON(w, http.StatusOK, AuditResponse{
			IntegrityScore:     audit.Score,
			MandatoryFulfilled: audit.Fulfilled,
			TotalMandatory:     audit.Total,
			SHA256Hash:         usecase.HashText(req.ContractText),
			Summary:            audit.Summary,
			Model:              audit.Model,
			Findings:           audit.Findings,
		})
	}
}

// placeholderQuery membaca jawaban wizard dari query GET /contracts/options; ok=false bila tidak ada satu pun.
func placeholderQuery(r *http.Request) (usecase.CreateContractDraftParams, bool) {
	q := r.URL.Query()
	p := usecase.CreateContractDraftParams{
		Judul:           strings.TrimSpace(q.Get("judul")),
		SkemaPembayaran: strings.TrimSpace(q.Get("skemaPembayaran")),
	}
	if l := strings.TrimSpace(q.Get("lingkup")); l != "" {
		p.JawabanForm = map[string]any{"lingkup_pekerjaan": l}
	}
	if n, err := strconv.ParseFloat(q.Get("nilai"), 64); err == nil && n > 0 {
		p.Nilai = n
	}
	if t, err := time.Parse("2006-01-02", q.Get("tenggat")); err == nil {
		p.Tenggat = t
	}
	ok := p.Judul != "" || p.SkemaPembayaran != "" || p.JawabanForm != nil || p.Nilai > 0 || !p.Tenggat.IsZero()
	return p, ok
}

// validEditedClauses: pasal dari wizard boleh kosong (berarti susun draf baru); bila ada, kode unik dan isi terisi.
func validEditedClauses(cs []domain.Clause) bool {
	if len(cs) > 60 {
		return false
	}
	seen := make(map[string]bool, len(cs))
	for _, c := range cs {
		k := strings.TrimSpace(c.KodePasal)
		if k == "" || seen[k] || strings.TrimSpace(c.Isi) == "" {
			return false
		}
		seen[k] = true
	}
	return true
}
