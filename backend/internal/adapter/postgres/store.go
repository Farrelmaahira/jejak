package postgres

import (
	"context"
	_ "embed"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

//go:embed schema.sql
var schema string

type Store struct {
	db *pgxpool.Pool
}

var _ usecase.Store = (*Store)(nil)

func Open(ctx context.Context, url string) (*Store, error) {
	db, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	return &Store{db: db}, nil
}

func (s *Store) Ping(ctx context.Context) error { return s.db.Ping(ctx) }

func (s *Store) Close() {
	s.db.Close()
}

func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ErrNotFound
	}
	return err
}

func (s *Store) CreateUserWithRole(ctx context.Context, p usecase.RegisterUserParams) (domain.User, error) {
	var user domain.User
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return user, err
	}
	defer tx.Rollback(ctx)

	var userID int64
	var createdAt time.Time
	insertUserSQL := `INSERT INTO users (nama, email, password_hash, status, dibuat_pada)
		VALUES ($1, $2, $3, 'aktif', now()) RETURNING id, dibuat_pada`
	err = tx.QueryRow(ctx, insertUserSQL, p.Nama, p.Email, p.PasswordHash).Scan(&userID, &createdAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return user, domain.ErrConflict
		}
		return user, err
	}

	insertRoleSQL := `INSERT INTO user_roles (user_id, role, village_id) VALUES ($1, $2, $3)`
	_, err = tx.Exec(ctx, insertRoleSQL, userID, string(p.Role), p.VillageID)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return user, fmt.Errorf("domain: invalid village reference: %w", domain.ErrNotFound)
		}
		return user, err
	}

	switch p.Role {
	case domain.RoleWarga:
		insertWargaSQL := `INSERT INTO warga_profiles (user_id, village_id, no_hp) VALUES ($1, $2, $3)`
		_, err = tx.Exec(ctx, insertWargaSQL, userID, p.VillageID, p.NoHP)
		if err != nil {
			return user, err
		}
	case domain.RolePenyedia:
		jenis := p.CounterpartyJenis
		if jenis == "" {
			jenis = "penyedia"
		}
		nama := p.CounterpartyName
		if nama == "" {
			nama = p.Nama
		}
		insertCounterpartySQL := `INSERT INTO counterparties (user_id, nama, jenis, npwp, alamat) VALUES ($1, $2, $3, $4, $5)`
		_, err = tx.Exec(ctx, insertCounterpartySQL, userID, nama, jenis, p.NPWP, p.Alamat)
		if err != nil {
			return user, err
		}
	}

	if err := insertAuditLogObj(ctx, tx, userID, "user.register", "user", userID, nil, map[string]any{"role": string(p.Role)}, ""); err != nil {
		return user, err
	}

	if err := tx.Commit(ctx); err != nil {
		return user, err
	}

	user = domain.User{
		ID:                userID,
		Email:             p.Email,
		Role:              p.Role,
		Name:              p.Nama,
		Status:            "aktif",
		VillageID:         p.VillageID,
		NoHP:              p.NoHP,
		CounterpartyName:  p.CounterpartyName,
		CounterpartyJenis: p.CounterpartyJenis,
		NPWP:              p.NPWP,
		Alamat:            p.Alamat,
		CreatedAt:         createdAt,
		UpdatedAt:         createdAt,
	}
	return user, nil
}

func (s *Store) UserByEmail(ctx context.Context, email string) (domain.User, error) {
	var u domain.User
	var roleStr string
	// Akun demo (kades@jejak.id, dst.) kini akun nyata dari scripts/seed_demo.sql; tidak ada alias email lagi.
	lookupEmail := strings.ToLower(strings.TrimSpace(email))
	query := `SELECT u.id, u.nama, u.email, u.password_hash, u.status, u.dibuat_pada,
		COALESCE(ur.role::text, ''), ur.village_id, COALESCE(v.nama, ''), v.region_id, COALESCE(rg.nama, '')
		FROM users u
		LEFT JOIN user_roles ur ON u.id = ur.user_id
		LEFT JOIN villages v ON ur.village_id = v.id
		LEFT JOIN regions rg ON rg.id = v.region_id
		WHERE LOWER(u.email) = LOWER($1)
		ORDER BY ` + rolePriority + `
		LIMIT 1`
	err := s.db.QueryRow(ctx, query, lookupEmail).Scan(
		&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Status, &u.CreatedAt,
		&roleStr, &u.VillageID, &u.VillageName, &u.RegionID, &u.RegionName,
	)
	if err != nil {
		return u, notFound(err)
	}
	u.Role = domain.UserRole(roleStr)
	u.UpdatedAt = u.CreatedAt
	return u, s.loadUserRegions(ctx, &u)
}

