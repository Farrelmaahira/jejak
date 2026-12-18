package postgres_test

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// TestStore_SendContract_SecondPartyFlow: kades kirim -> penyedia pemilik melihat di daftar + detail -> penyedia meninjau.
// Memakai akun demo saja (seed_demo.sql): kades@jejak.id, penyedia@jejak.id (CV Maju Bersama), bpd@jejak.id.
func TestStore_SendContract_SecondPartyFlow(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, testDBURL())
	if err != nil {
		t.Fatalf("koneksi uji gagal: %v", err)
	}
	defer conn.Close(ctx)

	var kadesID, penyediaID, bpdID, cpID, otherVendorID int64
	var village int64
	err = conn.QueryRow(ctx, `SELECT
		(SELECT id FROM users WHERE email = 'kades@jejak.id'),
		(SELECT id FROM users WHERE email = 'penyedia@jejak.id'),
		(SELECT id FROM users WHERE email = 'bpd@jejak.id'),
		(SELECT k.id FROM counterparties k JOIN users u ON u.id = k.user_id WHERE u.email = 'penyedia@jejak.id'),
		(SELECT ur.village_id FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE u.email = 'kades@jejak.id' AND ur.role = 'kades'),
		COALESCE((SELECT k.user_id FROM counterparties k JOIN users u ON u.id = k.user_id WHERE u.email <> 'penyedia@jejak.id' LIMIT 1), 0)`).
		Scan(&kadesID, &penyediaID, &bpdID, &cpID, &village, &otherVendorID)
	if err != nil {
		t.Skipf("akun demo belum di-seed (seed_demo.sql): %v", err)
	}
	otherVillage := village + 1
	kades := usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &village}
	kadesLain := usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &otherVillage}
	penyedia := usecase.Scope{UserID: penyediaID, Role: domain.RolePenyedia}
	penyediaLain := usecase.Scope{UserID: otherVendorID, Role: domain.RolePenyedia}
	bpd := usecase.Scope{UserID: bpdID, Role: domain.RoleBPD, VillageID: &village}

	count := func(sql string, args ...any) int {
		t.Helper()
		var n int
		if err := conn.QueryRow(ctx, sql, args...).Scan(&n); err != nil {
			t.Fatalf("query hitung gagal: %v", err)
		}
		return n
	}
	listed := func(sc usecase.Scope, id int64) bool {
		t.Helper()
		list, err := store.ListContracts(ctx, sc, "")
		if err != nil {
			t.Fatal(err)
		}
		for _, c := range list {
			if c.ID == itoa(id) {
				return true
			}
		}
		return false
	}
	newContract := func(judul string) int64 {
		t.Helper()
		c, err := store.CreateContractWithDetails(ctx, usecase.CreateContractParams{
			VillageID: village, CounterpartyID: cpID, Jenis: domain.JenisPengadaan, Judul: judul, Nilai: 15000000,
			Tenggat: time.Now().Add(30 * 24 * time.Hour), SkemaPembayaran: "termin",
			IsiTeks: "Pasal 1: Lingkup\nPekerjaan.", CreatedBy: kadesID, IntegrityScore: 90, SHA256Hash: "uji-kirim",
		})
		if err != nil {
			t.Fatalf("CreateContractWithDetails: %v", err)
		}
		return c.ID
	}

	id := newContract("Uji kirim kontrak ke pihak kedua")

	// Draf: hanya desa yang melihat. Penyedia (pemilik sekalipun) dan BPD tidak.
	if !listed(kades, id) {
		t.Fatal("kades harus melihat draf desanya")
	}
	for name, sc := range map[string]usecase.Scope{"penyedia": penyedia, "bpd": bpd} {
		if listed(sc, id) {
			t.Fatalf("%s tidak boleh melihat draf di daftar", name)
		}
		if _, err := store.ContractByID(ctx, itoa(id), sc); !errors.Is(err, domain.ErrNotFound) {
			t.Fatalf("%s membuka draf harus ErrNotFound, dapat %v", name, err)
		}
		if _, err := store.GetContractLifecycleDetail(ctx, id, sc.UserID, sc.Role, sc.VillageID); !errors.Is(err, domain.ErrNotFound) {
			t.Fatalf("%s membuka lifecycle draf harus ErrNotFound, dapat %v", name, err)
		}
	}
	if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, Status: "setuju"}); !errors.Is(err, domain.ErrInvalidState) {
		t.Fatalf("tinjauan pada draf harus ErrInvalidState, dapat %v", err)
	}

	// Kirim: desa lain ditolak sebagai 404, status tidak berubah.
	if _, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: id, Scope: kadesLain}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("kirim dari desa lain harus ErrNotFound, dapat %v", err)
	}
	vid, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: id, Scope: kades, ActorIP: "10.0.0.7"})
	if err != nil || vid != village {
		t.Fatalf("SendContract gagal: vid=%d err=%v", vid, err)
	}
	if _, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: id, Scope: kades}); !errors.Is(err, domain.ErrInvalidState) {
		t.Fatalf("kirim ulang harus ErrInvalidState, dapat %v", err)
	}
	if n := count(`SELECT COUNT(*) FROM contracts WHERE id = $1 AND status = 'ditinjau'`, id); n != 1 {
		t.Fatal("status harus ditinjau setelah dikirim")
	}
	if n := count(`SELECT COUNT(*) FROM contract_status_history WHERE contract_id = $1 AND status_ke::text = 'ditinjau' AND aktor_user_id = $2`, id, kadesID); n != 1 {
		t.Fatalf("riwayat status ->ditinjau harus 1, dapat %d", n)
	}
	if n := count(`SELECT COUNT(*) FROM audit_logs WHERE aksi = 'contract.send' AND jenis_objek = 'contract' AND id_objek = $1 AND aktor_user_id = $2 AND ip = '10.0.0.7'`, id, kadesID); n != 1 {
		t.Fatalf("audit log contract.send harus 1, dapat %d", n)
	}
	if n := count(`SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND jenis = 'kontrak_dikirim' AND tautan = $2`, penyediaID, contractLinkFor(id)); n != 1 {
		t.Fatalf("notifikasi kontrak_dikirim ke penyedia harus 1, dapat %d", n)
	}

	// Setelah dikirim: penyedia pemilik dan BPD melihat; penyedia lain tidak.
	for name, sc := range map[string]usecase.Scope{"penyedia": penyedia, "bpd": bpd} {
		if !listed(sc, id) {
			t.Fatalf("%s harus melihat kontrak terkirim di daftar", name)
		}
		if c, err := store.ContractByID(ctx, itoa(id), sc); err != nil || c.Status != domain.StatusInReview {
			t.Fatalf("%s membuka kontrak terkirim: %+v, %v", name, c, err)
		}
		if d, err := store.GetContractLifecycleDetail(ctx, id, sc.UserID, sc.Role, sc.VillageID); err != nil || len(d.Versions) == 0 {
			t.Fatalf("%s lifecycle kontrak terkirim: versi=%d err=%v", name, len(d.Versions), err)
		}
	}
	if otherVendorID > 0 {
		if listed(penyediaLain, id) {
			t.Fatal("penyedia lain tidak boleh melihat kontrak ini")
		}
		if _, err := store.ContractByID(ctx, itoa(id), penyediaLain); !errors.Is(err, domain.ErrNotFound) {
			t.Fatalf("penyedia lain membuka kontrak harus ErrNotFound, dapat %v", err)
		}
		if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: otherVendorID, Status: "setuju"}); !errors.Is(err, domain.ErrNotFound) {
			t.Fatalf("tinjauan penyedia lain harus ErrNotFound, dapat %v", err)
		}
	}

	// Penyedia pemilik meninjau: tersimpan, status tetap ditinjau, audit log + notifikasi ke pembuat.
	if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, Komentar: "Mohon perjelas denda.", Status: "minta_revisi"}); err != nil {
		t.Fatalf("tinjauan penyedia pemilik gagal: %v", err)
	}
	if n := count(`SELECT COUNT(*) FROM contracts WHERE id = $1 AND status = 'ditinjau'`, id); n != 1 {
		t.Fatal("status harus tetap ditinjau setelah tinjauan")
	}
	if n := count(`SELECT COUNT(*) FROM audit_logs WHERE aksi = 'contract.review' AND id_objek = $1 AND aktor_user_id = $2`, id, penyediaID); n != 1 {
		t.Fatalf("audit log contract.review harus 1, dapat %d", n)
	}
	if n := count(`SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND jenis = 'kontrak_ditinjau' AND tautan = $2`, kadesID, contractLinkFor(id)); n != 1 {
		t.Fatalf("notifikasi kontrak_ditinjau ke kades harus 1, dapat %d", n)
	}

	// Tanda tangan → segel: draf ditolak; dua pihak pada versi yang sama → tepat satu segel, status ditandatangani.
	signKades := usecase.SignContractParams{UserID: kadesID, CallerRole: domain.RoleKades, VillageID: &village}
	signVendor := usecase.SignContractParams{UserID: penyediaID, CallerRole: domain.RolePenyedia}
	draft := newContract("Uji tanda tangan draf")
	signKades.ContractID = draft
	if _, _, err := store.SignContract(ctx, signKades); !errors.Is(err, domain.ErrInvalidState) {
		t.Fatalf("tanda tangan draf harus ErrInvalidState, dapat %v", err)
	}
	signKades.ContractID, signVendor.ContractID = id, id
	if _, seal, err := store.SignContract(ctx, signVendor); err != nil || seal != nil {
		t.Fatalf("tanda tangan penyedia: seal=%v err=%v (belum boleh disegel)", seal, err)
	}
	sig, seal, err := store.SignContract(ctx, signKades)
	if err != nil || seal == nil || len(seal.SHA256) != 64 {
		t.Fatalf("tanda tangan kedua pihak harus menyegel: seal=%v err=%v", seal, err)
	}
	if sig.PeranPihak != "pertama" {
		t.Fatalf("respons tanda tangan kades harus peranPihak=pertama, dapat %q", sig.PeranPihak)
	}
	if _, _, err := store.SignContract(ctx, signVendor); !errors.Is(err, domain.ErrContractNotEditable) {
		t.Fatalf("tanda tangan setelah segel harus ErrContractNotEditable, dapat %v", err)
	}
	if n := count(`SELECT COUNT(*) FROM contracts WHERE id = $1 AND status = 'ditandatangani'`, id); n != 1 {
		t.Fatal("status harus ditandatangani setelah segel")
	}
	life, err := store.GetContractLifecycleDetail(ctx, id, kadesID, domain.RoleKades, &village)
	if err != nil || life.Seal == nil || life.Seal.SHA256 != seal.SHA256 {
		t.Fatalf("lifecycle harus memuat segel yang sama: %+v err=%v", life.Seal, err)
	}
	roles := map[string]bool{}
	for _, s := range life.Signatures {
		roles[s.PeranPihak] = true
	}
	if !roles["pertama"] || !roles["kedua"] {
		t.Fatalf("signatures harus membawa peranPihak pertama & kedua, dapat %v", roles)
	}
}

