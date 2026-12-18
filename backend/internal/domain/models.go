package domain

import (
	"errors"
	"fmt"
	"time"
)

const MaxUploadBytes = 5 * 1024 * 1024

var (
	ErrNotFound            = errors.New("domain: resource not found")
	ErrUnauthorized        = errors.New("domain: unauthorized")
	ErrForbidden           = errors.New("domain: access forbidden")
	ErrConflict            = errors.New("domain: resource conflict")
	ErrContractNotEditable = errors.New("domain: contract is not editable in current status")
	ErrInvalidInput        = errors.New("domain: invalid input")
)

type UserRole string

const (
	RoleKades         UserRole = "kades"
	RolePerangkatDesa UserRole = "perangkat_desa"
	RoleBPD           UserRole = "bpd"
	RoleInspektorat   UserRole = "inspektorat"
	RolePenyedia      UserRole = "penyedia"
	RoleAdminDaerah   UserRole = "admin_daerah"
	RoleWarga         UserRole = "warga"
)

func (r UserRole) Valid() bool {
	switch r {
	case RoleKades, RolePerangkatDesa, RoleBPD, RoleInspektorat, RolePenyedia, RoleAdminDaerah, RoleWarga:
		return true
	default:
		return false
	}
}

func (r UserRole) CanSelfRegister() bool {
	switch r {
	case RoleKades, RolePenyedia, RoleWarga:
		return true
	default:
		return false
	}
}

