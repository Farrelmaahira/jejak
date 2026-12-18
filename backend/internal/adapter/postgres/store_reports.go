package postgres

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// ListPublicContracts mengambil daftar kontrak publik (status dipublikasikan, berjalan, selesai).
func (s *Store) ListPublicContracts(ctx context.Context, villageID int64, search string) ([]domain.PublicContractSummary, error) {
	query := `
		SELECT 
			c.id, 
			c.judul, 
			c.jenis::text, 
			c.nilai, 
			c.tenggat, 
			c.status::text,
			COALESCE(c.village_id, 0),
			COALESCE(v.nama, '') AS village_name,
			COALESCE(cpy.nama, '') AS counterparty_nama
		FROM contracts c
		LEFT JOIN villages v ON v.id = c.village_id
		LEFT JOIN contract_parties cp ON cp.contract_id = c.id AND cp.peran_pihak = 'kedua'
		LEFT JOIN counterparties cpy ON cpy.id = cp.counterparty_id
		WHERE c.status::text IN ('dipublikasikan', 'berjalan', 'selesai')
		  AND ($1::bigint = 0 OR c.village_id = $1)
		  AND ($2::text = '' OR c.judul ILIKE $2)
		ORDER BY c.dibuat_pada DESC
	`
	searchTerm := ""
	if search != "" {
		searchTerm = "%" + search + "%"
	}

	rows, err := s.db.Query(ctx, query, villageID, searchTerm)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []domain.PublicContractSummary
	for rows.Next() {
		var item domain.PublicContractSummary
		if err := rows.Scan(
			&item.ID,
			&item.Judul,
			&item.Jenis,
			&item.Nilai,
			&item.Tenggat,
			&item.Status,
			&item.VillageID,
			&item.VillageName,
			&item.CounterpartyNama,
		); err != nil {
			return nil, err
		}
		item.Nomor = contractNomor(item.VillageID, item.ID)
		list = append(list, item)
	}
	if list == nil {
		list = []domain.PublicContractSummary{}
	}
	return list, nil
}

