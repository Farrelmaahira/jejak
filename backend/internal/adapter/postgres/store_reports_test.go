package postgres_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

func TestStore_Reports_Workflow(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()

	ctx := context.Background()

	// 1. Ambil atau buat kontrak untuk diuji pelaporannya
	publicContracts, err := store.ListPublicContracts(ctx, 0, "")
	if err != nil {
		t.Fatalf("ListPublicContracts failed: %v", err)
	}

	var contractID int64
	contractVillage := int64(1)
	if len(publicContracts) > 0 {
		contractID = publicContracts[0].ID
		contractVillage = publicContracts[0].VillageID
	} else {
		// Buat kontrak baru berstatus berjalan/dipublikasikan
		c, err := store.CreateContractWithDetails(ctx, usecase.CreateContractParams{
			VillageID:       1,
			CounterpartyID:  1,
			Jenis:           domain.JenisPengadaan,
			Judul:           "Pembangunan Irigasi Sawah Desa Sukamaju",
			Nilai:           75000000,
			Tenggat:         time.Now().Add(60 * 24 * time.Hour),
			SkemaPembayaran: "termin",
			MetodePemilihan: "lelang_terbuka",
			IsiTeks:         "PASAL 1 - LINGKUP PEKERJAAN\nPengadaan semen dan pasir.\nPASAL 2 - BIAYA\nRp 75.000.000",
			CreatedBy:       1,
			IntegrityScore:  90,
			SHA256Hash:      "hash-dummy-test-irigasi",
		})
		if err != nil {
			t.Fatalf("CreateContractWithDetails failed: %v", err)
		}
		// Update status kontrak menjadi 'berjalan' agar masuk kriteria publik
		_ = store.SetContractStatus(ctx, c.ID, "berjalan")
		contractID = c.ID
	}

	// 2. Test GetPublicContractDetail
	detail, err := store.GetPublicContractDetail(ctx, 0, contractID)
	if err != nil {
		// belum dipublikasikan -> ErrNotFound boleh; error lain (mis. SQL salah) harus menggagalkan tes
		if !errors.Is(err, domain.ErrNotFound) {
			t.Fatalf("GetPublicContractDetail failed: %v", err)
		}
	} else {
		if detail.ID != contractID {
			t.Errorf("expected contract id %d, got %d", contractID, detail.ID)
		}
		if len(detail.KlausulList) == 0 {
			t.Errorf("expected clauses to be populated")
		}
		if detail.TandaTangan == nil {
			t.Errorf("tandaTangan harus berupa array (boleh kosong), bukan null")
		}
	}

	// 3. Test SaveUploadedFile
	fileID, err := store.SaveUploadedFile(ctx, "reports/bukti1.jpg", "image/jpeg", 102400, 3)
	if err != nil {
		t.Fatalf("SaveUploadedFile failed: %v", err)
	}
	if fileID <= 0 {
		t.Fatalf("expected valid fileID, got %d", fileID)
	}

	// 4. Test CreateCitizenReport
	reportInput := domain.CitizenReport{
		ContractID:    contractID,
		PelaporUserID: 3, // Budi Santoso (Warga)
		Kategori:      "kualitas_rendah",
		Deskripsi:     "Material pasir dan semen tidak sesuai spesifikasi SNI pada Pasal 1.",
		LokasiLat:     func(f float64) *float64 { return &f }(-6.812345),
		LokasiLng:     func(f float64) *float64 { return &f }(107.123456),
	}

	createdReport, err := store.CreateCitizenReport(ctx, reportInput, []int64{fileID})
	if err != nil {
		t.Fatalf("CreateCitizenReport failed: %v", err)
	}

	if createdReport.ID <= 0 {
		t.Fatalf("expected positive report ID, got %d", createdReport.ID)
	}
	if createdReport.KodePelacakan == "" {
		t.Errorf("expected kode pelacakan to be generated")
	}
	if createdReport.Status != domain.ReportStatusDiterima {
		t.Errorf("expected status 'diterima', got %s", createdReport.Status)
	}

	// 5. Test ListCitizenReportsByReporter
	myReports, err := store.ListCitizenReportsByReporter(ctx, 3)
	if err != nil {
		t.Fatalf("ListCitizenReportsByReporter failed: %v", err)
	}
	if len(myReports) == 0 {
		t.Errorf("expected at least 1 report in list")
	}

	// 6. Test GetCitizenReportByID dengan Hak Akses & Privasi
	// 6a. Warga yang bersangkutan (melihat nama asli)
	repWarga, err := store.GetCitizenReportByID(ctx, createdReport.ID, usecase.Scope{UserID: 3, Role: domain.RoleWarga})
	if err != nil {
		t.Fatalf("GetCitizenReportByID as warga failed: %v", err)
	}
	if len(repWarga.Attachments) == 0 {
		t.Errorf("expected attachment to be linked")
	}

	// 6a'. Foto laporan menautkan kontrak laporannya (dipakai GET /files/{id} untuk cek scope).
	stored, err := store.UploadedFileByID(ctx, fileID)
	if err != nil {
		t.Fatalf("UploadedFileByID failed: %v", err)
	}
	if stored.UploadedBy != 3 || len(stored.ContractIDs) != 1 || stored.ContractIDs[0] != contractID {
		t.Errorf("expected report photo linked to contract %d by uploader 3, got %+v", contractID, stored)
	}

	// 6b. IDOR check: warga lain tidak boleh melihat
	_, err = store.GetCitizenReportByID(ctx, createdReport.ID, usecase.Scope{UserID: 9999, Role: domain.RoleWarga})
	if err != domain.ErrNotFound {
		t.Errorf("expected ErrNotFound for other citizen, got %v", err)
	}

	// 6b'. IDOR check: kades desa lain mendapat ErrNotFound (bukan 403) agar id tidak bisa ditebak
	otherVillage := contractVillage + 1000
	if _, err = store.GetCitizenReportByID(ctx, createdReport.ID, usecase.Scope{UserID: 1, Role: domain.RoleKades, VillageID: &otherVillage}); err != domain.ErrNotFound {
		t.Errorf("expected ErrNotFound for kades of another village, got %v", err)
	}

	// 6c. Kades, BPD, dan inspektorat tidak pernah melihat nama asli maupun id pelapor (juga di aksi pertama pelapor).
	other := otherVillage
	for name, sc := range map[string]usecase.Scope{
		"kades":       {UserID: 1, Role: domain.RoleKades, VillageID: &contractVillage},
		"bpd":         {UserID: 4, Role: domain.RoleBPD, VillageID: &contractVillage},
		"inspektorat": {UserID: 5, Role: domain.RoleInspektorat, VillageID: nil},
		"kades lain":  {UserID: 1, Role: domain.RoleKades, VillageID: &other},
	} {
		rep, err := store.GetCitizenReportByID(ctx, createdReport.ID, sc)
		if errors.Is(err, domain.ErrNotFound) {
			continue // di luar cakupan (mis. kontrak belum dikirim atau wilayah lain)
		}
		if err != nil {
			t.Fatalf("GetCitizenReportByID as %s failed: %v", name, err)
		}
		if rep.PelaporNama != domain.AnonimPelapor || rep.PelaporUserID != 0 {
			t.Errorf("%s: identitas pelapor bocor: nama %q id %d", name, rep.PelaporNama, rep.PelaporUserID)
		}
		for _, a := range rep.Actions {
			if a.AktorUserID == 3 {
				t.Errorf("%s: aktorUserId pelapor bocor di aksi %d", name, a.ID)
			}
		}
		if len(rep.Actions) == 0 || rep.Actions[0].AktorPeran != domain.PeranSistem || rep.Actions[0].AktorNama != domain.NamaSistem {
			t.Errorf("%s: tanda terima laporan harus aksi sistem: %+v", name, rep.Actions)
		}
	}
	if repWarga.PelaporUserID != 3 {
		t.Errorf("pelapor sendiri harus melihat id-nya, got %d", repWarga.PelaporUserID)
	}

	kadesScope := usecase.Scope{UserID: 1, Role: domain.RoleKades, VillageID: &contractVillage}

	// 7. Test ListCitizenReportsByContract
	contractReports, err := store.ListCitizenReportsByContract(ctx, contractID, kadesScope)
	if err != nil {
		t.Fatalf("ListCitizenReportsByContract failed: %v", err)
	}
	if len(contractReports) == 0 {
		t.Errorf("expected at least 1 report for contract %d", contractID)
	}
	if contractReports[0].PelaporNama != domain.AnonimPelapor {
		t.Errorf("expected PelaporNama masked, got '%s'", contractReports[0].PelaporNama)
	}

	// 7b. IDOR check: Kades desa lain tidak boleh melihat laporan kontrak ini
	_, err = store.ListCitizenReportsByContract(ctx, contractID, usecase.Scope{UserID: 1, Role: domain.RoleKades, VillageID: &other})
	if err != domain.ErrForbidden {
		t.Errorf("expected ErrForbidden for kades of another village, got %v", err)
	}

	// 8. Test ListCitizenReports (deny-by-default)
	// 8a. Kades (role 'kades', desa kontrak) melihat laporan di desanya, tanpa identitas pelapor
	kadesReports, err := store.ListCitizenReports(ctx, usecase.ListReportsFilter{Scope: kadesScope})
	if err != nil {
		t.Fatalf("ListCitizenReports as kades failed: %v", err)
	}
	found := false
	for _, r := range kadesReports {
		found = found || r.ID == createdReport.ID
		if r.PelaporUserID != 0 || r.PelaporNama != domain.AnonimPelapor {
			t.Errorf("kades melihat identitas pelapor laporan %d", r.ID)
		}
	}
	if !found {
		t.Errorf("expected kades of village %d to see report %d", contractVillage, createdReport.ID)
	}

	// 8b. Warga hanya melihat laporannya sendiri
	wargaReports, err := store.ListCitizenReports(ctx, usecase.ListReportsFilter{Scope: usecase.Scope{UserID: 3, Role: domain.RoleWarga}})
	if err != nil {
		t.Fatalf("ListCitizenReports as warga failed: %v", err)
	}
	if len(wargaReports) == 0 {
		t.Errorf("expected warga to see their reports")
	}
	for _, r := range wargaReports {
		if r.PelaporUserID != 3 {
			t.Errorf("warga melihat laporan orang lain: %d", r.ID)
		}
	}

	// 8c. Tanpa desa, penyedia, admin daerah tanpa wilayah, dan role tak dikenal tidak melihat apa pun;
	// villageId tambahan tidak bisa membuka desa di luar cakupan.
	for name, f := range map[string]usecase.ListReportsFilter{
		"kades tanpa desa":    {Scope: usecase.Scope{UserID: 1, Role: domain.RoleKades}},
		"kades + villageId":   {Scope: usecase.Scope{UserID: 1, Role: domain.RoleKades}, VillageID: contractVillage},
		"penyedia":            {Scope: usecase.Scope{UserID: 3, Role: domain.RolePenyedia}},
		"admin tanpa wilayah": {Scope: usecase.Scope{UserID: 999999, Role: domain.RoleAdminDaerah}},
		"role kosong":         {Scope: usecase.Scope{UserID: 1}},
	} {
		list, err := store.ListCitizenReports(ctx, f)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		if len(list) != 0 {
			t.Errorf("%s: expected no reports, got %d", name, len(list))
		}
	}
}

