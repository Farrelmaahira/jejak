package usecase

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"log/slog"
	"math"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"jejak-backend/internal/domain"
)

// Scope adalah identitas pemanggil untuk membatasi kontrak yang boleh dilihat (desa/wilayah/pihak).
type Scope struct {
	UserID    int64
	Role      domain.UserRole
	VillageID *int64
}

// IsDesa: role pemerintah desa yang boleh mengelola termin, SPK, dan pembayaran.
func IsDesa(r domain.UserRole) bool { return r == domain.RoleKades || r == domain.RolePerangkatDesa }

// CanViewMonitoring: role yang boleh melihat termin, segel, jejak audit (dengan scope).
func CanViewMonitoring(r domain.UserRole) bool {
	switch r {
	case domain.RoleKades, domain.RolePerangkatDesa, domain.RoleBPD, domain.RoleInspektorat, domain.RolePenyedia:
		return true
	}
	return false
}

const (
	MaxTerms          = 24
	MaxProgressURLs   = 10
	MaxProgressFiles  = 10
	MaxReportFindings = 50
	ResetTokenTTL     = 30 * time.Minute
	LimitResetPerKey  = 5
	WindowResetRL     = 15 * time.Minute
	LimitSealVerify   = 30
	WindowSealVerify  = time.Minute
	// Ringkasan AI memanggil LLM hanya saat cache kosong; batas ini menahan penyalahgunaan per IP.
	LimitSummary   = 10
	WindowSummary  = 10 * time.Minute
	LimitPwChange  = 10
	WindowPwChange = 15 * time.Minute
	LimitUpload    = 30
	WindowUpload   = 10 * time.Minute
)

func KeyRLReset(k string) string        { return "jejak:rl:reset:" + k }
func KeyRLSealVerify(ip string) string  { return "jejak:rl:seal:" + ip }
func KeyRLSummary(ip string) string     { return "jejak:rl:summary:" + ip }
func KeyRLPwChange(userID int64) string { return fmt.Sprintf("jejak:rl:pwchange:%d", userID) }
func KeyRLUpload(userID int64) string   { return fmt.Sprintf("jejak:rl:upload:%d", userID) }

type TermInput struct {
	Persen     float64
	JatuhTempo time.Time
}

type SetTermsParams struct {
	ContractID int64
	Scope      Scope
	Terms      []TermInput
	ActorIP    string
}

type SetSPKParams struct {
	ContractID int64
	Scope      Scope
	SPK        domain.SPK
	ActorIP    string
}

type ReportProgressParams struct {
	ContractID    int64
	Scope         Scope
	TermID        *int64
	PersenSelesai float64
	Catatan       string
	FileIDs       []int64
	BuktiURL      []string
	ActorIP       string
}

type PayTermParams struct {
	ContractID       int64
	TermID           int64
	Scope            Scope
	RealisasiNominal *float64
	TanggalRealisasi *time.Time
	ActorIP          string
}

type AuditLogFilter struct {
	Scope      Scope
	ContractID *int64
	ActorID    *int64
	Aksi       string // kode aksi persis, mis. "contract.send"; kosong = semua
	From       string // YYYY-MM-DD, kosong = tanpa batas
	To         string // YYYY-MM-DD inklusif
	Limit      int
	Before     int64
}

type CreateAuditReportParams struct {
	Scope      Scope
	ContractID int64
	Jenis      string
	Ringkasan  string
	Terbit     bool
	Findings   []domain.AuditReportFinding
	ActorIP    string
}

type CreateRegionRuleParams struct {
	ActorID                 int64
	RegionID                int64
	AmbangPembelianLangsung *float64
	AmbangPenawaran         *float64
	DasarHukum              string
	BerlakuSejak            time.Time
	ActorIP                 string
}

type AssignOversightParams struct {
	ActorID        int64
	RegionIDs      []int64
	ContractID     int64
	PengawasUserID int64
	Jenis          string
	ActorIP        string
}

type UpdateProfileParams struct {
	UserID int64
	Role   domain.UserRole
	Nama   *string
	NoHP   *string
	Usaha  *UsahaInput
	IP     string
}

type UsahaInput struct {
	Nama   string
	NPWP   string
	Alamat string
}