// GetPublicContractDetail mengambil detail kontrak publik beserta teks klausul pasalnya.
func (s *Store) GetPublicContractDetail(ctx context.Context, villageID int64, contractID int64) (domain.PublicContractDetail, error) {
	query := `
		SELECT 
			c.id, 
			c.judul, 
			c.jenis::text, 
			c.nilai, 
			c.tenggat, 
			c.status::text,
			COALESCE(c.village_id, 0),
			COALESCE(v.nama, '') AS village_name,
			COALESCE(cpy.nama, '') AS counterparty_nama,
			COALESCE(pub.isi_tersaring, '') AS isi_teks,
			COALESCE(aa.skor, 0) AS integrity_score,
			(pv.jawaban_form->'kop')::text AS kop,
			COALESCE(pv.jawaban_form->'format'->>'perataan', '') AS perataan
		FROM contracts c
		LEFT JOIN villages v ON v.id = c.village_id
		LEFT JOIN contract_parties cp ON cp.contract_id = c.id AND cp.peran_pihak = 'kedua'
		LEFT JOIN counterparties cpy ON cpy.id = cp.counterparty_id
		LEFT JOIN LATERAL (
			SELECT id, isi FROM contract_versions
			WHERE contract_id = c.id
			ORDER BY nomor_versi DESC
			LIMIT 1
		) cv ON true
		LEFT JOIN LATERAL (
			SELECT skor FROM ai_audits
			WHERE version_id = cv.id
			ORDER BY dijalankan_pada DESC
			LIMIT 1
		) aa ON true
		LEFT JOIN LATERAL (
			-- hanya teks yang sudah diredaksi saat publikasi; naskah mentah tidak pernah tampil di publik
			SELECT isi_tersaring, version_id FROM publications
			WHERE contract_id = c.id
			ORDER BY waktu DESC, id DESC
			LIMIT 1
		) pub ON true
		-- kop/perataan dari versi yang sama dengan teks publik; hanya dua kunci ini yang diambil dari jawaban_form
		LEFT JOIN contract_versions pv ON pv.id = pub.version_id
		WHERE c.id = $1
		  AND c.status::text IN ('dipublikasikan', 'berjalan', 'selesai')
		  AND ($2::bigint = 0 OR c.village_id = $2)
	`
	var res domain.PublicContractDetail
	var kopJSON *string
	err := s.db.QueryRow(ctx, query, contractID, villageID).Scan(
		&res.ID,
		&res.Judul,
		&res.Jenis,
		&res.Nilai,
		&res.Tenggat,
		&res.Status,
		&res.VillageID,
		&res.VillageName,
		&res.CounterpartyNama,
		&res.IsiTeks,
		&res.IntegrityScore,
		&kopJSON,
		&res.Perataan,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.PublicContractDetail{}, domain.ErrNotFound
		}
		return domain.PublicContractDetail{}, err
	}
	res.Perataan = usecase.PublicPerataan(res.Perataan)
	if kopJSON != nil {
		var raw any
		if json.Unmarshal([]byte(*kopJSON), &raw) == nil {
			res.Kop = usecase.PublicKop(raw, func(id int64) bool { return s.isLogoFile(ctx, id) })
		}
	}

	res.Nomor = contractNomor(res.VillageID, res.ID)
	// Ekstraksi klausul dari isi teks
	res.KlausulList = extractClauses(res.IsiTeks)

	// Hash segel terakhir kontrak ini, supaya warga bisa mencocokkan dokumen lewat /public/seals/verify.
	err = s.db.QueryRow(ctx, `
		SELECT ds.sha256 FROM document_seals ds JOIN contract_versions v ON v.id = ds.version_id
		WHERE v.contract_id = $1 ORDER BY ds.id DESC LIMIT 1`, contractID).Scan(&res.SHA256Hash)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return domain.PublicContractDetail{}, err
	}
	if res.Progres, err = s.publicProgress(ctx, contractID, res.Nilai); err != nil {
		return domain.PublicContractDetail{}, err
	}
	rows, err := s.db.Query(ctx, `
		SELECT s.id, cp.peran_pihak::text, s.waktu
		FROM signatures s JOIN contract_parties cp ON cp.id = s.party_id
		WHERE s.version_id = (SELECT id FROM contract_versions WHERE contract_id = $1 ORDER BY nomor_versi DESC LIMIT 1)
		ORDER BY s.waktu`, contractID)
	if err != nil {
		return domain.PublicContractDetail{}, err
	}
	defer rows.Close()
	res.TandaTangan = []domain.PublicSignature{}
	for rows.Next() {
		var sig domain.PublicSignature
		if err := rows.Scan(&sig.ID, &sig.PeranPihak, &sig.Waktu); err != nil {
			return domain.PublicContractDetail{}, err
		}
		res.TandaTangan = append(res.TandaTangan, sig)
	}
	if err := rows.Err(); err != nil {
		return domain.PublicContractDetail{}, err
	}
	return res, nil
}