// rolePriority: urutan role yang dipakai sesi bila akun punya beberapa baris user_roles (tanpa ini LIMIT 1 acak).
// Petugas desa dulu, lalu pengawas, penyedia, warga; seri diputus oleh baris yang lebih dulu dibuat.
const rolePriority = `array_position(ARRAY['kades','perangkat_desa','bpd','inspektorat','admin_daerah','penyedia','warga'], ur.role::text) NULLS LAST, ur.id`

// loadUserRegions mengisi wilayah kerja (user_roles.region_id) untuk inspektorat/admin daerah; role lain mendapat array kosong.
func (s *Store) loadUserRegions(ctx context.Context, u *domain.User) error {
	u.Regions = []domain.Region{}
	if u.Role != domain.RoleInspektorat && u.Role != domain.RoleAdminDaerah {
		return nil
	}
	rows, err := s.db.Query(ctx, `SELECT DISTINCT r.id, r.nama FROM user_roles ur JOIN regions r ON r.id = ur.region_id
		WHERE ur.user_id = $1 AND ur.role::text = $2 ORDER BY r.id`, u.ID, string(u.Role))
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var r domain.Region
		if err := rows.Scan(&r.ID, &r.Nama); err != nil {
			return err
		}
		u.Regions = append(u.Regions, r)
	}
	return rows.Err()
}

func (s *Store) UserByID(ctx context.Context, id int64) (domain.User, error) {
	var u domain.User
	var roleStr string
	query := `SELECT u.id, u.nama, u.email, u.password_hash, u.status, u.dibuat_pada,
		COALESCE(ur.role::text, ''), ur.village_id, COALESCE(v.nama, ''), v.region_id, COALESCE(rg.nama, ''),
		COALESCE(wp.no_hp, ''), k.id, COALESCE(k.nama, ''), COALESCE(k.jenis::text, ''), COALESCE(k.npwp, ''), COALESCE(k.alamat, '')
		FROM users u
		LEFT JOIN user_roles ur ON u.id = ur.user_id
		LEFT JOIN villages v ON ur.village_id = v.id
		LEFT JOIN regions rg ON rg.id = v.region_id
		LEFT JOIN warga_profiles wp ON wp.user_id = u.id
		LEFT JOIN counterparties k ON k.user_id = u.id
		WHERE u.id = $1
		ORDER BY ` + rolePriority + `, k.id
		LIMIT 1`
	err := s.db.QueryRow(ctx, query, id).Scan(
		&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Status, &u.CreatedAt,
		&roleStr, &u.VillageID, &u.VillageName, &u.RegionID, &u.RegionName,
		&u.NoHP, &u.CounterpartyID, &u.CounterpartyName, &u.CounterpartyJenis, &u.NPWP, &u.Alamat,
	)
	if err != nil {
		return u, notFound(err)
	}
	u.Role = domain.UserRole(roleStr)
	u.UpdatedAt = u.CreatedAt
	return u, s.loadUserRegions(ctx, &u)
}