// Temuan kritis yang belum diperbaiki pada audit terakhir memblokir pengiriman.
func TestStore_SendContract_BlockedByCriticalFindings(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()

	c := newDraftContract(t, store, "Uji kirim diblokir temuan kritis")
	st, err := store.ContractDraftState(ctx, c.ID)
	if err != nil {
		t.Fatal(err)
	}
	k := "P-07"
	if _, err := store.SaveContractAudit(ctx, usecase.SaveAuditParams{ContractID: c.ID, VersionID: st.VersionID, ActorID: 4,
		Result: domain.AuditResult{Model: "uji", Score: 40, Findings: []domain.AuditFinding{{KodePasal: &k, Tingkat: "kritis", Pesan: "denda belum ada"}}}}); err != nil {
		t.Fatal(err)
	}
	v1 := int64(1)
	if _, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: c.ID, Scope: usecase.Scope{UserID: 4, Role: domain.RoleKades, VillageID: &v1}}); !errors.Is(err, domain.ErrCriticalFindings) {
		t.Fatalf("harus ErrCriticalFindings, dapat %v", err)
	}
}

// Gerbang kirim opsi (b), Postgres asli: kritis LLM butuh konfirmasi yang dicatat di audit_logs; pasal wajib hilang tetap diblokir.
func TestStore_SendContract_Gate(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, testDBURL())
	if err != nil {
		t.Fatalf("koneksi uji gagal: %v", err)
	}
	defer conn.Close(ctx)

	c := newDraftContract(t, store, "Uji gerbang kirim opsi b")
	st, err := store.ContractDraftState(ctx, c.ID)
	if err != nil {
		t.Fatal(err)
	}
	k := "P-07"
	if _, err := store.SaveContractAudit(ctx, usecase.SaveAuditParams{ContractID: c.ID, VersionID: st.VersionID, ActorID: 4,
		Result: domain.AuditResult{Model: "uji", Score: 40, Findings: []domain.AuditFinding{{KodePasal: &k, Tingkat: "kritis", Pesan: "denda belum ada"}}}}); err != nil {
		t.Fatal(err)
	}
	v1 := int64(1)
	sc := usecase.Scope{UserID: 4, Role: domain.RoleKades, VillageID: &v1}
	statusOf := func() string {
		var s string
		if err := conn.QueryRow(ctx, `SELECT status::text FROM contracts WHERE id = $1`, c.ID).Scan(&s); err != nil {
			t.Fatal(err)
		}
		return s
	}

	// 1. Kritis dari LLM tanpa konfirmasi: 409 yang bisa dikonfirmasi, membawa daftar temuan.
	_, err = store.SendContract(ctx, usecase.SendContractParams{ContractID: c.ID, Scope: sc})
	var ce *domain.CriticalFindingsError
	if !errors.As(err, &ce) || !ce.DapatDikonfirmasi || len(ce.Findings) != 1 || ce.Findings[0].Sumber != domain.SumberLLM || *ce.Findings[0].KodePasal != "P-07" {
		t.Fatalf("kritis llm tanpa konfirmasi harus bisa dikonfirmasi: %#v", err)
	}
	// 2. Pasal wajib hilang: tetap diblokir walau dikonfirmasi, tidak bisa dikonfirmasi, status tidak berubah.
	_, err = store.SendContract(ctx, usecase.SendContractParams{ContractID: c.ID, Scope: sc, KonfirmasiTemuanKritis: true, MandatoryKodePasal: []string{"ZZ-TIDAK-ADA"}})
	if !errors.As(err, &ce) || ce.DapatDikonfirmasi || ce.Findings[0].Sumber != domain.SumberAturan {
		t.Fatalf("pasal wajib hilang harus diblokir tanpa opsi konfirmasi: %#v", err)
	}
	if s := statusOf(); s == "ditinjau" {
		t.Fatal("kontrak tidak boleh terkirim saat diblokir")
	}
	// 3. Dengan konfirmasi: terkirim, dan temuan yang dikonfirmasi tercatat di audit_logs.
	if _, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: c.ID, Scope: sc, KonfirmasiTemuanKritis: true}); err != nil {
		t.Fatalf("dengan konfirmasi harus terkirim: %v", err)
	}
	if s := statusOf(); s != "ditinjau" {
		t.Fatalf("status harus ditinjau, dapat %s", s)
	}
	var n int
	if err := conn.QueryRow(ctx, `SELECT COUNT(*) FROM audit_logs WHERE aksi = 'contract.send' AND id_objek = $1
		AND sesudah::text LIKE '%temuanKritisDikonfirmasi%' AND sesudah::text LIKE '%denda belum ada%'`, c.ID).Scan(&n); err != nil || n != 1 {
		t.Fatalf("konfirmasi temuan harus tercatat di audit_logs: n=%d err=%v", n, err)
	}
}