// isLogoFile: file id ada dan berkunci logo/ (dilayani publik oleh GET /files/{id}).
func (s *Store) isLogoFile(ctx context.Context, id int64) bool {
	var ok bool
	err := s.db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM files WHERE id = $1 AND kunci_penyimpanan LIKE 'logo/%')`, id).Scan(&ok)
	return err == nil && ok
}

// SetContractStatus mengupdate status kontrak (misal untuk transisi lifecycle publik).
func (s *Store) SetContractStatus(ctx context.Context, id int64, status string) error {
	_, err := s.db.Exec(ctx, `UPDATE contracts SET status = $1::contracts_status_enum WHERE id = $2`, status, id)
	return err
}

// extractClauses mem-parsing judul-judul pasal dari naskah SPK
func extractClauses(text string) []string {
	var clauses []string
	lines := strings.Split(text, "\n")
	for _, l := range lines {
		trimmed := strings.TrimSpace(l)
		if strings.HasPrefix(strings.ToUpper(trimmed), "PASAL ") {
			clauses = append(clauses, trimmed)
		}
	}
	if len(clauses) == 0 {
		clauses = []string{
			"Pasal 1 - Lingkup Pekerjaan / Pengadaan",
			"Pasal 2 - Nilai Kontrak dan Skema Pembayaran",
			"Pasal 3 - Waktu Pelaksanaan dan Tenggat",
			"Pasal 4 - Hak dan Kewajiban",
			"Pasal 5 - Sanksi dan Denda Keterlambatan",
		}
	}
	return clauses
}

// SaveUploadedFile menyimpan metadata file ke tabel files
func (s *Store) SaveUploadedFile(ctx context.Context, key string, mime string, size int64, uploadedBy int64) (int64, error) {
	query := `
		INSERT INTO files (kunci_penyimpanan, mime, ukuran, diunggah_oleh, diunggah_pada)
		VALUES ($1, $2, $3, $4, NOW())
		RETURNING id
	`
	var fileID int64
	err := s.db.QueryRow(ctx, query, key, mime, size, uploadedBy).Scan(&fileID)
	if err != nil {
		return 0, err
	}
	return fileID, nil
}

func (s *Store) UploadedFileByID(ctx context.Context, id int64) (usecase.StoredFile, error) {
	f := usecase.StoredFile{ID: id}
	err := s.db.QueryRow(ctx, `
		SELECT f.kunci_penyimpanan, f.mime, f.ukuran, COALESCE(f.diunggah_oleh, 0),
			ARRAY(SELECT wp.contract_id FROM progress_evidences pe
				JOIN work_progress wp ON wp.id = pe.progress_id WHERE pe.file_id = f.id
			UNION
			SELECT cr.contract_id FROM report_attachments ra
				JOIN citizen_reports cr ON cr.id = ra.report_id WHERE ra.file_id = f.id
			UNION
			SELECT cv.contract_id FROM signatures s
				JOIN contract_versions cv ON cv.id = s.version_id
				WHERE s.referensi = f.kunci_penyimpanan AND f.kunci_penyimpanan LIKE 'ttd/%')
		FROM files f WHERE f.id = $1`, id).Scan(&f.Key, &f.Mime, &f.Ukuran, &f.UploadedBy, &f.ContractIDs)
	return f, notFound(err)
}

// CreateCitizenReport menyimpan laporan pengaduan masyarakat secara atomik
func (s *Store) CreateCitizenReport(ctx context.Context, r domain.CitizenReport, fileIDs []int64) (domain.CitizenReport, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CitizenReport{}, err
	}
	defer tx.Rollback(ctx)

	// Pastikan kontrak ada dan valid
	var contractTitle string
	err = tx.QueryRow(ctx, `SELECT judul FROM contracts WHERE id = $1`, r.ContractID).Scan(&contractTitle)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.CitizenReport{}, fmt.Errorf("contract %d not found: %w", r.ContractID, domain.ErrNotFound)
		}
		return domain.CitizenReport{}, err
	}
	r.ContractTitle = contractTitle

	// Generate kode pelacakan unik format LAP-YYYYMMDD-XXXX
	if r.KodePelacakan == "" {
		r.KodePelacakan = generateTrackingCode()
	}

	reportQuery := `
		INSERT INTO citizen_reports (
			contract_id, pelapor_user_id, kode_pelacakan, kategori, deskripsi, lokasi_lat, lokasi_lng, status, dibuat_pada
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, 'diterima', NOW())
		RETURNING id, status, dibuat_pada
	`
	var statusStr string
	err = tx.QueryRow(
		ctx,
		reportQuery,
		r.ContractID,
		r.PelaporUserID,
		r.KodePelacakan,
		r.Kategori,
		r.Deskripsi,
		r.LokasiLat,
		r.LokasiLng,
	).Scan(&r.ID, &statusStr, &r.DibuatPada)
	if err != nil {
		return domain.CitizenReport{}, err
	}
	r.Status = domain.ReportStatus(statusStr)

	// Hubungkan lampiran foto jika ada
	for _, fID := range fileIDs {
		_, err = tx.Exec(ctx, `INSERT INTO report_attachments (report_id, file_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, r.ID, fID)
		if err != nil {
			return domain.CitizenReport{}, err
		}
	}

	// Buat action log awal "Laporan Diterima"
	actionQuery := `
		INSERT INTO report_actions (report_id, aktor_user_id, tindakan, catatan, waktu)
		VALUES ($1, $2, 'klarifikasi', 'Laporan pengaduan masyarakat telah diterima sistem periksa.', NOW())
		RETURNING id, waktu
	`
	var action domain.ReportAction
	action.ReportID = r.ID
	action.AktorUserID = r.PelaporUserID
	action.AktorPeran = domain.PeranSistem
	action.Tindakan = "klarifikasi"
	action.Catatan = "Laporan pengaduan masyarakat telah diterima sistem periksa."
	_ = tx.QueryRow(ctx, actionQuery, r.ID, r.PelaporUserID).Scan(&action.ID, &action.Waktu)
	r.Actions = []domain.ReportAction{action}
	domain.RedactReporterActions(r.Actions, r.PelaporUserID) // tanda terima = aksi sistem, bukan aksi pelapor

	// Pesan tanpa identitas pelapor; penerima: pembuat kontrak + kades/perangkat desa/BPD desa kontrak.
	if err := notifyVillageOfficials(ctx, tx, r.ContractID, []string{"kades", "perangkat_desa", "bpd"}, "laporan_baru",
		fmt.Sprintf("Laporan warga baru (%s) untuk kontrak \"%s\".", r.KodePelacakan, contractTitle), "/dashboard/laporan"); err != nil {
		return domain.CitizenReport{}, err
	}

	// Aktor sengaja kosong: Jejak Audit terlihat oleh desa, identitas pelapor tidak boleh bocor.
	if err := insertAuditLogObj(ctx, tx, 0, "contract.report_create", "contract", r.ContractID, nil,
		map[string]any{"kode": r.KodePelacakan, "kategori": r.Kategori}, ""); err != nil {
		return domain.CitizenReport{}, err
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CitizenReport{}, err
	}

	return r, nil
}

