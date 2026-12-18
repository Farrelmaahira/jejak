package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"

	"github.com/jackc/pgx/v5"
	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// reviewInContract: tinjauan harus milik kontrak ini dan kontrak dalam cakupan pemanggil; selain itu ErrNotFound.
// Mengembalikan judul kontrak dan nomor pasal tinjauan (0 = tanpa pasal) untuk pesan notifikasi.
func reviewInContract(ctx context.Context, tx pgx.Tx, contractID, reviewID int64, sc usecase.Scope) (judul string, urutan int, err error) {
	if err := contractInScope(ctx, tx, contractID, sc); err != nil {
		if errors.Is(err, domain.ErrForbidden) {
			return "", 0, domain.ErrNotFound
		}
		return "", 0, err
	}
	err = tx.QueryRow(ctx, `SELECT c.judul, COALESCE(cc.urutan, 0) FROM contract_reviews cr
		JOIN contract_versions cv ON cv.id = cr.version_id
		JOIN contracts c ON c.id = cv.contract_id
		LEFT JOIN contract_clauses cc ON cc.id = cr.clause_id
		WHERE cr.id = $1 AND cv.contract_id = $2
		FOR UPDATE OF cr`, reviewID, contractID).Scan(&judul, &urutan)
	return judul, urutan, notFound(err)
}

func pasalText(urutan int) string {
	if urutan > 0 {
		return fmt.Sprintf("Pasal %d ", urutan)
	}
	return ""
}

// AddReviewReply: penyedia pihak kedua atau kades/perangkat desa kontrak membalas satu tinjauan; pihak lawan diberi tahu.
func (s *Store) AddReviewReply(ctx context.Context, p usecase.ReviewReplyParams) (domain.ReviewReply, error) {
	peran := "penyedia"
	if usecase.IsDesa(p.Scope.Role) {
		peran = "desa"
	} else if p.Scope.Role != domain.RolePenyedia {
		return domain.ReviewReply{}, domain.ErrForbidden
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.ReviewReply{}, err
	}
	defer tx.Rollback(ctx)

	judul, urutan, err := reviewInContract(ctx, tx, p.ContractID, p.ReviewID, p.Scope)
	if err != nil {
		return domain.ReviewReply{}, err
	}
	r := domain.ReviewReply{ReviewID: p.ReviewID, AuthorRole: peran, Isi: p.Isi}
	if err := tx.QueryRow(ctx, `INSERT INTO contract_review_replies (review_id, author_user_id, peran, isi, waktu)
		VALUES ($1, $2, $3, $4, NOW()) RETURNING id, waktu`, p.ReviewID, p.Scope.UserID, peran, p.Isi).Scan(&r.ID, &r.Waktu); err != nil {
		return domain.ReviewReply{}, err
	}
	if r.AuthorName, err = replyAuthorName(ctx, tx, p.ContractID, p.Scope.UserID, peran); err != nil {
		return domain.ReviewReply{}, err
	}
	if err := insertAuditLog(ctx, tx, p.Scope.UserID, "contract.review_reply", p.ContractID, nil,
		map[string]any{"reviewId": p.ReviewID, "replyId": r.ID, "peran": peran}, p.ActorIP); err != nil {
		return domain.ReviewReply{}, err
	}
	link := contractLink(p.ContractID)
	if peran == "penyedia" {
		err = notifyVillageOfficials(ctx, tx, p.ContractID, []string{"kades", "perangkat_desa"}, "komentar_dibalas",
			fmt.Sprintf("Penyedia membalas komentar %spada kontrak \"%s\".", pasalText(urutan), judul), link)
	} else if vendor, verr := vendorUserID(ctx, tx, p.ContractID); verr != nil {
		err = verr
	} else if vendor != p.Scope.UserID {
		err = notify(ctx, tx, vendor, "komentar_dibalas",
			fmt.Sprintf("Desa membalas komentar %spada kontrak \"%s\".", pasalText(urutan), judul), link)
	}
	if err != nil {
		return domain.ReviewReply{}, err
	}
	return r, tx.Commit(ctx)
}

// replyAuthorName: desa = nama petugas; penyedia = nama usaha pihak kedua (fallback "Penyedia").
func replyAuthorName(ctx context.Context, q querier, contractID, userID int64, peran string) (string, error) {
	var name string
	sql := `SELECT COALESCE(NULLIF(nama, ''), 'Desa') FROM users WHERE id = $1`
	arg := userID
	if peran == "penyedia" {
		sql = `SELECT COALESCE((SELECT NULLIF(k.nama, '') FROM contract_parties cp JOIN counterparties k ON k.id = cp.counterparty_id
			WHERE cp.contract_id = $1 AND cp.peran_pihak = 'kedua' LIMIT 1), 'Penyedia')`
		arg = contractID
	}
	return name, q.QueryRow(ctx, sql, arg).Scan(&name)
}