// TestStore_ReviewKomentarAndRevisionLoop: komentar per pasal (clauseId versi terbaru), notifikasi ke semua kades/perangkat
// desa, lalu putaran revisi: minta_revisi -> desa simpan versi baru (status draf) -> kirim ulang -> ditinjau;
// tanda tangan pada versi lama tidak dihitung untuk versi baru.
func TestStore_ReviewKomentarAndRevisionLoop(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, testDBURL())
	if err != nil {
		t.Fatalf("koneksi uji gagal: %v", err)
	}
	defer conn.Close(ctx)

	var kadesID, penyediaID, cpID, village int64
	if err := conn.QueryRow(ctx, `SELECT
		(SELECT id FROM users WHERE email = 'kades@jejak.id'),
		(SELECT id FROM users WHERE email = 'penyedia@jejak.id'),
		(SELECT k.id FROM counterparties k JOIN users u ON u.id = k.user_id WHERE u.email = 'penyedia@jejak.id'),
		(SELECT ur.village_id FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE u.email = 'kades@jejak.id' AND ur.role = 'kades')`).
		Scan(&kadesID, &penyediaID, &cpID, &village); err != nil {
		t.Skipf("akun demo belum di-seed (seed_demo.sql): %v", err)
	}
	count := func(sql string, args ...any) int {
		t.Helper()
		var n int
		if err := conn.QueryRow(ctx, sql, args...).Scan(&n); err != nil {
			t.Fatalf("query hitung gagal: %v", err)
		}
		return n
	}
	kades := usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &village}
	clauses := []domain.Clause{{KodePasal: "P-01", Judul: "Lingkup", Isi: "Pekerjaan jalan.", Urutan: 1}, {KodePasal: "P-02", Judul: "Denda", Isi: "Denda 1 per mil.", Urutan: 2}}
	// Kontrak dibuat akun lain (pembuat != kades@) agar terlihat bahwa kades desa tetap diberi tahu.
	c, err := store.CreateContractWithDetails(ctx, usecase.CreateContractParams{
		VillageID: village, CounterpartyID: cpID, Jenis: domain.JenisPengadaan, Judul: "Uji putaran revisi", Nilai: 15000000,
		Tenggat: time.Now().Add(30 * 24 * time.Hour), SkemaPembayaran: "termin", Clauses: clauses,
		IsiTeks: "Pasal 1: Lingkup\nPekerjaan jalan.\nPasal 2: Denda\nDenda 1 per mil.", CreatedBy: penyediaID, IntegrityScore: 90, SHA256Hash: "uji-revisi",
	})
	if err != nil {
		t.Fatal(err)
	}
	id := c.ID
	if _, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: id, Scope: kades}); err != nil {
		t.Fatalf("kirim v1: %v", err)
	}

	var v1, clause2 int64
	if err := conn.QueryRow(ctx, `SELECT cv.id, cc.id FROM contract_versions cv JOIN contract_clauses cc ON cc.version_id = cv.id
		WHERE cv.contract_id = $1 AND cc.urutan = 2 ORDER BY cv.nomor_versi DESC LIMIT 1`, id).Scan(&v1, &clause2); err != nil {
		t.Fatalf("pasal v1: %v", err)
	}

	// Komentar pada Pasal 2 versi terbaru: tersimpan dengan kode pasal; notifikasi ke semua kades desa dan pembuat.
	rev, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, ClauseID: &clause2, Komentar: "Denda terlalu tinggi.", Status: "komentar"})
	if err != nil || rev.Status != "komentar" || rev.KodePasal != "P-02" || rev.Urutan != 2 || rev.Penulis == "" {
		t.Fatalf("komentar pasal: %+v %v", rev, err)
	}
	if n := count(`SELECT COUNT(*) FROM user_roles ur WHERE ur.village_id = $1 AND ur.role::text IN ('kades', 'perangkat_desa')
		AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = ur.user_id AND n.jenis = 'kontrak_ditinjau'
			AND n.tautan = $2 AND n.pesan LIKE 'Penyedia memberi komentar pada Pasal 2 kontrak%')`, village, contractLinkFor(id)); n != 0 {
		t.Fatalf("%d kades/perangkat desa tidak menerima notifikasi komentar", n)
	}
	if n := count(`SELECT COUNT(*) - COUNT(DISTINCT user_id) FROM notifications WHERE jenis = 'kontrak_ditinjau' AND tautan = $1`, contractLinkFor(id)); n != 0 {
		t.Fatalf("notifikasi ganda: %d", n)
	}
	// FE mengirim kodePasal (bukan clauseId): diselesaikan ke clause_id versi terbaru; kode tak dikenal = ErrInvalidInput.
	byKode, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, KodePasal: "P-01", Komentar: "Lingkup kurang rinci.", Status: "komentar"})
	if err != nil || byKode.ClauseID == nil || byKode.KodePasal != "P-01" || byKode.Urutan != 1 {
		t.Fatalf("komentar lewat kodePasal: %+v %v", byKode, err)
	}
	if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, KodePasal: "P-99", Komentar: "x", Status: "komentar"}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("kodePasal tak dikenal harus ErrInvalidInput, dapat %v", err)
	}
	other := clause2 + 1_000_000
	if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, ClauseID: &other, Komentar: "x", Status: "komentar"}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("clauseId di luar versi terbaru harus ErrInvalidInput, dapat %v", err)
	}

	// Kades membaca tinjauan lengkap dengan pasal dan status.
	life, err := store.GetContractLifecycleDetail(ctx, id, kadesID, domain.RoleKades, &village)
	if err != nil || len(life.Reviews) != 2 || life.Reviews[0].ClauseID == nil || *life.Reviews[0].ClauseID != clause2 || life.Reviews[0].KodePasal != "P-02" || life.Reviews[0].Status != "komentar" {
		t.Fatalf("lifecycle reviews: %+v %v", life.Reviews, err)
	}
	if len(life.Version.Clauses) == 0 || life.Version.Clauses[0].ID == 0 {
		t.Fatalf("pasal versi terbaru harus membawa id untuk clauseId: %+v", life.Version.Clauses)
	}

	// Balasan dua arah: penyedia membalas -> kades desa diberi tahu; kades membalas -> penyedia diberi tahu.
	penyedia := usecase.Scope{UserID: penyediaID, Role: domain.RolePenyedia}
	if _, err := store.AddReviewReply(ctx, usecase.ReviewReplyParams{Scope: penyedia, ContractID: id, ReviewID: rev.ID, Isi: "Mohon dipertimbangkan."}); err != nil {
		t.Fatalf("balasan penyedia: %v", err)
	}
	reply, err := store.AddReviewReply(ctx, usecase.ReviewReplyParams{Scope: kades, ContractID: id, ReviewID: rev.ID, Isi: "Akan kami turunkan."})
	if err != nil || reply.AuthorRole != "desa" || reply.AuthorName == "" {
		t.Fatalf("balasan kades: %+v %v", reply, err)
	}
	if n := count(`SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND jenis = 'komentar_dibalas' AND tautan = $2`, kadesID, contractLinkFor(id)); n != 1 {
		t.Fatalf("kades harus menerima 1 notifikasi balasan, dapat %d", n)
	}
	if n := count(`SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND jenis = 'komentar_dibalas' AND tautan = $2 AND pesan LIKE 'Desa membalas komentar Pasal 2%'`, penyediaID, contractLinkFor(id)); n != 1 {
		t.Fatalf("penyedia harus menerima notifikasi balasan desa, dapat %d", n)
	}
	if n := count(`SELECT COUNT(*) FROM audit_logs WHERE aksi = 'contract.review_reply' AND id_objek = $1`, id); n != 2 {
		t.Fatalf("audit log balasan harus 2, dapat %d", n)
	}
	otherVillage := village + 1000
	if _, err := store.AddReviewReply(ctx, usecase.ReviewReplyParams{Scope: usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &otherVillage},
		ContractID: id, ReviewID: rev.ID, Isi: "x"}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("kades desa lain harus ErrNotFound, dapat %v", err)
	}
	if _, err := store.AddReviewReply(ctx, usecase.ReviewReplyParams{Scope: penyedia, ContractID: id + 1_000_000, ReviewID: rev.ID, Isi: "x"}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("tinjauan di kontrak lain harus ErrNotFound, dapat %v", err)
	}
	if err := store.ResolveReview(ctx, usecase.ResolveReviewParams{Scope: penyedia, ContractID: id, ReviewID: rev.ID}); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("penyedia menandai selesai harus ErrForbidden, dapat %v", err)
	}
	for i := 0; i < 2; i++ { // idempoten
		if err := store.ResolveReview(ctx, usecase.ResolveReviewParams{Scope: kades, ContractID: id, ReviewID: rev.ID}); err != nil {
			t.Fatalf("resolve: %v", err)
		}
	}
	life, err = store.GetContractLifecycleDetail(ctx, id, penyediaID, domain.RolePenyedia, nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range life.Reviews {
		if r.Replies == nil {
			t.Fatal("replies harus [] bukan null")
		}
		if r.ID == rev.ID && (!r.Resolved || len(r.Replies) != 2 || r.Replies[0].AuthorRole != "penyedia" || r.Replies[1].AuthorRole != "desa") {
			t.Fatalf("thread tinjauan salah: %+v", r)
		}
	}

	// Penyedia menandatangani v1 lalu minta revisi; desa menyimpan v2 (status draf) dan mengirim ulang.
	signVendor := usecase.SignContractParams{ContractID: id, UserID: penyediaID, CallerRole: domain.RolePenyedia}
	signKades := usecase.SignContractParams{ContractID: id, UserID: kadesID, CallerRole: domain.RoleKades, VillageID: &village}
	if _, _, err := store.SignContract(ctx, signVendor); err != nil {
		t.Fatalf("tanda tangan v1: %v", err)
	}
	if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, Komentar: "Turunkan denda.", Status: "minta_revisi"}); err != nil {
		t.Fatal(err)
	}
	clauses[1].Isi = "Denda 0,5 per mil."
	v2, err := store.ReviseContract(ctx, usecase.ReviseContractParams{ContractID: id, KadesUserID: kadesID, VillageID: village, Clauses: clauses})
	if err != nil || v2.ID == v1 {
		t.Fatalf("revisi saat ditinjau: %+v %v", v2, err)
	}
	if n := count(`SELECT COUNT(*) FROM contracts WHERE id = $1 AND status = 'draf'`, id); n != 1 {
		t.Fatal("status harus draf setelah revisi")
	}
	if _, err := store.SubmitContractReview(ctx, usecase.SubmitReviewParams{ContractID: id, VendorUserID: penyediaID, Status: "setuju"}); !errors.Is(err, domain.ErrInvalidState) {
		t.Fatalf("tinjauan saat draf harus ErrInvalidState, dapat %v", err)
	}
	if _, err := store.SendContract(ctx, usecase.SendContractParams{ContractID: id, Scope: kades}); err != nil {
		t.Fatalf("kirim ulang v2: %v", err)
	}
	if n := count(`SELECT COUNT(*) FROM contracts WHERE id = $1 AND status = 'ditinjau'`, id); n != 1 {
		t.Fatal("status harus ditinjau setelah kirim ulang")
	}

	// Tanda tangan penyedia di v1 tidak dihitung: kades menandatangani v2 belum menyegel.
	// Kades v2 dengan gambar ttd/ dan e-meterai; penyedia tidak boleh membubuhkan e-meterai.
	serial := fmt.Sprintf("UJI-%d", time.Now().UnixNano())
	ttdKey := fmt.Sprintf("ttd/uji/%d.png", time.Now().UnixNano())
	fileID, err := store.SaveUploadedFile(ctx, ttdKey, "image/png", 100, kadesID)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := store.SignContract(ctx, usecase.SignContractParams{ContractID: id, UserID: penyediaID, CallerRole: domain.RolePenyedia, MeteraiSerial: "UJI-PENYEDIA-1"}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("e-meterai oleh penyedia harus ErrInvalidInput, dapat %v", err)
	}
	signKades.StorageKey, signKades.FileID, signKades.MeteraiSerial = ttdKey, &fileID, serial
	if sig, seal, err := store.SignContract(ctx, signKades); err != nil || seal != nil || sig.Meterai == nil || sig.GambarURL == "" {
		t.Fatalf("tanda tangan kades v2 tidak boleh menyegel (penyedia baru tanda tangan v1): sig=%+v seal=%v err=%v", sig, seal, err)
	}
	if f, err := store.UploadedFileByID(ctx, fileID); err != nil || len(f.ContractIDs) != 1 || f.ContractIDs[0] != id {
		t.Fatalf("gambar ttd harus tertaut ke kontrak %d: %+v %v", id, f, err)
	}
	life, err = store.GetContractLifecycleDetail(ctx, id, kadesID, domain.RoleKades, &village)
	if err != nil {
		t.Fatal(err)
	}
	var sawMeterai bool
	for _, sg := range life.Signatures {
		if sg.VersionID == v2.ID && sg.PeranPihak == "pertama" {
			sawMeterai = sg.Meterai != nil && sg.Meterai.Serial == serial && sg.FileID != nil && *sg.FileID == fileID
		}
		if sg.PeranPihak == "kedua" && sg.Meterai != nil {
			t.Fatal("e-meterai hanya pada tanda tangan pihak pertama")
		}
	}
	if !sawMeterai {
		t.Fatalf("lifecycle harus memuat gambar dan e-meterai tanda tangan desa v2: %+v", life.Signatures)
	}
	if _, seal, err := store.SignContract(ctx, signVendor); err != nil || seal == nil || seal.VersionID != v2.ID {
		t.Fatalf("segel harus pada v2: seal=%+v err=%v", seal, err)
	}
}