// BuildTermSchedule memvalidasi jadwal termin dan menghitung nominal dari nilai kontrak.
// Total persen wajib 100; sisa pembulatan rupiah masuk termin terakhir agar total nominal = nilai.
func BuildTermSchedule(nilai float64, in []TermInput) ([]domain.PaymentTerm, error) {
	if len(in) == 0 || len(in) > MaxTerms {
		return nil, fmt.Errorf("%w: jumlah termin harus 1-%d", domain.ErrInvalidInput, MaxTerms)
	}
	var total, sum float64
	out := make([]domain.PaymentTerm, len(in))
	for i, t := range in {
		if t.Persen <= 0 || t.Persen > 100 {
			return nil, fmt.Errorf("%w: persen termin ke-%d harus di antara 0 dan 100", domain.ErrInvalidInput, i+1)
		}
		if t.JatuhTempo.IsZero() {
			return nil, fmt.Errorf("%w: jatuhTempo termin ke-%d wajib diisi", domain.ErrInvalidInput, i+1)
		}
		if i > 0 && t.JatuhTempo.Before(in[i-1].JatuhTempo) {
			return nil, fmt.Errorf("%w: jatuhTempo termin ke-%d tidak boleh sebelum termin sebelumnya", domain.ErrInvalidInput, i+1)
		}
		total += t.Persen
		nominal := math.Round(nilai * t.Persen / 100)
		if i == len(in)-1 {
			nominal = math.Round(nilai) - sum
		}
		sum += nominal
		out[i] = domain.PaymentTerm{Urutan: i + 1, Persen: t.Persen, Nominal: nominal, JatuhTempo: t.JatuhTempo, Status: domain.TermRencana}
	}
	if math.Abs(total-100) > 0.01 {
		return nil, fmt.Errorf("%w: total persen termin harus 100 (sekarang %.2f)", domain.ErrInvalidInput, total)
	}
	return out, nil
}

// CanSetTerms: jadwal termin bisa diganti selama belum ada termin dibayar. Setelah kontrak
// ditandatangani, jadwal hanya boleh diisi sekali (kontrak lama tanpa termin), tidak diganti.
func CanSetTerms(status domain.ContractStatus, hasTerms, anyPaid bool) error {
	switch {
	case anyPaid:
		return fmt.Errorf("%w: sudah ada termin yang dibayar", domain.ErrInvalidState)
	case status == domain.StatusDone || status == domain.StatusCancelled:
		return fmt.Errorf("%w: kontrak sudah selesai atau dibatalkan", domain.ErrInvalidState)
	case status.Locked() && hasTerms:
		return fmt.Errorf("%w: jadwal termin kontrak yang sudah ditandatangani tidak bisa diubah", domain.ErrInvalidState)
	}
	return nil
}

// CanSetSPK: SPK terbit setelah kontrak ditandatangani dan sebelum selesai.
func CanSetSPK(status domain.ContractStatus) error {
	switch status {
	case domain.StatusSigned, domain.StatusPublished, domain.StatusRunning:
		return nil
	}
	return fmt.Errorf("%w: SPK hanya bisa disimpan untuk kontrak yang sudah ditandatangani dan belum selesai", domain.ErrInvalidState)
}

// StatusAfterSPK: kontrak yang sudah dipublikasikan mulai berjalan saat SPK terbit.
func StatusAfterSPK(status domain.ContractStatus) domain.ContractStatus {
	if status == domain.StatusPublished {
		return domain.StatusRunning
	}
	return status
}

// CanReportProgress: progres fisik hanya dilaporkan saat kontrak berjalan; termin yang dirujuk belum dibayar.
func CanReportProgress(status domain.ContractStatus, term *domain.PaymentTermStatus) error {
	if status != domain.StatusRunning {
		return fmt.Errorf("%w: progres hanya bisa dilaporkan saat kontrak berjalan", domain.ErrInvalidState)
	}
	if term != nil && *term == domain.TermDibayar {
		return fmt.Errorf("%w: termin ini sudah dibayar", domain.ErrInvalidState)
	}
	return nil
}

// TermStatusAfterProgress: progres yang merujuk termin = termin diajukan untuk dibayar (jatuh_tempo).
func TermStatusAfterProgress(s domain.PaymentTermStatus) domain.PaymentTermStatus {
	if s == domain.TermRencana || s == domain.TermTerlambat {
		return domain.TermJatuhTempo
	}
	return s
}