// TestStore_CitizenReport_NotifiesVillageOfficials: laporan baru sampai ke semua kades/perangkat/BPD desa kontrak,
// bukan hanya pembuat kontrak, dan pesannya tidak memuat nama atau email pelapor.
func TestStore_CitizenReport_NotifiesVillageOfficials(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, testDBURL())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close(ctx)

	var contractID, reporterID int64
	var nama, email string
	if err := conn.QueryRow(ctx, `SELECT c.id FROM contracts c
		WHERE EXISTS (SELECT 1 FROM user_roles ur WHERE ur.village_id = c.village_id AND ur.role::text IN ('kades', 'bpd'))
		ORDER BY c.id LIMIT 1`).Scan(&contractID); err != nil {
		t.Skipf("tidak ada kontrak di desa yang punya kades/BPD: %v", err)
	}
	if err := conn.QueryRow(ctx, `SELECT u.id, u.nama, u.email FROM users u JOIN user_roles ur ON ur.user_id = u.id
		WHERE ur.role = 'warga' ORDER BY u.id LIMIT 1`).Scan(&reporterID, &nama, &email); err != nil {
		t.Skipf("tidak ada akun warga: %v", err)
	}

	rep, err := store.CreateCitizenReport(ctx, domain.CitizenReport{ContractID: contractID, PelaporUserID: reporterID,
		Kategori: "progres", Deskripsi: "Uji notifikasi laporan ke perangkat desa."}, nil)
	if err != nil {
		t.Fatal(err)
	}

	var missing int
	if err := conn.QueryRow(ctx, `SELECT COUNT(*) FROM user_roles ur JOIN contracts c ON c.village_id = ur.village_id
		WHERE c.id = $1 AND ur.role::text IN ('kades', 'perangkat_desa', 'bpd')
		AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = ur.user_id AND n.jenis = 'laporan_baru' AND n.pesan LIKE '%' || $2::text || '%')`,
		contractID, rep.KodePelacakan).Scan(&missing); err != nil {
		t.Fatal(err)
	}
	if missing != 0 {
		t.Errorf("%d kades/perangkat/BPD desa kontrak tidak menerima notifikasi laporan %s", missing, rep.KodePelacakan)
	}

	var dup, leaked int
	if err := conn.QueryRow(ctx, `SELECT COUNT(*) - COUNT(DISTINCT user_id),
		COUNT(*) FILTER (WHERE pesan ILIKE '%' || $2::text || '%' OR pesan ILIKE '%' || $3::text || '%')
		FROM notifications WHERE jenis = 'laporan_baru' AND pesan LIKE '%' || $1::text || '%'`,
		rep.KodePelacakan, nama, email).Scan(&dup, &leaked); err != nil {
		t.Fatal(err)
	}
	if dup != 0 {
		t.Errorf("notifikasi ganda untuk %d penerima", dup)
	}
	if leaked != 0 {
		t.Errorf("nama/email pelapor muncul di notifikasi")
	}
}