// TestStore_VillageKop: kades desa menyimpan kop (tersaring), desa lain tidak bisa membaca/menulis, audit log tercatat.
func TestStore_VillageKop(t *testing.T) {
	store := getTestStore(t)
	if store == nil {
		return
	}
	defer store.Close()
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, testDBURL())
	if err != nil {
		t.Fatalf("koneksi uji gagal: %v", err)
	}
	defer conn.Close(ctx)
	var kadesID, village int64
	if err := conn.QueryRow(ctx, `SELECT u.id, ur.village_id FROM users u JOIN user_roles ur ON ur.user_id = u.id
		WHERE u.email = 'kades@jejak.id' AND ur.role = 'kades'`).Scan(&kadesID, &village); err != nil {
		t.Skipf("akun demo belum di-seed: %v", err)
	}
	other := village + 1000
	kades := usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &village}
	saved, err := store.SaveVillageKop(ctx, usecase.SaveKopParams{Scope: kades, VillageID: village,
		Raw: map[string]any{"desa": "Sukamaju", "kabupaten": "Banyumas", "logo": "https://cdn.example.id/logo.png", "asing": "x"}})
	if err != nil || saved.Kop == nil || saved.Kop.Desa != "Sukamaju" {
		t.Fatalf("simpan kop: %+v %v", saved, err)
	}
	if _, err := store.SaveVillageKop(ctx, usecase.SaveKopParams{Scope: kades, VillageID: village, Raw: map[string]any{"logo": "javascript:alert(1)"}}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("logo tidak aman harus ErrInvalidInput, dapat %v", err)
	}
	got, err := store.GetVillageKop(ctx, village, kades)
	if err != nil || got.Kop == nil || got.Kop.Logo != "https://cdn.example.id/logo.png" {
		t.Fatalf("baca kop: %+v %v", got, err)
	}
	if _, err := store.GetVillageKop(ctx, village, usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &other}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("kades desa lain membaca kop harus ErrNotFound, dapat %v", err)
	}
	if _, err := store.SaveVillageKop(ctx, usecase.SaveKopParams{Scope: usecase.Scope{UserID: kadesID, Role: domain.RoleKades, VillageID: &other}, VillageID: village, Raw: map[string]any{}}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("kades desa lain menulis kop harus ErrNotFound, dapat %v", err)
	}
	var n int
	if err := conn.QueryRow(ctx, `SELECT COUNT(*) FROM audit_logs WHERE aksi = 'village.kop_update' AND jenis_objek = 'village' AND id_objek = $1 AND aktor_user_id = $2`, village, kadesID).Scan(&n); err != nil || n == 0 {
		t.Fatalf("audit log kop: %d %v", n, err)
	}
}