// StatusAfterProgress: progres 100% menutup kontrak yang sedang berjalan.
func StatusAfterProgress(status domain.ContractStatus, persen float64) domain.ContractStatus {
	if status == domain.StatusRunning && persen >= 100 {
		return domain.StatusDone
	}
	return status
}

// CanPayTerm: termin dibayar hanya saat kontrak berjalan/selesai dan termin belum dibayar.
func CanPayTerm(status domain.ContractStatus, term domain.PaymentTermStatus) error {
	if status != domain.StatusRunning && status != domain.StatusDone {
		return fmt.Errorf("%w: termin bisa dibayar setelah SPK terbit dan kontrak berjalan", domain.ErrInvalidState)
	}
	if term == domain.TermDibayar {
		return domain.ErrAlreadyPaid
	}
	return nil
}

// NormalizeSealHash menerima SHA-256 heksadesimal penuh (64 karakter), huruf kecil.
func NormalizeSealHash(h string) (string, error) {
	h = strings.ToLower(strings.TrimSpace(h))
	if len(h) != 64 {
		return "", domain.ErrInvalidInput
	}
	if _, err := hex.DecodeString(h); err != nil {
		return "", domain.ErrInvalidInput
	}
	return h, nil
}

// MinSealPrefix: awalan hash yang lebih pendek terlalu mudah bertabrakan/ditebak.
const MinSealPrefix = 12

// NormalizeSealQuery menerima SHA-256 penuh (64) atau awalan heksadesimal minimal MinSealPrefix karakter.
func NormalizeSealQuery(q string) (string, error) {
	q = strings.ToLower(strings.TrimSpace(q))
	if len(q) < MinSealPrefix || len(q) > 64 {
		return "", domain.ErrInvalidInput
	}
	for _, c := range q {
		if (c < '0' || c > '9') && (c < 'a' || c > 'f') {
			return "", domain.ErrInvalidInput
		}
	}
	return q, nil
}

// NewResetToken membuat token reset acak; hanya hash-nya yang disimpan.
func NewResetToken() (plain, hash string, err error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", "", err
	}
	plain = base64.RawURLEncoding.EncodeToString(b)
	return plain, HashResetToken(plain), nil
}

func HashResetToken(plain string) string {
	sum := sha256.Sum256([]byte(plain))
	return hex.EncodeToString(sum[:])
}

type ReportActionParams struct {
	ReportID         int64
	Scope            Scope
	Tindakan         string // klarifikasi | eskalasi | selesai
	Catatan          string
	Status           string // target status opsional untuk klarifikasi
	DiteruskanKeRole string // eskalasi: bpd | inspektorat (default inspektorat)
	ActorIP          string
}

// reportNext: transisi status laporan warga lewat tindakan "klarifikasi".
var reportNext = map[domain.ReportStatus][]domain.ReportStatus{
	domain.ReportStatusDiterima:        {domain.ReportStatusDiverifikasi, domain.ReportStatusDitolak},
	domain.ReportStatusDiverifikasi:    {domain.ReportStatusDitindaklanjuti, domain.ReportStatusDitolak},
	domain.ReportStatusDiteruskan:      {domain.ReportStatusDitindaklanjuti, domain.ReportStatusDitolak},
	domain.ReportStatusDitindaklanjuti: {},
}

// NextReportStatus menentukan status laporan setelah tindakan petugas.
// Laporan selesai/ditolak sudah tertutup. klarifikasi tanpa status: diterima → diverifikasi, lainnya tetap (catatan saja).
func NextReportStatus(current domain.ReportStatus, tindakan, requested string) (domain.ReportStatus, error) {
	if current == domain.ReportStatusSelesai || current == domain.ReportStatusDitolak {
		return "", fmt.Errorf("%w: laporan sudah ditutup", domain.ErrInvalidState)
	}
	switch tindakan {
	case "selesai":
		return domain.ReportStatusSelesai, nil
	case "eskalasi":
		if current == domain.ReportStatusDiteruskan {
			return "", fmt.Errorf("%w: laporan sudah diteruskan", domain.ErrInvalidState)
		}
		return domain.ReportStatusDiteruskan, nil
	case "klarifikasi":
		if requested == "" || domain.ReportStatus(requested) == current {
			if current == domain.ReportStatusDiterima {
				return domain.ReportStatusDiverifikasi, nil
			}
			return current, nil
		}
		for _, s := range reportNext[current] {
			if string(s) == requested {
				return s, nil
			}
		}
		return "", fmt.Errorf("%w: status %q tidak bisa dipilih dari %q", domain.ErrInvalidState, requested, current)
	}
	return "", fmt.Errorf("%w: tindakan harus klarifikasi, eskalasi, atau selesai", domain.ErrInvalidInput)
}