type User struct {
	ID                int64     `json:"id"`
	Email             string    `json:"email"`
	PasswordHash      string    `json:"-"`
	Role              UserRole  `json:"role"`
	Name              string    `json:"name"`
	NIP               string    `json:"nip,omitempty"`
	Status            string    `json:"status"`
	VillageID         *int64    `json:"villageId,omitempty"`
	VillageName       string    `json:"villageName,omitempty"`
	RegionID          *int64    `json:"regionId,omitempty"`   // wilayah desa (role berbasis desa)
	RegionName        string    `json:"regionName,omitempty"` // nama wilayah desa
	Regions           []Region  `json:"regions,omitempty"`    // wilayah kerja inspektorat/admin daerah; kosong untuk role lain
	NoHP              string    `json:"noHp,omitempty"`
	CounterpartyID    *int64    `json:"counterpartyId,omitempty"`
	CounterpartyName  string    `json:"counterpartyName,omitempty"`
	CounterpartyJenis string    `json:"counterpartyJenis,omitempty"`
	NPWP              string    `json:"npwp,omitempty"`
	Alamat            string    `json:"alamat,omitempty"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

// Region: wilayah kabupaten/kota (regions).
type Region struct {
	ID   int64  `json:"id"`
	Nama string `json:"nama"`
}

type ContractJenis string

const (
	JenisPengadaan       ContractJenis = "pengadaan"
	JenisHibah           ContractJenis = "hibah"
	JenisKerjaSamaBUMDes ContractJenis = "kerja_sama_bumdes"
	JenisSewaAset        ContractJenis = "sewa_aset"
	JenisUMKM            ContractJenis = "umkm"
)

func (j ContractJenis) Valid() bool {
	switch j {
	case JenisPengadaan, JenisHibah, JenisKerjaSamaBUMDes, JenisSewaAset, JenisUMKM:
		return true
	default:
		return false
	}
}

type Counterparty struct {
	ID     int64  `json:"id"`
	UserID *int64 `json:"userId,omitempty"`
	Nama   string `json:"nama"`
	Jenis  string `json:"jenis"`
	NPWP   string `json:"npwp,omitempty"`
	Alamat string `json:"alamat,omitempty"`
	// Email akun pemilik (users.email); hanya terisi di daftar pihak kedua untuk desa.
	Email string `json:"email,omitempty"`
	// NamaKontak: nama pemilik akun (users.nama), supaya dua usaha bernama sama bisa dibedakan dan surat memuat nama orangnya.
	NamaKontak string `json:"namaKontak,omitempty"`
}

type WizardQuestionOption struct {
	Value string `json:"value"`
	Label string `json:"label"`
}

type WizardQuestion struct {
	Key         string                 `json:"key"`
	Label       string                 `json:"label"`
	Description string                 `json:"description,omitempty"`
	Type        string                 `json:"type"` // "text", "textarea", "number", "date", "select"
	Required    bool                   `json:"required"`
	Options     []WizardQuestionOption `json:"options,omitempty"`
	Placeholder string                 `json:"placeholder,omitempty"`
}

type ContractDraftPreview struct {
	Judul              string         `json:"judul"`
	Jenis              string         `json:"jenis"`
	Nilai              float64        `json:"nilai"`
	TeksDraf           string         `json:"teksDraf"`
	SHA256Hash         string         `json:"sha256Hash"`
	IntegrityScore     float64        `json:"integrityScore"`
	MandatoryFulfilled int            `json:"mandatoryFulfilled"`
	TotalMandatory     int            `json:"totalMandatory"`
	Summary            string         `json:"summary"`
	AuditModel         string         `json:"auditModel"`
	Findings           []AuditFinding `json:"findings"`
	Clauses            []Clause       `json:"clauses"`
	DraftModel         string         `json:"model"` // model DraftContract
	// AuditTersedia=false: draf jadi tetapi audit AI gagal; skor/temuan kosong, jalankan audit ulang nanti.
	AuditTersedia bool   `json:"auditTersedia"`
	AuditPesan    string `json:"auditPesan,omitempty"`
}

// AuditFinding adalah satu temuan audit klausul (tabel ai_audit_findings).
type AuditFinding struct {
	KodePasal *string `json:"kodePasal"`
	Tingkat   string  `json:"tingkat"` // kritis | saran
	Pesan     string  `json:"pesan"`
	// Sumber: SumberAturan (dihitung JEJAK dari data, deterministik) atau SumberLLM (penilaian model AI, bisa bergeser antar audit).
	Sumber string `json:"sumber,omitempty"`
	// Usulan: isi pasal pengganti dari AI, untuk tombol "Terapkan" di FE.
	// shortcut: hanya ada di respons audit yang baru dijalankan, tidak disimpan di ai_audit_findings; tambah kolom bila usulan perlu tampil lagi setelah muat ulang.
	Usulan string `json:"usulan,omitempty"`
}

const (
	SumberAturan = "aturan"
	SumberLLM    = "llm"
)

// AuditResult adalah hasil audit dari AI Engine atau rule auditor; Model mencatat siapa yang mengaudit.
type AuditResult struct {
	Score     float64        `json:"score"`
	Fulfilled int            `json:"fulfilled"`
	Total     int            `json:"total"`
	Summary   string         `json:"summary"`
	Model     string         `json:"model"`
	Findings  []AuditFinding `json:"findings"`
}

// Clause adalah satu pasal kontrak (contract_clauses / clause_library). Bentuk JSON disepakati FE ↔ BE.
type Clause struct {
	// ID baris contract_clauses (dipakai clauseId tinjauan); 0 untuk pasal yang belum disimpan atau hasil parsing naskah lama.
	ID               int64  `json:"id,omitempty"`
	KodePasal        string `json:"kodePasal"`
	Judul            string `json:"judul"`
	Isi              string `json:"isi"`
	Urutan           int    `json:"urutan"`
	LegalReferenceID int64  `json:"legalReferenceId"` // 0 = tanpa dasar hukum
}

// LibraryClause adalah pasal template dari clause_library.
type LibraryClause struct {
	Clause
	Wajib bool `json:"wajib"`
}

type LegalReference struct {
	ID         int64  `json:"id"`
	Peraturan  string `json:"peraturan"`
	NomorPasal string `json:"nomorPasal"`
	Isi        string `json:"isi"`
}

// ContractTemplate adalah template terbaru per jenis kontrak untuk satu wilayah (atau nasional).
type ContractTemplate struct {
	ID      int64           `json:"id"`
	Jenis   ContractJenis   `json:"jenis"`
	Versi   int             `json:"versi"`
	Clauses []LibraryClause `json:"clauses"`
}

// DraftingOptions adalah template, clause_library, dan legal_references yang berlaku di satu wilayah.
type DraftingOptions struct {
	RegionID        int64              `json:"regionId"`
	Templates       []ContractTemplate `json:"templates"`
	LegalReferences []LegalReference   `json:"legalReferences"`
}

// Template mengembalikan template untuk jenis tertentu (zero value bila tidak ada).
func (o DraftingOptions) Template(j ContractJenis) ContractTemplate {
	for _, t := range o.Templates {
		if t.Jenis == j {
			return t
		}
	}
	return ContractTemplate{Jenis: j}
}

// ContractDraftState adalah keadaan kontrak + versi terakhir yang dibutuhkan untuk audit/publikasi.
type ContractDraftState struct {
	ContractID int64
	VillageID  int64
	Jenis      ContractJenis
	Status     ContractStatus
	VersionID  int64
	NomorVersi int
	Sumber     string
	Isi        string
	Clauses    []Clause
}

// ContractAudit adalah baris ai_audits terakhir beserta temuannya.
type ContractAudit struct {
	ID             int64
	VersionID      int64
	NomorVersi     int
	Sumber         string
	Model          string
	Skor           float64
	DijalankanPada time.Time
	Findings       []AuditFinding
}

type Publication struct {
	ID            int64     `json:"id"`
	ContractID    int64     `json:"contractId"`
	VersionID     int64     `json:"versionId"`
	IsiTersaring  string    `json:"isiTersaring"`
	RedactedKinds []string  `json:"redactedKinds"`
	Waktu         time.Time `json:"waktu"`
}

type ContractDetail struct {
	ID               int64          `json:"id"`
	VillageID        *int64         `json:"villageId,omitempty"`
	VillageName      string         `json:"villageName,omitempty"`
	CounterpartyID   *int64         `json:"counterpartyId,omitempty"`
	CounterpartyNama string         `json:"counterpartyNama,omitempty"`
	Jenis            ContractJenis  `json:"jenis"`
	Judul            string         `json:"judul"`
	Nilai            float64        `json:"nilai"`
	Tenggat          time.Time      `json:"tenggat"`
	SkemaPembayaran  string         `json:"skemaPembayaran,omitempty"`
	MetodePemilihan  string         `json:"metodePemilihan,omitempty"`
	Status           string         `json:"status"`
	NomorVersi       int            `json:"nomorVersi"`
	TeksKontrak      string         `json:"teksKontrak,omitempty"`
	JawabanForm      map[string]any `json:"jawabanForm,omitempty"`
	Sumber           string         `json:"sumber,omitempty"`
	Clauses          []Clause       `json:"clauses,omitempty"`
	IntegrityScore   float64        `json:"integrityScore"`
	SHA256Hash       string         `json:"sha256Hash"`
	AuditError       string         `json:"auditError,omitempty"` // audit AI gagal saat dibuat; kontrak tetap tersimpan sebagai draf
	CreatedBy        int64          `json:"createdBy"`
	CreatedAt        time.Time      `json:"createdAt"`
}

type ContractStatus string

const (
	StatusDraft     ContractStatus = "draf"
	StatusAudited   ContractStatus = "diaudit"
	StatusInReview  ContractStatus = "ditinjau"
	StatusSigned    ContractStatus = "ditandatangani"
	StatusPublished ContractStatus = "dipublikasikan"
	StatusRunning   ContractStatus = "berjalan"
	StatusDone      ContractStatus = "selesai"
	StatusCancelled ContractStatus = "dibatalkan"

	// Backward-compatibility aliases
	StatusUnderReview   ContractStatus = "ditinjau"
	StatusAuditComplete ContractStatus = "diaudit"
	StatusSealed        ContractStatus = "ditandatangani"
)

// Locked true bila isi kontrak tidak boleh diubah lagi (status ≥ ditandatangani, atau dibatalkan).
func (s ContractStatus) Locked() bool {
	switch s {
	case StatusSigned, StatusPublished, StatusRunning, StatusDone, StatusCancelled:
		return true
	}
	return false
}

type ContractVersion struct {
	ID          int64          `json:"id"`
	ContractID  int64          `json:"contractId"`
	NomorVersi  int            `json:"nomorVersi"`
	JawabanForm map[string]any `json:"jawabanForm,omitempty"`
	Isi         string         `json:"isi"`
	Sumber      string         `json:"sumber"` // "ai" | "manual"
	Clauses     []Clause       `json:"clauses,omitempty"`
	DibuatOleh  int64          `json:"createdBy"`
	CreatedAt   time.Time      `json:"createdAt"`
}

type ContractReview struct {
	ID        int64     `json:"id"`
	VersionID int64     `json:"versionId"`
	PartyID   int64     `json:"partyId"`
	ClauseID  *int64    `json:"clauseId,omitempty"`
	KodePasal string    `json:"kodePasal,omitempty"`   // kode pasal dari clauseId
	Urutan    int       `json:"urutanPasal,omitempty"` // nomor pasal dari clauseId (Pasal N)
	Komentar  string    `json:"komentar"`
	Status    string    `json:"status"`  // "setuju" | "minta_revisi" | "komentar"
	Penulis   string    `json:"penulis"` // nama usaha pihak kedua (fallback "Penyedia"), bukan nama pribadi
	Waktu     time.Time `json:"waktu"`
	// Resolved: desa menandai komentar selesai. Replies: balasan dua arah desa/penyedia, dari yang terlama.
	Resolved bool          `json:"resolved"`
	Replies  []ReviewReply `json:"replies"`
}

// ReviewReply balasan pada satu tinjauan; AuthorName = nama petugas desa atau nama usaha penyedia (bukan warga).
type ReviewReply struct {
	ID         int64     `json:"id"`
	ReviewID   int64     `json:"reviewId"`
	AuthorRole string    `json:"authorRole"` // "desa" | "penyedia"
	AuthorName string    `json:"authorName"`
	Isi        string    `json:"isi"`
	Waktu      time.Time `json:"waktu"`
}

// VillageKop kop surat desa yang tersimpan di server (villages.kop); Kop nil = belum pernah disimpan.
type VillageKop struct {
	VillageID int64      `json:"villageId"`
	Kop       *PublicKop `json:"kop"`
}

type Signature struct {
	ID           int64     `json:"id"`
	VersionID    int64     `json:"versionId"`
	PartyID      int64     `json:"partyId"`
	PeranPihak   string    `json:"peranPihak,omitempty"` // "pertama" (desa) | "kedua" (penyedia)
	SignerUserID int64     `json:"signerUserId"`
	Metode       string    `json:"metode"` // "simulasi" | "psre"
	Referensi    string    `json:"referensi"`
	Waktu        time.Time `json:"waktu"`
	// FileID/GambarURL: gambar tanda tangan (ttd/) bila diunggah; dilayani GET /files/{id} bagi yang boleh melihat kontraknya.
	FileID    *int64   `json:"fileId,omitempty"`
	GambarURL string   `json:"gambarUrl,omitempty"`
	Meterai   *Meterai `json:"meterai,omitempty"` // hanya pada tanda tangan pihak pertama
}

// Meterai e-meterai yang dibubuhkan desa saat menandatangani satu versi (emeterai_records).
type Meterai struct {
	Serial string    `json:"serial"`
	Mode   string    `json:"mode"` // "simulasi" | "resmi"
	Waktu  time.Time `json:"waktu"`
}

// SignatureImageURL: alamat gambar tanda tangan untuk FE.
func SignatureImageURL(fileID int64) string { return fmt.Sprintf("/api/v1/files/%d", fileID) }

type DocumentSeal struct {
	ID                int64     `json:"id"`
	VersionID         int64     `json:"versionId"`
	FileID            int64     `json:"fileId"`
	SHA256            string    `json:"sha256"`
	WaktuSegel        time.Time `json:"waktuSegel"`
	SegelSebelumnyaID *int64    `json:"segelSebelumnyaId,omitempty"`
	Chain             string    `json:"chain,omitempty"`
	TxHash            string    `json:"txHash,omitempty"`
}

// StatusChange satu baris contract_status_history: perpindahan status kontrak beserta pelakunya.
type StatusChange struct {
	ID          int64     `json:"id"`
	StatusDari  *string   `json:"statusDari"`
	StatusKe    string    `json:"statusKe"`
	AktorUserID *int64    `json:"aktorUserId"`
	AktorNama   string    `json:"aktorNama"`
	Waktu       time.Time `json:"waktu"`
}

type ContractLifecycleDetail struct {
	Contract   ContractDetail    `json:"contract"`
	Version    ContractVersion   `json:"currentVersion"`
	Versions   []ContractVersion `json:"versions"`
	Reviews    []ContractReview  `json:"reviews"`
	Signatures []Signature       `json:"signatures"`
	Seal       *DocumentSeal     `json:"seal,omitempty"`
	// StatusHistory: dari yang terlama; sumber Riwayat kontrak di dashboard.
	StatusHistory []StatusChange `json:"statusHistory"`
}

type Contract struct {
	ID                 string         `json:"id"`
	ContractNumber     string         `json:"contractNumber"`
	VillageID          string         `json:"villageId"`
	VillageName        string         `json:"villageName"`
	Title              string         `json:"title"`
	Category           string         `json:"category"`
	VendorName         string         `json:"vendorName"`
	Amount             int64          `json:"amount"`
	Status             ContractStatus `json:"status"`
	SHA256Hash         string         `json:"sha256Hash"`
	IntegrityScore     float64        `json:"integrityScore"`
	Rating             float64        `json:"rating"`
	Volume             string         `json:"volume"`
	FiscalYear         int            `json:"fiscalYear"`
	ClausesCount       int            `json:"clausesCount"`
	MandatoryFulfilled int            `json:"mandatoryFulfilled"`
	CreatedBy          string         `json:"createdBy"`
	CreatedAt          time.Time      `json:"createdAt"`
	UpdatedAt          time.Time      `json:"updatedAt"`
	// Progress: persen selesai dari laporan progres terakhir (0 bila belum ada), supaya daftar kontrak ikut server.
	Progress int `json:"progress"`
}

type EvidenceFile struct {
	ID            string    `json:"id"`
	ContractID    string    `json:"contractId"`
	FileKey       string    `json:"fileKey"`
	FileName      string    `json:"fileName"`
	MimeType      string    `json:"mimeType"`
	FileSizeBytes int64     `json:"fileSizeBytes"`
	UploadedBy    string    `json:"uploadedBy"`
	CreatedAt     time.Time `json:"createdAt"`
}

type DashboardMetrics struct {
	ActiveContractsCount   int   `json:"activeContractsCount"`
	TotalRealizationBudget int64 `json:"totalRealizationBudget"`
	PendingReviewCount     int   `json:"pendingReviewCount"`
	SealedContractsCount   int   `json:"sealedContractsCount"`
	// IntegrityIndex: rata-rata skor audit AI terbaru per kontrak; 0 bila belum ada audit. (Angka "perubahan" palsu dihapus: belum ada data historis.)
	IntegrityIndex int `json:"integrityIndex"`
}

// Model untuk Pengaduan Warga (Citizen Reports) & Kontrak Publik

type ReportStatus string

const (
	ReportStatusDiterima        ReportStatus = "diterima"
	ReportStatusDiverifikasi    ReportStatus = "diverifikasi"
	ReportStatusDitindaklanjuti ReportStatus = "ditindaklanjuti"
	ReportStatusDiteruskan      ReportStatus = "diteruskan"
	ReportStatusSelesai         ReportStatus = "selesai"
	ReportStatusDitolak         ReportStatus = "ditolak"
)

type ReportAttachment struct {
	FileID           int64     `json:"fileId"`
	KunciPenyimpanan string    `json:"kunciPenyimpanan"`
	Mime             string    `json:"mime"`
	Ukuran           int64     `json:"ukuran"`
	DiunggahPada     time.Time `json:"diunggahPada"`
}

type ReportAction struct {
	ID               int64     `json:"id"`
	ReportID         int64     `json:"reportId"`
	AktorUserID      int64     `json:"aktorUserId"`
	AktorNama        string    `json:"aktorNama,omitempty"`
	AktorPeran       string    `json:"aktorPeran"` // "perangkat_desa" | "bpd" | "inspektorat" | "sistem"
	Tindakan         string    `json:"tindakan"`
	Catatan          string    `json:"catatan,omitempty"`
	DiteruskanKeRole string    `json:"diteruskanKeRole,omitempty"`
	Waktu            time.Time `json:"waktu"`
}

type CitizenReport struct {
	ID            int64  `json:"id"`
	ContractID    int64  `json:"contractId"`
	ContractTitle string `json:"contractTitle,omitempty"`
	// PelaporUserID hanya terisi untuk pelapor sendiri (lihat RedactFor); pihak lain menerima 0 dan field dihilangkan.
	PelaporUserID int64              `json:"pelaporUserId,omitempty"`
	PelaporNama   string             `json:"pelaporNama,omitempty"`
	KodePelacakan string             `json:"kodePelacakan"`
	Kategori      string             `json:"kategori"`
	Deskripsi     string             `json:"deskripsi"`
	LokasiLat     *float64           `json:"lokasiLat,omitempty"`
	LokasiLng     *float64           `json:"lokasiLng,omitempty"`
	Status        ReportStatus       `json:"status"`
	DibuatPada    time.Time          `json:"dibuatPada"`
	Attachments   []ReportAttachment `json:"attachments,omitempty"`
	Actions       []ReportAction     `json:"actions,omitempty"`
}

// AnonimPelapor: label pengganti identitas pelapor bagi siapa pun selain pelapor sendiri.
const AnonimPelapor = "Warga terverifikasi"

// Label aksi otomatis (tanda terima laporan) yang di DB tercatat atas nama pelapor.
const (
	PeranSistem = "sistem"
	NamaSistem  = "Sistem JEJAK"
)

// AksiPeran memetakan role user_roles ke aktorPeran untuk FE: kades -> perangkat_desa; role lain di luar petugas -> sistem.
func AksiPeran(role string) string {
	switch role {
	case string(RoleKades), string(RolePerangkatDesa):
		return string(RolePerangkatDesa)
	case string(RoleBPD), string(RoleInspektorat):
		return role
	}
	return PeranSistem
}

// RedactReporterActions: aksi yang tercatat atas nama pelapor adalah tanda terima otomatis saat laporan dibuat
// (warga tidak bisa menambah aksi), jadi bagi semua pembaca tampil sebagai aksi sistem tanpa id/nama pelapor.
// shortcut: akun multi-peran yang melapor lalu menindaklanjuti laporannya sendiri juga tampil sebagai sistem; simpan peran aksi di DB bila itu perlu dibedakan.
func RedactReporterActions(acts []ReportAction, pelaporID int64) {
	for i := range acts {
		if acts[i].AktorUserID == pelaporID {
			acts[i].AktorUserID = 0
			acts[i].AktorNama = NamaSistem
			acts[i].AktorPeran = PeranSistem
		}
	}
}

// RedactFor: identitas pelapor (nama, id) hanya untuk pelapor sendiri; semua role lain, termasuk BPD dan inspektorat, melihat label anonim.
func (r *CitizenReport) RedactFor(viewerID int64) {
	RedactReporterActions(r.Actions, r.PelaporUserID)
	if r.PelaporUserID != viewerID {
		r.PelaporUserID = 0
		r.PelaporNama = AnonimPelapor
	}
}

type PublicContractSummary struct {
	ID               int64     `json:"id"`
	Nomor            string    `json:"nomor"`
	Judul            string    `json:"judul"`
	Jenis            string    `json:"jenis"`
	Nilai            float64   `json:"nilai"`
	Tenggat          time.Time `json:"tenggat"`
	Status           string    `json:"status"`
	VillageID        int64     `json:"villageId"`
	VillageName      string    `json:"villageName"`
	CounterpartyNama string    `json:"counterpartyNama"`
}

type PublicContractDetail struct {
	PublicContractSummary
	IsiTeks        string          `json:"isiTeks"`
	KlausulList    []string        `json:"klausulList"`
	IntegrityScore float64         `json:"integrityScore"`
	SHA256Hash     string          `json:"sha256Hash"`
	Progres        *PublicProgress `json:"progres,omitempty"`
	// TandaTangan versi terakhir, tanpa identitas penanda tangan; cukup untuk blok TTD dan e-meterai di dokumen publik.
	TandaTangan []PublicSignature `json:"tandaTangan"`
	// Kop dan Perataan dari jawaban_form versi yang dipublikasikan, hanya field yang aman untuk publik.
	Kop      *PublicKop `json:"kop,omitempty"`
	Perataan string     `json:"perataan,omitempty"`
}

// PublicKop kop surat desa untuk dokumen publik; Logo/LogoProvinsi berupa URL https atau "/api/v1/files/<id>" (file logo/), selain itu "".
type PublicKop struct {
	Kabupaten    string `json:"kabupaten"`
	Kecamatan    string `json:"kecamatan"`
	Desa         string `json:"desa"`
	Alamat       string `json:"alamat"`
	Kontak       string `json:"kontak"`
	Logo         string `json:"logo"`
	LogoProvinsi string `json:"logoProvinsi"`
}

type PublicSignature struct {
	ID         int64     `json:"id"`
	PeranPihak string    `json:"peranPihak"` // "pertama" (desa) | "kedua" (penyedia)
	Waktu      time.Time `json:"waktu"`
}

// PublicProgress ringkasan progres untuk portal publik: tanpa catatan dan tanpa nama pelapor.
type PublicProgress struct {
	PersenTerakhir     float64              `json:"persenTerakhir"`
	TerakhirDilaporkan *time.Time           `json:"terakhirDilaporkan"`
	SPKMulai           *time.Time           `json:"spkMulai"`
	SPKSelesai         *time.Time           `json:"spkSelesai"`
	PersenDibayar      float64              `json:"persenDibayar"`
	Termin             []PublicTermProgress `json:"termin"`
}

type PublicTermProgress struct {
	Urutan     int               `json:"urutan"`
	Persen     float64           `json:"persen"`
	Status     PaymentTermStatus `json:"status"`
	JatuhTempo time.Time         `json:"jatuhTempo"`
}