// ListCitizenReportsByReporter mengambil seluruh laporan yang dikirimkan oleh seorang warga
func (s *Store) ListCitizenReportsByReporter(ctx context.Context, reporterID int64) ([]domain.CitizenReport, error) {
	query := `
		SELECT 
			cr.id, 
			cr.contract_id, 
			COALESCE(c.judul, '') AS contract_title,
			cr.pelapor_user_id, 
			COALESCE(u.nama, '') AS pelapor_nama,
			cr.kode_pelacakan, 
			cr.kategori, 
			cr.deskripsi, 
			cr.lokasi_lat, 
			cr.lokasi_lng, 
			cr.status::text, 
			cr.dibuat_pada
		FROM citizen_reports cr
		LEFT JOIN contracts c ON c.id = cr.contract_id
		LEFT JOIN users u ON u.id = cr.pelapor_user_id
		WHERE cr.pelapor_user_id = $1
		ORDER BY cr.dibuat_pada DESC
	`
	rows, err := s.db.Query(ctx, query, reporterID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []domain.CitizenReport
	for rows.Next() {
		var r domain.CitizenReport
		var statusStr string
		if err := rows.Scan(
			&r.ID,
			&r.ContractID,
			&r.ContractTitle,
			&r.PelaporUserID,
			&r.PelaporNama,
			&r.KodePelacakan,
			&r.Kategori,
			&r.Deskripsi,
			&r.LokasiLat,
			&r.LokasiLng,
			&statusStr,
			&r.DibuatPada,
		); err != nil {
			return nil, err
		}
		r.Status = domain.ReportStatus(statusStr)

		// Attachments
		r.Attachments = s.loadAttachments(ctx, r.ID)
		list = append(list, r)
	}
	if list == nil {
		list = []domain.CitizenReport{}
	}
	return list, nil
}

// GetCitizenReportByID mengambil satu laporan spesifik dengan pengecekan privasi role
func (s *Store) GetCitizenReportByID(ctx context.Context, reportID int64, sc usecase.Scope) (domain.CitizenReport, error) {
	query := `
		SELECT 
			cr.id, 
			cr.contract_id, 
			COALESCE(c.judul, '') AS contract_title,
			cr.pelapor_user_id, 
			CASE WHEN cr.pelapor_user_id = $2 THEN COALESCE(u.nama, '') ELSE '' END AS pelapor_nama,
			cr.kode_pelacakan, 
			cr.kategori, 
			cr.deskripsi, 
			cr.lokasi_lat, 
			cr.lokasi_lng, 
			cr.status::text, 
			cr.dibuat_pada
		FROM citizen_reports cr
		LEFT JOIN contracts c ON c.id = cr.contract_id
		LEFT JOIN users u ON u.id = cr.pelapor_user_id
		WHERE cr.id = $1
	`
	var r domain.CitizenReport
	var statusStr string
	err := s.db.QueryRow(ctx, query, reportID, sc.UserID).Scan(
		&r.ID,
		&r.ContractID,
		&r.ContractTitle,
		&r.PelaporUserID,
		&r.PelaporNama,
		&r.KodePelacakan,
		&r.Kategori,
		&r.Deskripsi,
		&r.LokasiLat,
		&r.LokasiLng,
		&statusStr,
		&r.DibuatPada,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.CitizenReport{}, domain.ErrNotFound
		}
		return domain.CitizenReport{}, err
	}
	r.Status = domain.ReportStatus(statusStr)

	// IDOR: cakupan sama dengan /reports/{id}/actions (warga: laporan sendiri; petugas: desa/wilayah).
	// Di luar cakupan dijawab ErrNotFound agar id laporan tidak bisa ditebak.
	if _, err := s.reportForCaller(ctx, s.db, reportID, sc, false); err != nil {
		if errors.Is(err, domain.ErrForbidden) {
			return domain.CitizenReport{}, domain.ErrNotFound
		}
		return domain.CitizenReport{}, err
	}

	r.Attachments = s.loadAttachments(ctx, r.ID)
	r.Actions = s.loadActions(ctx, r.ID)

	r.RedactFor(sc.UserID)
	return r, nil
}

