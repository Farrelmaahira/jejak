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

type reportsMockStore struct {
	usecase.Store
	publicContracts []domain.PublicContractSummary
	contractDetail  domain.PublicContractDetail
	reports         map[int64]domain.CitizenReport
	lastCreated     domain.CitizenReport
	lastFilter      usecase.ListReportsFilter
}

func (m *reportsMockStore) ListPublicContracts(ctx context.Context, villageID int64, search string) ([]domain.PublicContractSummary, error) {
	return m.publicContracts, nil
}

func (m *reportsMockStore) GetPublicContractDetail(ctx context.Context, villageID int64, contractID int64) (domain.PublicContractDetail, error) {
	if m.contractDetail.ID == contractID {
		return m.contractDetail, nil
	}
	return domain.PublicContractDetail{}, domain.ErrNotFound
}

func (m *reportsMockStore) CreateCitizenReport(ctx context.Context, r domain.CitizenReport, fileIDs []int64) (domain.CitizenReport, error) {
	r.ID = 101
	r.Status = domain.ReportStatusDiterima
	r.KodePelacakan = "LAP-20261107-TEST"
	r.DibuatPada = time.Now()
	m.lastCreated = r
	if m.reports == nil {
		m.reports = make(map[int64]domain.CitizenReport)
	}
	m.reports[r.ID] = r
	return r, nil
}

func (m *reportsMockStore) ListCitizenReportsByReporter(ctx context.Context, reporterID int64) ([]domain.CitizenReport, error) {
	var list []domain.CitizenReport
	for _, r := range m.reports {
		if r.PelaporUserID == reporterID {
			list = append(list, r)
		}
	}
	return list, nil
}

// GetCitizenReportByID meniru scope store: kontrak 10 ada di desa 1; di luar cakupan = ErrNotFound.
func (m *reportsMockStore) GetCitizenReportByID(ctx context.Context, reportID int64, sc usecase.Scope) (domain.CitizenReport, error) {
	r, ok := m.reports[reportID]
	if !ok {
		return domain.CitizenReport{}, domain.ErrNotFound
	}
	inVillage := sc.VillageID != nil && *sc.VillageID == 1
	switch sc.Role {
	case domain.RoleWarga:
		ok = r.PelaporUserID == sc.UserID
	case domain.RoleKades, domain.RolePerangkatDesa, domain.RoleBPD:
		ok = inVillage
	case domain.RoleInspektorat:
		ok = true
	default:
		ok = false
	}
	if !ok {
		return domain.CitizenReport{}, domain.ErrNotFound
	}
	r.RedactFor(sc.UserID)
	return r, nil
}

func (m *reportsMockStore) SaveUploadedFile(ctx context.Context, key string, mime string, size int64, uploadedBy int64) (int64, error) {
	return 555, nil
}

func (m *reportsMockStore) ListCitizenReportsByContract(ctx context.Context, contractID int64, sc usecase.Scope) ([]domain.CitizenReport, error) {
	if sc.Role != domain.RoleInspektorat && (sc.VillageID == nil || *sc.VillageID != 1) {
		return nil, domain.ErrForbidden
	}
	var list []domain.CitizenReport
	for _, r := range m.reports {
		if r.ContractID == contractID {
			r.RedactFor(sc.UserID)
			list = append(list, r)
		}
	}
	return list, nil
}

// ListCitizenReports meniru scope store (kontrak 10 di desa 1) dan mencatat filter terakhir.
func (m *reportsMockStore) ListCitizenReports(ctx context.Context, f usecase.ListReportsFilter) ([]domain.CitizenReport, error) {
	m.lastFilter = f
	list := []domain.CitizenReport{}
	for _, r := range m.reports {
		var ok bool
		switch f.Scope.Role {
		case domain.RoleWarga:
			ok = r.PelaporUserID == f.Scope.UserID
		case domain.RoleKades, domain.RolePerangkatDesa, domain.RoleBPD:
			ok = f.Scope.VillageID != nil && *f.Scope.VillageID == 1
		case domain.RoleInspektorat:
			ok = true
		}
		if ok {
			r.RedactFor(f.Scope.UserID)
			list = append(list, r)
		}
	}
	return list, nil
}