type CancelContractParams struct {
	ContractID int64
	Scope      Scope
	ActorIP    string
}

type SendContractParams struct {
	ContractID int64
	Scope      Scope
	ActorIP    string
	// MandatoryKodePasal: kode pasal wajib jenis kontrak ini (template atau rule engine); kosong = cek pasal wajib dilewati.
	MandatoryKodePasal []string
	// KonfirmasiTemuanKritis: desa mengakui temuan kritis dari LLM dan tetap mengirim; dicatat di audit_logs.
	KonfirmasiTemuanKritis bool
}

// SendGate memutuskan apakah kontrak boleh dikirim (keputusan PM 2026-11-12, opsi b).
// Pasal wajib yang tidak ada di versi terakhir selalu memblokir (deterministik). Temuan kritis dari LLM hanya
// memblokir tanpa konfirmasi eksplisit; temuan yang dikonfirmasi dikembalikan agar dicatat di audit_logs.
func SendGate(mandatory, present []string, llmKritis []domain.AuditFinding, konfirmasi bool) ([]domain.AuditFinding, error) {
	have := make(map[string]bool, len(present))
	for _, k := range present {
		have[k] = true
	}
	var blocking []domain.AuditFinding
	for _, k := range mandatory {
		if !have[k] {
			k := k
			blocking = append(blocking, domain.AuditFinding{KodePasal: &k, Tingkat: "kritis", Sumber: domain.SumberAturan,
				Pesan: "Pasal wajib " + k + " belum ada di draf."})
		}
	}
	if len(blocking) > 0 {
		return nil, &domain.CriticalFindingsError{Findings: append(blocking, llmKritis...)}
	}
	if len(llmKritis) > 0 && !konfirmasi {
		return nil, &domain.CriticalFindingsError{Findings: llmKritis, DapatDikonfirmasi: true}
	}
	return llmKritis, nil
}

// CanSend: hanya draf/diaudit yang bisa dikirim; ditinjau = sudah dikirim, status setelahnya terkunci.
func CanSend(status domain.ContractStatus) error {
	switch status {
	case domain.StatusDraft, domain.StatusAudited:
		return nil
	case domain.StatusInReview:
		return fmt.Errorf("%w: kontrak sudah dikirim ke pihak kedua", domain.ErrInvalidState)
	}
	return domain.ErrContractNotEditable
}

// NormalizeReview memvalidasi tinjauan penyedia dan mengembalikan status enum + komentar yang sudah dirapikan.
// setuju; minta_revisi (komentar >= 5 karakter); komentar (komentar wajib, biasanya pada satu pasal lewat clauseId).
func NormalizeReview(status, komentar string, clauseID *int64) (string, string, error) {
	komentar = strings.TrimSpace(komentar)
	switch strings.ToLower(strings.TrimSpace(status)) {
	case "setuju", "disetujui", "approve", "approved":
		status = "setuju"
	case "minta_revisi", "perlu_revisi", "revisi", "minta-revisi":
		status = "minta_revisi"
	case "komentar", "comment":
		status = "komentar"
	default:
		return "", "", fmt.Errorf("%w: status ulasan harus 'setuju', 'minta_revisi', atau 'komentar'", domain.ErrInvalidInput)
	}
	n := utf8.RuneCountInString(komentar)
	switch {
	case clauseID != nil && *clauseID <= 0:
		return "", "", fmt.Errorf("%w: clauseId tidak valid", domain.ErrInvalidInput)
	case n > 5000:
		return "", "", fmt.Errorf("%w: komentar maksimal 5000 karakter", domain.ErrInvalidInput)
	case status == "komentar" && n == 0:
		return "", "", fmt.Errorf("%w: komentar wajib diisi", domain.ErrInvalidInput)
	case status == "minta_revisi" && n < 5:
		return "", "", fmt.Errorf("%w: alasan revisi minimal 5 karakter", domain.ErrInvalidInput)
	}
	return status, komentar, nil
}