func (s *Store) loadAttachments(ctx context.Context, reportID int64) []domain.ReportAttachment {
	query := `
		SELECT f.id, f.kunci_penyimpanan, f.mime, f.ukuran, f.diunggah_pada
		FROM report_attachments ra
		JOIN files f ON f.id = ra.file_id
		WHERE ra.report_id = $1
		ORDER BY f.id ASC
	`
	rows, err := s.db.Query(ctx, query, reportID)
	if err != nil {
		return []domain.ReportAttachment{}
	}
	defer rows.Close()

	var list []domain.ReportAttachment
	for rows.Next() {
		var a domain.ReportAttachment
		if err := rows.Scan(&a.FileID, &a.KunciPenyimpanan, &a.Mime, &a.Ukuran, &a.DiunggahPada); err == nil {
			list = append(list, a)
		}
	}
	if list == nil {
		list = []domain.ReportAttachment{}
	}
	return list
}

func (s *Store) loadActions(ctx context.Context, reportID int64) []domain.ReportAction {
	query := `
		SELECT ra.id, ra.report_id, ra.aktor_user_id, COALESCE(u.nama, ''),
			-- Peran saat aksi tidak disimpan: pakai peran petugas aktor yang paling cocok dengan desa/wilayah laporan.
			COALESCE((SELECT ur.role::text FROM user_roles ur
				WHERE ur.user_id = ra.aktor_user_id AND ur.role::text IN ('kades', 'perangkat_desa', 'bpd', 'inspektorat')
				ORDER BY (ur.village_id IS NOT DISTINCT FROM c.village_id AND ur.village_id IS NOT NULL) DESC,
					(ur.region_id IS NOT DISTINCT FROM v.region_id AND ur.region_id IS NOT NULL) DESC,
					array_position(ARRAY['kades', 'perangkat_desa', 'bpd', 'inspektorat'], ur.role::text), ur.id
				LIMIT 1), ''),
			ra.tindakan::text, COALESCE(ra.catatan, ''), COALESCE(ra.diteruskan_ke_role::text, ''), ra.waktu
		FROM report_actions ra
		JOIN citizen_reports cr ON cr.id = ra.report_id
		LEFT JOIN contracts c ON c.id = cr.contract_id
		LEFT JOIN villages v ON v.id = c.village_id
		LEFT JOIN users u ON u.id = ra.aktor_user_id
		WHERE ra.report_id = $1
		ORDER BY ra.waktu ASC
	`
	rows, err := s.db.Query(ctx, query, reportID)
	if err != nil {
		return []domain.ReportAction{}
	}
	defer rows.Close()

	var list []domain.ReportAction
	for rows.Next() {
		var act domain.ReportAction
		var role string
		if err := rows.Scan(&act.ID, &act.ReportID, &act.AktorUserID, &act.AktorNama, &role, &act.Tindakan, &act.Catatan, &act.DiteruskanKeRole, &act.Waktu); err == nil {
			act.AktorPeran = domain.AksiPeran(role)
			list = append(list, act)
		}
	}
	if list == nil {
		list = []domain.ReportAction{}
	}
	return list
}