func TestReports_Handlers(t *testing.T) {
	mockStore := &reportsMockStore{
		publicContracts: []domain.PublicContractSummary{
			{
				ID:               10,
				Nomor:            "SPK-1-0010",
				Judul:            "Pembangunan Jembatan Desa",
				Jenis:            "pengadaan",
				Nilai:            150000000,
				Status:           "berjalan",
				VillageID:        1,
				VillageName:      "Desa Sukamaju",
				CounterpartyNama: "CV Jaya Konstruksi",
			},
		},
		contractDetail: domain.PublicContractDetail{
			PublicContractSummary: domain.PublicContractSummary{
				ID:        10,
				Nomor:     "SPK-1-0010",
				Judul:     "Pembangunan Jembatan Desa",
				Status:    "berjalan",
				VillageID: 1,
			},
			IsiTeks:     "PASAL 1 - PEKERJAAN\nPASAL 2 - BIAYA",
			KlausulList: []string{"Pasal 1 - Pekerjaan", "Pasal 2 - Biaya"},
		},
		reports: map[int64]domain.CitizenReport{
			100: {
				ID:            100,
				ContractID:    10,
				PelaporUserID: 3,
				PelaporNama:   "Budi Santoso",
				KodePelacakan: "LAP-20261107-EXST",
				Kategori:      "keterlambatan",
				Deskripsi:     "Progres jembatan mangkrak.",
				Status:        domain.ReportStatusDiterima,
			},
		},
	}

	secret := "test-hmac-secret-min16chars"
	deps := &handlers.Deps{
		Store:  mockStore,
		Secret: secret,
	}

	wargaToken, _ := usecase.IssueToken(3, domain.RoleWarga, func(i int64) *int64 { return &i }(1), secret, 1*time.Hour)
	kadesToken, _ := usecase.IssueToken(1, domain.RoleKades, func(i int64) *int64 { return &i }(1), secret, 1*time.Hour)
	otherWargaToken, _ := usecase.IssueToken(99, domain.RoleWarga, func(i int64) *int64 { return &i }(1), secret, 1*time.Hour)
	otherKadesToken, _ := usecase.IssueToken(20, domain.RoleKades, func(i int64) *int64 { return &i }(2), secret, 1*time.Hour)

	authMiddleware := handlers.RequireAuth(secret)

	// 1. Test HandleListPublicContracts
	t.Run("ListPublicContracts", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/public/contracts", nil)
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListPublicContracts(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var list []domain.PublicContractSummary
		if err := json.NewDecoder(w.Body).Decode(&list); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if len(list) != 1 || list[0].ID != 10 {
			t.Errorf("expected 1 contract with ID 10")
		}
	})

	// 2. Test HandleGetPublicContractDetail
	t.Run("GetPublicContractDetail_Success", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/public/contracts/10", nil)
		req.SetPathValue("id", "10")
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleGetPublicContractDetail(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var detail domain.PublicContractDetail
		_ = json.NewDecoder(w.Body).Decode(&detail)
		if detail.ID != 10 || len(detail.KlausulList) == 0 {
			t.Errorf("expected detail with populated clauses")
		}
	})

	t.Run("GetPublicContractDetail_NotFound", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/public/contracts/999", nil)
		req.SetPathValue("id", "999")
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleGetPublicContractDetail(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusNotFound {
			t.Fatalf("expected status 404, got %d", w.Code)
		}
	})

	// 3. Test HandleCreateCitizenReport
	t.Run("CreateCitizenReport_Validation", func(t *testing.T) {
		// Kades cannot submit citizen report
		body, _ := json.Marshal(handlers.CreateReportJSONRequest{
			ContractID: 10,
			Kategori:   "kualitas_rendah",
			Deskripsi:  "Uraian pengaduan yang panjang dan jelas.",
		})
		req := httptest.NewRequest("POST", "/api/v1/reports", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+kadesToken)
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleCreateCitizenReport(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("expected status 403 Forbidden for kades, got %d", w.Code)
		}
	})

	t.Run("CreateCitizenReport_SuccessJSON", func(t *testing.T) {
		body, _ := json.Marshal(handlers.CreateReportJSONRequest{
			ContractID: 10,
			Kategori:   "kualitas_rendah",
			Deskripsi:  "Uraian pengaduan yang panjang dan jelas lebih dari 15 karakter.",
		})
		req := httptest.NewRequest("POST", "/api/v1/reports", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleCreateCitizenReport(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusCreated {
			t.Fatalf("expected status 201 Created, got %d (body: %s)", w.Code, w.Body.String())
		}

		var created domain.CitizenReport
		_ = json.NewDecoder(w.Body).Decode(&created)
		if created.ID != 101 || created.KodePelacakan == "" {
			t.Errorf("expected created report with valid ID and tracking code")
		}
	})

	// 4. Test HandleListMyReports
	t.Run("ListMyReports", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/reports", nil)
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListMyReports(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var list []domain.CitizenReport
		_ = json.NewDecoder(w.Body).Decode(&list)
		if len(list) == 0 {
			t.Errorf("expected reports list")
		}
	})

	// 5. Test HandleGetReportDetail (IDOR check & Privacy Masking)
	t.Run("GetReportDetail_IDOR_NotFound", func(t *testing.T) {
		// Warga lain dan kades desa lain sama-sama mendapat 404, sama seperti id yang tidak ada.
		for name, token := range map[string]string{"warga lain": otherWargaToken, "kades desa lain": otherKadesToken} {
			req := httptest.NewRequest("GET", "/api/v1/reports/100", nil)
			req.SetPathValue("id", "100")
			req.Header.Set("Authorization", "Bearer "+token)
			w := httptest.NewRecorder()

			authMiddleware(handlers.HandleGetReportDetail(deps)).ServeHTTP(w, req)
			if w.Code != http.StatusNotFound || !strings.Contains(w.Body.String(), `"code":"NOT_FOUND"`) {
				t.Fatalf("%s: expected 404 NOT_FOUND, got %d %s", name, w.Code, w.Body.String())
			}
		}
	})

	t.Run("GetReportDetail_KadesPrivacyMasking", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/reports/100", nil)
		req.SetPathValue("id", "100")
		req.Header.Set("Authorization", "Bearer "+kadesToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleGetReportDetail(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var rep domain.CitizenReport
		_ = json.NewDecoder(w.Body).Decode(&rep)
		if rep.PelaporNama != "Warga terverifikasi" {
			t.Errorf("expected masked name 'Warga terverifikasi', got '%s'", rep.PelaporNama)
		}
	})

	// 6. Test HandleListReports (Role-Aware)
	t.Run("ListReports_Kades", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/reports", nil)
		req.Header.Set("Authorization", "Bearer "+kadesToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListReports(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var list []domain.CitizenReport
		_ = json.NewDecoder(w.Body).Decode(&list)
		if len(list) == 0 {
			t.Errorf("expected reports for kades")
		}
		if list[0].PelaporNama != "Warga terverifikasi" {
			t.Errorf("expected masked PelaporNama 'Warga terverifikasi', got '%s'", list[0].PelaporNama)
		}
	})

	t.Run("ListReports_Warga", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/reports", nil)
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListReports(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var list []domain.CitizenReport
		_ = json.NewDecoder(w.Body).Decode(&list)
		if len(list) == 0 {
			t.Errorf("expected reports for warga")
		}
	})

	// 7. Test HandleListContractReports
	t.Run("ListContractReports_Kades_Success", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/contracts/10/reports", nil)
		req.SetPathValue("id", "10")
		req.Header.Set("Authorization", "Bearer "+kadesToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListContractReports(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d", w.Code)
		}

		var list []domain.CitizenReport
		_ = json.NewDecoder(w.Body).Decode(&list)
		if len(list) == 0 {
			t.Errorf("expected reports for contract 10")
		}
		if list[0].PelaporNama != "Warga terverifikasi" {
			t.Errorf("expected masked PelaporNama 'Warga terverifikasi', got '%s'", list[0].PelaporNama)
		}
	})

	t.Run("ListContractReports_Kades_IDOR", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/contracts/10/reports", nil)
		req.SetPathValue("id", "10")
		req.Header.Set("Authorization", "Bearer "+otherKadesToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListContractReports(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("expected status 403 Forbidden for kades of other village, got %d", w.Code)
		}
	})

	t.Run("ListContractReports_Warga_Forbidden", func(t *testing.T) {
		req := httptest.NewRequest("GET", "/api/v1/contracts/10/reports", nil)
		req.SetPathValue("id", "10")
		req.Header.Set("Authorization", "Bearer "+wargaToken)
		w := httptest.NewRecorder()

		authMiddleware(handlers.HandleListContractReports(deps)).ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("expected status 403 Forbidden for warga, got %d", w.Code)
		}
	})
}

func TestPublicContractDetail_KopAndETag(t *testing.T) {
	ms := &reportsMockStore{contractDetail: domain.PublicContractDetail{
		PublicContractSummary: domain.PublicContractSummary{ID: 10, VillageID: 1},
		Kop:                   &domain.PublicKop{Desa: "Sukamaju", Logo: "/api/v1/files/7"},
		Perataan:              "justify",
	}}
	deps := &handlers.Deps{Store: ms, Secret: "test-hmac-secret-min16chars"}
	get := func() *httptest.ResponseRecorder {
		req := httptest.NewRequest("GET", "/api/v1/public/contracts/10", nil)
		req.SetPathValue("id", "10")
		w := httptest.NewRecorder()
		handlers.OptionalAuth(deps.Secret)(handlers.HandleGetPublicContractDetail(deps)).ServeHTTP(w, req)
		return w
	}
	first := get()
	var body struct {
		Kop      map[string]string `json:"kop"`
		Perataan string            `json:"perataan"`
	}
	if err := json.Unmarshal(first.Body.Bytes(), &body); err != nil || first.Code != 200 {
		t.Fatalf("status %d: %s", first.Code, first.Body.String())
	}
	if body.Kop["desa"] != "Sukamaju" || body.Kop["logo"] != "/api/v1/files/7" || body.Perataan != "justify" {
		t.Fatalf("kop/perataan tidak dikirim: %s", first.Body.String())
	}
	ms.contractDetail.Kop = &domain.PublicKop{Desa: "Sukamaju", Logo: "https://cdn.example.id/baru.png"}
	if get().Header().Get("ETag") == first.Header().Get("ETag") {
		t.Fatal("ETag harus berubah saat kop berubah")
	}
}

// TestListReports_PrivacyAndScope: kades desa 1 melihat laporan kontrak desa 1 tanpa nama/id pelapor
// (juga di aksi pertama pelapor); scope selalu dari token, villageId hanya filter tambahan.
func TestListReports_PrivacyAndScope(t *testing.T) {
	ms := &reportsMockStore{reports: map[int64]domain.CitizenReport{
		100: {ID: 100, ContractID: 10, PelaporUserID: 3, PelaporNama: "Budi Santoso", KodePelacakan: "LAP-1",
			Actions: []domain.ReportAction{
				{ID: 1, AktorUserID: 3, AktorNama: "Budi Santoso", Tindakan: "klarifikasi"},
				{ID: 2, AktorUserID: 1, AktorNama: "Hendra Wijaya", AktorPeran: "perangkat_desa", Tindakan: "tanggapi"},
			}},
	}}
	secret := "test-hmac-secret-min16chars"
	deps := &handlers.Deps{Store: ms, Secret: secret}
	one := int64(1)
	get := func(token, url string) *httptest.ResponseRecorder {
		req := httptest.NewRequest("GET", url, nil)
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		handlers.RequireAuth(secret)(handlers.HandleListReports(deps)).ServeHTTP(w, req)
		return w
	}
	tok := func(uid int64, role domain.UserRole, v *int64) string {
		s, _ := usecase.IssueToken(uid, role, v, secret, time.Hour)
		return s
	}

	for name, token := range map[string]string{
		"kades":       tok(1, domain.RoleKades, &one),
		"bpd":         tok(4, domain.RoleBPD, &one),
		"inspektorat": tok(5, domain.RoleInspektorat, nil),
	} {
		w := get(token, "/api/v1/reports")
		if w.Code != http.StatusOK {
			t.Fatalf("%s: %d", name, w.Code)
		}
		body := w.Body.String()
		if strings.Contains(body, "Budi Santoso") || strings.Contains(body, `"pelaporUserId"`) || strings.Contains(body, `"aktorUserId":3`) {
			t.Errorf("%s: identitas pelapor bocor: %s", name, body)
		}
		if !strings.Contains(body, `"LAP-1"`) || !strings.Contains(body, "Hendra Wijaya") {
			t.Errorf("%s: laporan desa 1 atau nama petugas hilang: %s", name, body)
		}
		var list []domain.CitizenReport
		_ = json.Unmarshal(w.Body.Bytes(), &list)
		if len(list) != 1 || len(list[0].Actions) != 2 {
			t.Fatalf("%s: bentuk respons: %s", name, body)
		}
		// Tanda terima (tercatat atas nama pelapor) tampil sebagai aksi sistem; aksi petugas membawa perannya.
		if a := list[0].Actions[0]; a.AktorPeran != "sistem" || a.AktorNama != domain.NamaSistem || a.AktorUserID != 0 {
			t.Errorf("%s: tanda terima harus aksi sistem: %+v", name, a)
		}
		if a := list[0].Actions[1]; a.AktorPeran != "perangkat_desa" || a.AktorUserID != 1 {
			t.Errorf("%s: aksi petugas: %+v", name, a)
		}
	}

	// Pelapor sendiri tetap melihat namanya di pelaporNama; tanda terima tetap aksi sistem.
	if w := get(tok(3, domain.RoleWarga, &one), "/api/v1/reports"); !strings.Contains(w.Body.String(), `"pelaporNama":"Budi Santoso"`) ||
		!strings.Contains(w.Body.String(), `"aktorPeran":"sistem"`) {
		t.Errorf("pelapor harus melihat namanya sendiri dan tanda terima sistem: %s", w.Body.String())
	}

	// Kades tanpa desa + villageId=1: scope tetap tanpa desa (store menjawab kosong), villageId hanya filter.
	get(tok(1, domain.RoleKades, nil), "/api/v1/reports?villageId=1")
	if ms.lastFilter.Scope.VillageID != nil || ms.lastFilter.VillageID != 1 {
		t.Errorf("villageId query tidak boleh menjadi scope: %+v", ms.lastFilter)
	}
	if w := get(tok(1, domain.RoleKades, nil), "/api/v1/reports?villageId=1"); w.Body.String() != "[]\n" && w.Body.String() != "[]" {
		t.Errorf("kades tanpa desa harus kosong, got %s", w.Body.String())
	}
	// Penyedia tidak mendapat daftar laporan.
	if w := get(tok(7, domain.RolePenyedia, nil), "/api/v1/reports"); strings.Contains(w.Body.String(), "LAP-1") {
		t.Errorf("penyedia tidak boleh melihat laporan: %s", w.Body.String())
	}
}
