package usecase_test

import (
	"encoding/json"
	"strings"
	"testing"

	"jejak-backend/internal/domain"
	"jejak-backend/internal/usecase"
)

// File 7 berkunci logo/, file 8 bukti progres (privat).
func isLogo(id int64) bool { return id == 7 }

func kopFrom(t *testing.T, raw string) *domain.PublicKop {
	t.Helper()
	var v any
	if err := json.Unmarshal([]byte(raw), &v); err != nil {
		t.Fatal(err)
	}
	return usecase.PublicKop(v, isLogo)
}

func TestPublicKop_Allowlist(t *testing.T) {
	k := kopFrom(t, `{"kabupaten":" Bandung ","kecamatan":"Cileunyi","desa":"Sukamaju","alamat":"Jl. Raya 1","kontak":"0812",
		"logo":"https://cdn.example.id/kab.png","logoProvinsi":"","logoProvinsiFileId":"7",
		"nilai":"150000000","rahasia":"x","kabupatenLain":{"a":1}}`)
	want := domain.PublicKop{Kabupaten: "Bandung", Kecamatan: "Cileunyi", Desa: "Sukamaju", Alamat: "Jl. Raya 1", Kontak: "0812",
		Logo: "https://cdn.example.id/kab.png", LogoProvinsi: "/api/v1/files/7"}
	if k == nil || *k != want {
		t.Fatalf("kop = %+v, mau %+v", k, want)
	}
	b, _ := json.Marshal(k)
	if strings.Contains(string(b), "nilai") || strings.Contains(string(b), "rahasia") || strings.Contains(string(b), "150000000") {
		t.Fatalf("kunci di luar allowlist bocor: %s", b)
	}
	if kopFrom(t, `"bukan objek"`) != nil || kopFrom(t, `null`) != nil {
		t.Fatal("kop non-objek harus nil")
	}
}

func TestPublicKop_LogoURLs(t *testing.T) {
	cases := map[string]string{
		"https://cdn.example.id/logo.png":            "https://cdn.example.id/logo.png",
		"/api/v1/files/7":                            "/api/v1/files/7",
		"https://api.jejak.id/api/v1/files/7":        "https://api.jejak.id/api/v1/files/7",
		"/api/v1/files/8":                            "", // bukan logo/ (mis. bukti progres)
		"https://api.jejak.id/api/v1/files/8":        "",
		"/evil/api/v1/files/7":                       "",
		"javascript:alert(1)":                        "",
		"JavaScript:alert(1)":                        "",
		"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=": "",
		"http://cdn.example.id/logo.png":             "",
		"//evil.example/logo.png":                    "",
		"/logo.png":                                  "",
		"https:///nohost.png":                        "",
	}
	for in, want := range cases {
		raw, _ := json.Marshal(map[string]any{"logo": in, "logoProvinsi": in})
		k := kopFrom(t, string(raw))
		if k.Logo != want || k.LogoProvinsi != want {
			t.Errorf("logo %q = %q/%q, mau %q", in, k.Logo, k.LogoProvinsi, want)
		}
	}
	// Logo ditolak, id file logo/ dipakai sebagai cadangan; id numerik JSON juga diterima.
	if k := kopFrom(t, `{"logo":"data:image/png;base64,AAAA","logoFileId":7}`); k.Logo != "/api/v1/files/7" {
		t.Errorf("cadangan logoFileId gagal: %q", k.Logo)
	}
	if k := kopFrom(t, `{"logo":"","logoFileId":"8"}`); k.Logo != "" {
		t.Errorf("file non-logo tidak boleh dipakai: %q", k.Logo)
	}
}

func TestPublicPerataan(t *testing.T) {
	for in, want := range map[string]string{"justify": "justify", "left": "left", "center": "center", "right": "right", "": "", "<b>": "", "JUSTIFY": ""} {
		if got := usecase.PublicPerataan(in); got != want {
			t.Errorf("perataan %q = %q, mau %q", in, got, want)
		}
	}
}