// ListContracts memakai aturan cakupan bersama (scopeCond): penyedia hanya kontrak usahanya yang sudah dikirim, dst.
func (s *Store) ListContracts(ctx context.Context, sc usecase.Scope, search string) ([]domain.Contract, error) {
	baseQuery := `
		SELECT 
			c.id,
			COALESCE(c.village_id, 0),
			COALESCE(v.nama, 'Desa Sukamaju') as village_name,
			c.judul as title,
			c.jenis::text as category,
			COALESCE(cp.nama, 'Penyedia') as vendor_name,
			c.nilai as amount,
			c.status::text as status,
			COALESCE(ds.sha256, '') as sha256_hash,
			COALESCE(aa.skor, 0) as integrity_score,
			c.dibuat_oleh,
			c.dibuat_pada,
			COALESCE(wp.persen_selesai, 0) as progres
		FROM contracts c
		LEFT JOIN villages v ON c.village_id = v.id
		LEFT JOIN contract_parties p ON p.contract_id = c.id AND p.peran_pihak = 'kedua'
		LEFT JOIN counterparties cp ON cp.id = p.counterparty_id
		LEFT JOIN contract_versions cv ON cv.contract_id = c.id AND cv.nomor_versi = 1
		LEFT JOIN LATERAL (SELECT a.skor FROM ai_audits a JOIN contract_versions v ON v.id = a.version_id
			WHERE v.contract_id = c.id ORDER BY a.id DESC LIMIT 1) aa ON TRUE
		LEFT JOIN LATERAL (SELECT d.sha256 FROM document_seals d JOIN contract_versions v ON v.id = d.version_id
			WHERE v.contract_id = c.id ORDER BY d.id DESC LIMIT 1) ds ON TRUE
		LEFT JOIN LATERAL (SELECT w.persen_selesai FROM work_progress w
			WHERE w.contract_id = c.id ORDER BY w.waktu DESC, w.id DESC LIMIT 1) wp ON TRUE
	`

	var args []any
	baseQuery += " WHERE " + scopeCond(sc, &args)
	if search != "" {
		args = append(args, "%"+search+"%")
		baseQuery += fmt.Sprintf(" AND (c.judul ILIKE $%d OR COALESCE(cp.nama, '') ILIKE $%d)", len(args), len(args))
	}
	baseQuery += " ORDER BY c.dibuat_pada DESC"

	rows, err := s.db.Query(ctx, baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []domain.Contract
	for rows.Next() {
		var (
			id             int64
			vID            int64
			vName          string
			title          string
			cat            string
			vendorName     string
			amount         float64
			statusStr      string
			sha256         string
			integrityScore float64
			createdBy      int64
			dibuatPada     time.Time
			progres        float64
		)

		if err := rows.Scan(
			&id, &vID, &vName, &title, &cat, &vendorName,
			&amount, &statusStr, &sha256, &integrityScore,
			&createdBy, &dibuatPada, &progres,
		); err != nil {
			return nil, err
		}

		list = append(list, domain.Contract{
			ID:                 strconv.FormatInt(id, 10),
			ContractNumber:     contractNomor(vID, id),
			VillageID:          strconv.FormatInt(vID, 10),
			VillageName:        vName,
			Title:              title,
			Category:           cat,
			VendorName:         vendorName,
			Amount:             int64(amount),
			Status:             domain.ContractStatus(statusStr),
			SHA256Hash:         sha256,
			IntegrityScore:     integrityScore,
			Rating:             5.0,
			Volume:             "-",
			FiscalYear:         dibuatPada.Year(),
			ClausesCount:       8,
			MandatoryFulfilled: 8,
			CreatedBy:          strconv.FormatInt(createdBy, 10),
			CreatedAt:          dibuatPada,
			UpdatedAt:          dibuatPada,
			Progress:           int(progres),
		})
	}

	if list == nil {
		list = []domain.Contract{}
	}
	return list, nil
}

// ContractByID: kontrak di luar cakupan pemanggil = ErrNotFound (bukan 403) agar id tidak bisa ditebak.
func (s *Store) ContractByID(ctx context.Context, id string, sc usecase.Scope) (domain.Contract, error) {
	contractID, err := strconv.ParseInt(id, 10, 64)
	if err != nil {
		parts := strings.Split(id, "-")
		if len(parts) > 0 {
			contractID, _ = strconv.ParseInt(parts[len(parts)-1], 10, 64)
		}
	}
	if contractID <= 0 {
		return domain.Contract{}, domain.ErrNotFound
	}

	query := `
		SELECT 
			c.id,
			COALESCE(c.village_id, 0),
			COALESCE(v.nama, 'Desa Sukamaju') as village_name,
			c.judul as title,
			c.jenis::text as category,
			COALESCE(cp.nama, 'Penyedia') as vendor_name,
			c.nilai as amount,
			c.status::text as status,
			COALESCE(ds.sha256, '') as sha256_hash,
			COALESCE(aa.skor, 0) as integrity_score,
			c.dibuat_oleh,
			c.dibuat_pada
		FROM contracts c
		LEFT JOIN villages v ON c.village_id = v.id
		LEFT JOIN contract_parties p ON p.contract_id = c.id AND p.peran_pihak = 'kedua'
		LEFT JOIN counterparties cp ON cp.id = p.counterparty_id
		LEFT JOIN contract_versions cv ON cv.contract_id = c.id AND cv.nomor_versi = 1
		LEFT JOIN ai_audits aa ON aa.version_id = cv.id
		LEFT JOIN document_seals ds ON ds.version_id = cv.id
		WHERE c.id = $1 AND `
	args := []any{contractID}
	query += scopeCond(sc, &args)

	var (
		cID            int64
		vID            int64
		vName          string
		title          string
		cat            string
		vendorName     string
		amount         float64
		statusStr      string
		sha256         string
		integrityScore float64
		createdBy      int64
		dibuatPada     time.Time
	)

	err = s.db.QueryRow(ctx, query, args...).Scan(
		&cID, &vID, &vName, &title, &cat, &vendorName,
		&amount, &statusStr, &sha256, &integrityScore,
		&createdBy, &dibuatPada,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.Contract{}, domain.ErrNotFound
		}
		return domain.Contract{}, err
	}

	return domain.Contract{
		ID:                 strconv.FormatInt(cID, 10),
		ContractNumber:     contractNomor(vID, cID),
		VillageID:          strconv.FormatInt(vID, 10),
		VillageName:        vName,
		Title:              title,
		Category:           cat,
		VendorName:         vendorName,
		Amount:             int64(amount),
		Status:             domain.ContractStatus(statusStr),
		SHA256Hash:         sha256,
		IntegrityScore:     integrityScore,
		Rating:             5.0,
		Volume:             "-",
		FiscalYear:         dibuatPada.Year(),
		ClausesCount:       8,
		MandatoryFulfilled: 8,
		CreatedBy:          strconv.FormatInt(createdBy, 10),
		CreatedAt:          dibuatPada,
		UpdatedAt:          dibuatPada,
	}, nil
}

