package usecase

import (
	"fmt"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"jejak-backend/internal/domain"
)

var filesPath = regexp.MustCompile(`/api/v1/files/(\d+)$`)

// PublicKop menyalin kop dari jawaban_form.kop hanya lewat allowlist; isLogoFile memeriksa file id berkunci logo/ (publik).
// Mengembalikan nil bila kop bukan objek.
func PublicKop(raw any, isLogoFile func(id int64) bool) *domain.PublicKop {
	m, ok := raw.(map[string]any)
	if !ok {
		return nil
	}
	str := func(k string) string {
		s, _ := m[k].(string)
		return strings.TrimSpace(s)
	}
	logo := func(urlKey, idKey string) string {
		if v := safeLogoURL(str(urlKey), isLogoFile); v != "" {
			return v
		}
		// Angka JSON terbaca float64; FE menulis id sebagai string.
		var id int64
		switch v := m[idKey].(type) {
		case string:
			id, _ = strconv.ParseInt(strings.TrimSpace(v), 10, 64)
		case float64:
			if v == float64(int64(v)) {
				id = int64(v)
			}
		}
		if id > 0 && isLogoFile(id) {
			return fmt.Sprintf("/api/v1/files/%d", id)
		}
		return ""
	}
	return &domain.PublicKop{
		Kabupaten: str("kabupaten"), Kecamatan: str("kecamatan"), Desa: str("desa"),
		Alamat: str("alamat"), Kontak: str("kontak"),
		Logo: logo("logo", "logoFileId"), LogoProvinsi: logo("logoProvinsi", "logoProvinsiFileId"),
	}
}

// safeLogoURL: alamat yang menunjuk /api/v1/files/<id> hanya lolos bila file itu logo/; selain itu hanya https://host.
// data:, javascript:, http: dan sejenisnya menjadi "".
func safeLogoURL(v string, isLogoFile func(id int64) bool) string {
	if v == "" || len(v) > 2048 {
		return ""
	}
	u, err := url.Parse(v)
	if err != nil {
		return ""
	}
	relative := u.Scheme == "" && u.Host == "" && strings.HasPrefix(v, "/") && !strings.HasPrefix(v, "//")
	if !relative && (u.Scheme != "https" || u.Host == "") {
		return ""
	}
	if m := filesPath.FindStringSubmatch(u.Path); m != nil {
		id, _ := strconv.ParseInt(m[1], 10, 64)
		if id > 0 && isLogoFile(id) && (!relative || u.Path == m[0]) {
			return v
		}
		return ""
	}
	if relative {
		return ""
	}
	return v
}

// PublicPerataan meneruskan hanya nilai perataan yang dikenal FE.
func PublicPerataan(v string) string {
	switch v {
	case "justify", "left", "center", "right":
		return v
	}
	return ""
}

// kopMax: panjang maksimal tiap field teks kop surat desa.
var kopMax = map[string]int{"kabupaten": 100, "kecamatan": 100, "desa": 100, "alamat": 300, "kontak": 200}

// ValidateKop memvalidasi body PUT /villages/{id}/kop lalu menyaringnya lewat PublicKop (allowlist + aturan logo yang sama).
// Logo yang diisi tetapi tidak lolos aturan (bukan https atau bukan file logo/) ditolak, bukan dibuang diam-diam.
func ValidateKop(raw map[string]any, isLogoFile func(id int64) bool) (*domain.PublicKop, error) {
	if raw == nil {
		return nil, fmt.Errorf("%w: body kop wajib berupa objek", domain.ErrInvalidInput)
	}
	for k, max := range kopMax {
		v, ok := raw[k]
		if !ok || v == nil {
			continue
		}
		s, isStr := v.(string)
		if !isStr {
			return nil, fmt.Errorf("%w: %s harus berupa teks", domain.ErrInvalidInput, k)
		}
		if len([]rune(strings.TrimSpace(s))) > max {
			return nil, fmt.Errorf("%w: %s maksimal %d karakter", domain.ErrInvalidInput, k, max)
		}
	}
	kop := PublicKop(raw, isLogoFile)
	given := func(urlKey, idKey string) bool {
		s, _ := raw[urlKey].(string)
		return strings.TrimSpace(s) != "" || (raw[idKey] != nil && raw[idKey] != "")
	}
	if given("logo", "logoFileId") && kop.Logo == "" {
		return nil, fmt.Errorf("%w: logo harus URL https atau file logo yang diunggah", domain.ErrInvalidInput)
	}
	if given("logoProvinsi", "logoProvinsiFileId") && kop.LogoProvinsi == "" {
		return nil, fmt.Errorf("%w: logoProvinsi harus URL https atau file logo yang diunggah", domain.ErrInvalidInput)
	}
	return kop, nil
}