func generateTrackingCode() string {
	b := make([]byte, 2)
	_, _ = rand.Read(b)
	randSuffix := strings.ToUpper(hex.EncodeToString(b))
	return fmt.Sprintf("LAP-%s-%s", time.Now().Format("20060102"), randSuffix)
}

// ListCitizenReportsByContract mengembalikan laporan warga pada satu kontrak dalam cakupan pemanggil (scopeCond, sama dengan detail kontrak).
func (s *Store) ListCitizenReportsByContract(ctx context.Context, contractID int64, sc usecase.Scope) ([]domain.CitizenReport, error) {
	if err := contractInScope(ctx, s.db, contractID, sc); err != nil {
		return nil, err
	}
	return s.ListCitizenReports(ctx, usecase.ListReportsFilter{Scope: sc, ContractID: &contractID})
}

// ListCitizenReports mengembalikan laporan dalam cakupan pemanggil, deny-by-default:
// warga = laporan sendiri; kades/perangkat/BPD/inspektorat/admin daerah = scopeCond; role lain (termasuk penyedia) = kosong.
func (s *Store) ListCitizenReports(ctx context.Context, f usecase.ListReportsFilter) ([]domain.CitizenReport, error) {
	args := []any{f.Scope.UserID}
	add := func(v any) string { args = append(args, v); return fmt.Sprintf("$%d", len(args)) }

	var where []string
	switch f.Scope.Role {
	case domain.RoleWarga:
		where = append(where, "cr.pelapor_user_id = $1")
	case domain.RoleKades, domain.RolePerangkatDesa, domain.RoleBPD, domain.RoleInspektorat, domain.RoleAdminDaerah:
		where = append(where, scopeCond(f.Scope, &args))
	default:
		// Penyedia sengaja tidak mendapat daftar (tab Laporan kontrak juga menolak penyedia); role tak dikenal juga kosong.
		return []domain.CitizenReport{}, nil
	}
	if f.VillageID > 0 {
		where = append(where, "c.village_id = "+add(f.VillageID))
	}
	if f.ContractID != nil && *f.ContractID > 0 {
		where = append(where, "cr.contract_id = "+add(*f.ContractID))
	}
	if f.Status != nil && *f.Status != "" {
		where = append(where, "cr.status::text = "+add(string(*f.Status)))
	}
	if f.Search != "" {
		p := add("%" + f.Search + "%")
		where = append(where, "(cr.kode_pelacakan ILIKE "+p+" OR cr.deskripsi ILIKE "+p+" OR c.judul ILIKE "+p+")")
	}

	// Nama pelapor hanya dibaca untuk pelapor sendiri ($1); selain itu tidak pernah diambil dari users.
	query := `
		SELECT cr.id, cr.contract_id, COALESCE(c.judul, ''), cr.pelapor_user_id,
			CASE WHEN cr.pelapor_user_id = $1 THEN COALESCE(u.nama, '') ELSE '' END,
			cr.kode_pelacakan, cr.kategori, cr.deskripsi, cr.lokasi_lat, cr.lokasi_lng, cr.status::text, cr.dibuat_pada
		FROM citizen_reports cr
		JOIN contracts c ON c.id = cr.contract_id
		LEFT JOIN users u ON u.id = cr.pelapor_user_id
		WHERE ` + strings.Join(where, " AND ") + `
		ORDER BY cr.dibuat_pada DESC`

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []domain.CitizenReport{}
	for rows.Next() {
		var r domain.CitizenReport
		var statusStr string
		if err := rows.Scan(&r.ID, &r.ContractID, &r.ContractTitle, &r.PelaporUserID, &r.PelaporNama,
			&r.KodePelacakan, &r.Kategori, &r.Deskripsi, &r.LokasiLat, &r.LokasiLng, &statusStr, &r.DibuatPada); err != nil {
			return nil, err
		}
		r.Status = domain.ReportStatus(statusStr)
		list = append(list, r)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	rows.Close()

	for i := range list {
		list[i].Attachments = s.loadAttachments(ctx, list[i].ID)
		list[i].Actions = s.loadActions(ctx, list[i].ID)
		list[i].RedactFor(f.Scope.UserID)
	}
	return list, nil
}