// ResolveReview: kades/perangkat desa menandai tinjauan selesai. Idempoten (yang sudah selesai tidak diubah).
func (s *Store) ResolveReview(ctx context.Context, p usecase.ResolveReviewParams) error {
	if !usecase.IsDesa(p.Scope.Role) {
		return domain.ErrForbidden
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, _, err := reviewInContract(ctx, tx, p.ContractID, p.ReviewID, p.Scope); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, `UPDATE contract_reviews SET selesai_pada = NOW(), selesai_oleh = $2 WHERE id = $1 AND selesai_pada IS NULL`,
		p.ReviewID, p.Scope.UserID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 1 {
		if err := insertAuditLog(ctx, tx, p.Scope.UserID, "contract.review_resolve", p.ContractID, nil,
			map[string]any{"reviewId": p.ReviewID}, p.ActorIP); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

// attachReviewThreads mengisi Replies dan Resolved. Tidak menggagalkan lifecycle bila migrasi
// scripts/migrate_review_replies_kop.sql belum dijalankan: hanya warning, balasan kosong.
func (s *Store) attachReviewThreads(ctx context.Context, contractID int64, reviews []domain.ContractReview) {
	idx := map[int64]int{}
	for i := range reviews {
		reviews[i].Replies = []domain.ReviewReply{}
		idx[reviews[i].ID] = i
	}
	if len(reviews) == 0 {
		return
	}
	rows, err := s.db.Query(ctx, `
		SELECT r.id, r.review_id, r.peran,
			CASE WHEN r.peran = 'penyedia' THEN COALESCE(NULLIF(k.nama, ''), 'Penyedia') ELSE COALESCE(NULLIF(u.nama, ''), 'Desa') END,
			r.isi, r.waktu, cr.selesai_pada IS NOT NULL
		FROM contract_review_replies r
		JOIN contract_reviews cr ON cr.id = r.review_id
		JOIN contract_versions cv ON cv.id = cr.version_id
		LEFT JOIN users u ON u.id = r.author_user_id
		LEFT JOIN contract_parties cp ON cp.contract_id = cv.contract_id AND cp.peran_pihak = 'kedua'
		LEFT JOIN counterparties k ON k.id = cp.counterparty_id
		WHERE cv.contract_id = $1 ORDER BY r.id`, contractID)
	if err != nil {
		slog.Warn("balasan tinjauan tidak dimuat (migrate_review_replies_kop.sql sudah dijalankan?)", "err", err)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var r domain.ReviewReply
		var resolved bool
		if err := rows.Scan(&r.ID, &r.ReviewID, &r.AuthorRole, &r.AuthorName, &r.Isi, &r.Waktu, &resolved); err != nil {
			slog.Warn("balasan tinjauan gagal dibaca", "err", err)
			return
		}
		if i, ok := idx[r.ReviewID]; ok {
			reviews[i].Replies = append(reviews[i].Replies, r)
		}
	}
	rows.Close()
	res, err := s.db.Query(ctx, `SELECT cr.id FROM contract_reviews cr JOIN contract_versions cv ON cv.id = cr.version_id
		WHERE cv.contract_id = $1 AND cr.selesai_pada IS NOT NULL`, contractID)
	if err != nil {
		slog.Warn("status selesai tinjauan tidak dimuat", "err", err)
		return
	}
	defer res.Close()
	for res.Next() {
		var id int64
		if res.Scan(&id) == nil {
			if i, ok := idx[id]; ok {
				reviews[i].Resolved = true
			}
		}
	}
}

// ---- Kop surat desa ----

// villageInScope: desa milik kades/perangkat pemanggil, atau desa yang punya kontrak dalam cakupan pemanggil.
func villageInScope(ctx context.Context, q querier, villageID int64, sc usecase.Scope) error {
	if usecase.IsDesa(sc.Role) && sc.VillageID != nil && *sc.VillageID == villageID {
		return nil // keberadaan desa diperiksa oleh query pemanggil
	}
	args := []any{villageID}
	cond := scopeCond(sc, &args)
	var ok bool
	if err := q.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM contracts c WHERE c.village_id = $1 AND `+cond+`)`, args...).Scan(&ok); err != nil {
		return err
	}
	if !ok {
		return domain.ErrNotFound
	}
	return nil
}

func (s *Store) GetVillageKop(ctx context.Context, villageID int64, sc usecase.Scope) (domain.VillageKop, error) {
	out := domain.VillageKop{VillageID: villageID}
	if err := villageInScope(ctx, s.db, villageID, sc); err != nil {
		return out, err
	}
	var raw []byte
	if err := s.db.QueryRow(ctx, `SELECT kop FROM villages WHERE id = $1`, villageID).Scan(&raw); err != nil {
		return out, notFound(err)
	}
	if raw != nil {
		var m map[string]any
		if err := json.Unmarshal(raw, &m); err != nil {
			return out, err
		}
		// Disaring ulang saat dibaca: file logo yang kemudian dihapus tidak ikut tampil.
		out.Kop = usecase.PublicKop(m, func(id int64) bool { return s.isLogoFile(ctx, id) })
	}
	return out, nil
}

func (s *Store) SaveVillageKop(ctx context.Context, p usecase.SaveKopParams) (domain.VillageKop, error) {
	out := domain.VillageKop{VillageID: p.VillageID}
	if !usecase.IsDesa(p.Scope.Role) {
		return out, domain.ErrForbidden
	}
	if p.Scope.VillageID == nil || *p.Scope.VillageID != p.VillageID {
		return out, domain.ErrNotFound
	}
	kop, err := usecase.ValidateKop(p.Raw, func(id int64) bool { return s.isLogoFile(ctx, id) })
	if err != nil {
		return out, err
	}
	b, err := json.Marshal(kop)
	if err != nil {
		return out, err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return out, err
	}
	defer tx.Rollback(ctx)
	var before []byte
	if err := tx.QueryRow(ctx, `SELECT kop FROM villages WHERE id = $1 FOR UPDATE`, p.VillageID).Scan(&before); err != nil {
		return out, notFound(err)
	}
	if _, err := tx.Exec(ctx, `UPDATE villages SET kop = $2 WHERE id = $1`, p.VillageID, b); err != nil {
		return out, err
	}
	var sebelum any
	if before != nil {
		sebelum = json.RawMessage(before)
	}
	if err := insertAuditLogObj(ctx, tx, p.Scope.UserID, "village.kop_update", "village", p.VillageID, sebelum, kop, p.ActorIP); err != nil {
		return out, err
	}
	out.Kop = kop
	return out, tx.Commit(ctx)
}