const komentarTagPrefix = "[pasal:"

// TagKomentar: versi lama tanpa baris contract_clauses tidak punya clause_id, jadi kode pasal komentar disimpan
// di depan teks komentar dan dipulihkan oleh SplitKomentarTag saat dibaca (tanpa kolom baru).
func TagKomentar(kode, komentar string) string { return komentarTagPrefix + kode + "] " + komentar }

// SplitKomentarTag kebalikan TagKomentar; komentar tanpa tag dikembalikan apa adanya dengan kode "".
func SplitKomentarTag(s string) (kode, komentar string) {
	end := strings.Index(s, "] ")
	if !strings.HasPrefix(s, komentarTagPrefix) || end < 0 {
		return "", s
	}
	return s[len(komentarTagPrefix):end], s[end+2:]
}

// ReviewNotice: pesan notifikasi untuk desa saat penyedia meninjau kontrak. urutanPasal 0 = tanpa pasal.
func ReviewNotice(status string, urutanPasal int, judul string) string {
	switch status {
	case "setuju":
		return fmt.Sprintf("Penyedia menyetujui kontrak \"%s\".", judul)
	case "minta_revisi":
		if urutanPasal > 0 {
			return fmt.Sprintf("Penyedia meminta revisi Pasal %d kontrak \"%s\".", urutanPasal, judul)
		}
		return fmt.Sprintf("Penyedia meminta revisi kontrak \"%s\".", judul)
	}
	if urutanPasal > 0 {
		return fmt.Sprintf("Penyedia memberi komentar pada Pasal %d kontrak \"%s\".", urutanPasal, judul)
	}
	return fmt.Sprintf("Penyedia memberi komentar pada kontrak \"%s\".", judul)
}

// CanCancel: kontrak hanya bisa dibatalkan sebelum masuk penandatanganan (draf, diaudit, ditinjau).
// already=true bila kontrak sudah dibatalkan: pembatalan ulang idempoten (204, tanpa riwayat/notifikasi baru).
func CanCancel(status domain.ContractStatus) (already bool, err error) {
	switch status {
	case domain.StatusCancelled:
		return true, nil
	case domain.StatusDraft, domain.StatusAudited, domain.StatusInReview:
		return false, nil
	}
	return false, domain.ErrContractNotEditable
}

// InvalidateMetrics menghapus semua cache metrik dashboard. Kuncinya per user (jejak:metrics:{userID}) dan
// user desa itu tidak bisa dienumerasi dari village_id, jadi seluruh prefix dibuang; TTL-nya hanya 60 detik.
func InvalidateMetrics(ctx context.Context, c Cache) {
	if err := cacheOrNop(c).DelPrefix(ctx, "jejak:metrics:"); err != nil {
		slog.Warn("cache del prefix gagal", "err", err)
	}
}

// NormalizeReplyIsi: isi balasan dirapikan, 1..2000 karakter.
func NormalizeReplyIsi(isi string) (string, error) {
	isi = strings.TrimSpace(isi)
	if n := utf8.RuneCountInString(isi); n == 0 || n > 2000 {
		return "", fmt.Errorf("%w: isi balasan wajib diisi, maksimal 2000 karakter", domain.ErrInvalidInput)
	}
	return isi, nil
}

var reMeterai = regexp.MustCompile(`^[A-Z0-9][A-Z0-9-]{4,38}[A-Z0-9]$`)

// NormalizeMeteraiSerial: nomor seri e-meterai dirapikan ke huruf besar; 6-40 karakter A-Z, 0-9, dan "-" (tidak di ujung).
// "" berarti tidak ada e-meterai.
func NormalizeMeteraiSerial(s string) (string, error) {
	s = strings.ToUpper(strings.TrimSpace(s))
	if s != "" && !reMeterai.MatchString(s) {
		return "", fmt.Errorf("%w: nomor seri e-meterai harus 6-40 karakter huruf, angka, atau tanda hubung", domain.ErrInvalidInput)
	}
	return s, nil
}
