package usecase

import (
	"errors"
	"strings"
	"testing"

	"jejak-backend/internal/domain"
)

func TestNormalizeReview(t *testing.T) {
	id, zero := int64(3), int64(0)
	ok := []struct {
		status, komentar string
		clause           *int64
		want             string
	}{
		{"setuju", "", nil, "setuju"},
		{"Approved", "", nil, "setuju"},
		{"minta_revisi", "Perjelas denda", nil, "minta_revisi"},
		{"revisi", "Perjelas denda", &id, "minta_revisi"},
		{"komentar", " Kurang jelas ", &id, "komentar"},
	}
	for _, c := range ok {
		got, k, err := NormalizeReview(c.status, c.komentar, c.clause)
		if err != nil || got != c.want {
			t.Errorf("%q: got %q %v", c.status, got, err)
		}
		if c.status == "komentar" && k != "Kurang jelas" {
			t.Errorf("komentar tidak dirapikan: %q", k)
		}
	}
	bad := []struct {
		status, komentar string
		clause           *int64
	}{
		{"", "", nil}, {"tolak", "alasan", nil}, {"komentar", "  ", &id}, {"minta_revisi", "abcd", nil}, {"komentar", "isi", &zero},
	}
	for _, c := range bad {
		if _, _, err := NormalizeReview(c.status, c.komentar, c.clause); !errors.Is(err, domain.ErrInvalidInput) {
			t.Errorf("%q/%q: expected ErrInvalidInput, got %v", c.status, c.komentar, err)
		}
	}
}

func TestReviewNotice(t *testing.T) {
	for _, c := range []struct {
		status string
		pasal  int
		want   string
	}{
		{"setuju", 0, `Penyedia menyetujui kontrak "Jalan".`},
		{"minta_revisi", 0, `Penyedia meminta revisi kontrak "Jalan".`},
		{"komentar", 3, `Penyedia memberi komentar pada Pasal 3 kontrak "Jalan".`},
		{"komentar", 0, `Penyedia memberi komentar pada kontrak "Jalan".`},
	} {
		if got := ReviewNotice(c.status, c.pasal, "Jalan"); got != c.want {
			t.Errorf("%s/%d: %q", c.status, c.pasal, got)
		}
	}
}

func TestKomentarTag(t *testing.T) {
	kode, k := SplitKomentarTag(TagKomentar("P-02", "Denda terlalu tinggi."))
	if kode != "P-02" || k != "Denda terlalu tinggi." {
		t.Errorf("roundtrip: %q %q", kode, k)
	}
	if kode, k := SplitKomentarTag("[catatan] biasa"); kode != "" || k != "[catatan] biasa" {
		t.Errorf("tanpa tag: %q %q", kode, k)
	}
	if kode, k := SplitKomentarTag(TagKomentar("P-01", "")); kode != "P-01" || k != "" {
		t.Errorf("komentar kosong: %q %q", kode, k)
	}
}

func TestNormalizeReplyIsi(t *testing.T) {
	if got, err := NormalizeReplyIsi("  ok  "); err != nil || got != "ok" {
		t.Errorf("got %q %v", got, err)
	}
	for _, s := range []string{"", "   ", string(make([]rune, 2001))} {
		if _, err := NormalizeReplyIsi(s); !errors.Is(err, domain.ErrInvalidInput) {
			t.Errorf("len %d: expected ErrInvalidInput, got %v", len(s), err)
		}
	}
}

func TestNormalizeMeteraiSerial(t *testing.T) {
	if s, err := NormalizeMeteraiSerial(" sim-10000-1234 "); err != nil || s != "SIM-10000-1234" {
		t.Errorf("got %q %v", s, err)
	}
	if s, err := NormalizeMeteraiSerial(""); err != nil || s != "" {
		t.Errorf("kosong: %q %v", s, err)
	}
	for _, bad := range []string{"AB1", "-ABCDEF", "ABCDEF-", "ABC DEF", "<script>", strings.Repeat("A", 41)} {
		if _, err := NormalizeMeteraiSerial(bad); !errors.Is(err, domain.ErrInvalidInput) {
			t.Errorf("%q: expected ErrInvalidInput, got %v", bad, err)
		}
	}
}