func (s *Store) CreateContract(ctx context.Context, c domain.Contract) (domain.Contract, error) {
	return c, errors.New("deprecated: use CreateContractWithDetails instead")
}

func (s *Store) UpdateContractStatus(ctx context.Context, id string, status domain.ContractStatus, hash string, score float64) error {
	contractID, err := strconv.ParseInt(id, 10, 64)
	if err != nil {
		parts := strings.Split(id, "-")
		if len(parts) > 0 {
			contractID, _ = strconv.ParseInt(parts[len(parts)-1], 10, 64)
		}
	}
	query := `UPDATE contracts SET status = $1 WHERE id = $2`
	cmd, err := s.db.Exec(ctx, query, string(status), contractID)
	if err != nil {
		return err
	}
	if cmd.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (s *Store) CreateEvidence(ctx context.Context, e domain.EvidenceFile) (domain.EvidenceFile, error) {
	query := `INSERT INTO evidence_files (id, contract_id, file_key, file_name, mime_type, file_size_bytes, uploaded_by, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`
	_, err := s.db.Exec(ctx, query, e.ID, e.ContractID, e.FileKey, e.FileName, e.MimeType, e.FileSizeBytes, e.UploadedBy, e.CreatedAt)
	return e, err
}

func (s *Store) ListEvidenceByContract(ctx context.Context, contractID string) ([]domain.EvidenceFile, error) {
	query := `SELECT id, contract_id, file_key, file_name, mime_type, file_size_bytes, uploaded_by, created_at FROM evidence_files WHERE contract_id = $1 ORDER BY created_at ASC`
	rows, err := s.db.Query(ctx, query, contractID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []domain.EvidenceFile
	for rows.Next() {
		var e domain.EvidenceFile
		if err := rows.Scan(&e.ID, &e.ContractID, &e.FileKey, &e.FileName, &e.MimeType, &e.FileSizeBytes, &e.UploadedBy, &e.CreatedAt); err != nil {
			return nil, err
		}
		list = append(list, e)
	}
	return list, nil
}

// GetDashboardMetrics menghitung dalam cakupan pemanggil (scopeCond); tanpa cakupan (mis. warga, kades tanpa desa) hasilnya nol.
func (s *Store) GetDashboardMetrics(ctx context.Context, sc usecase.Scope) (domain.DashboardMetrics, error) {
	var m domain.DashboardMetrics
	args := []any{}
	cond := scopeCond(sc, &args) + ` AND c.status <> 'dibatalkan'`
	countQuery := `SELECT 
			COUNT(*),
			COALESCE(SUM(nilai), 0),
			COUNT(*) FILTER (WHERE status = 'ditinjau' OR status = 'diaudit'),
			COUNT(*) FILTER (WHERE status = 'berjalan' OR status = 'selesai')
			FROM contracts c WHERE ` + cond

	err := s.db.QueryRow(ctx, countQuery, args...).Scan(
		&m.ActiveContractsCount,
		&m.TotalRealizationBudget,
		&m.PendingReviewCount,
		&m.SealedContractsCount,
	)
	if err != nil {
		return m, err
	}

	// IntegrityIndex: rata-rata skor audit AI terbaru tiap kontrak (yang tidak dibatalkan) dalam cakupan; 0 bila belum ada audit.
	scoreQuery := `SELECT COALESCE(ROUND(AVG(a.skor)), 0) FROM contracts c
		JOIN LATERAL (SELECT x.skor FROM ai_audits x JOIN contract_versions v ON v.id = x.version_id
			WHERE v.contract_id = c.id ORDER BY x.id DESC LIMIT 1) a ON TRUE
		WHERE ` + cond
	var avg float64
	if err := s.db.QueryRow(ctx, scoreQuery, args...).Scan(&avg); err != nil {
		return m, err
	}
	m.IntegrityIndex = int(avg)

	return m, nil
}