// TestStore_UserByEmail_RolePriority: akun multi-peran selalu mendapat role yang sama (kades sebelum warga),
// baik saat login (UserByEmail) maupun /auth/me (UserByID); inspektorat mendapat daftar wilayahnya.
func TestStore_UserByEmail_RolePriority(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()

	for i := 0; i < 5; i++ {
		u, err := store.UserByEmail(ctx, "tester@jejak.id")
		if errors.Is(err, domain.ErrNotFound) {
			t.Skip("seed_demo.sql belum dijalankan")
		}
		if err != nil {
			t.Fatal(err)
		}
		if u.Role != domain.RoleKades || u.VillageID == nil {
			t.Fatalf("tester@ harus login sebagai kades dengan desa, got %q %v", u.Role, u.VillageID)
		}
		byID, err := store.UserByID(ctx, u.ID)
		if err != nil {
			t.Fatal(err)
		}
		if byID.Role != u.Role {
			t.Fatalf("UserByID role %q != UserByEmail role %q", byID.Role, u.Role)
		}
	}

	insp, err := store.UserByEmail(ctx, "inspektorat@jejak.id")
	if err != nil {
		t.Skipf("akun inspektorat demo tidak ada: %v", err)
	}
	if insp.Role != domain.RoleInspektorat || insp.VillageID != nil {
		t.Fatalf("inspektorat@: role %q village %v", insp.Role, insp.VillageID)
	}
	if len(insp.Regions) == 0 {
		t.Error("inspektorat@ harus punya minimal satu wilayah di regions")
	}
}
