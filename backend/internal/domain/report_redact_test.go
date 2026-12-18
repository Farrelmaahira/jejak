package domain

import "testing"

func TestCitizenReport_RedactFor(t *testing.T) {
	mk := func() CitizenReport {
		return CitizenReport{PelaporUserID: 3, PelaporNama: "Budi", Actions: []ReportAction{
			{AktorUserID: 3, AktorNama: "Budi"}, {AktorUserID: 1, AktorNama: "Kades"}}}
	}
	r := mk()
	r.RedactFor(3)
	if r.PelaporUserID != 3 || r.PelaporNama != "Budi" || r.Actions[0].AktorPeran != PeranSistem || r.Actions[0].AktorUserID != 0 {
		t.Errorf("pelapor sendiri harus melihat identitasnya: %+v", r)
	}
	for _, viewer := range []int64{0, 1, 99} {
		r := mk()
		r.RedactFor(viewer)
		if r.PelaporUserID != 0 || r.PelaporNama != AnonimPelapor {
			t.Errorf("viewer %d: pelapor bocor: %+v", viewer, r)
		}
		if r.Actions[0].AktorUserID != 0 || r.Actions[0].AktorNama != NamaSistem || r.Actions[0].AktorPeran != PeranSistem {
			t.Errorf("viewer %d: aksi pelapor bocor: %+v", viewer, r.Actions[0])
		}
		if r.Actions[1].AktorUserID != 1 || r.Actions[1].AktorNama != "Kades" {
			t.Errorf("viewer %d: aksi petugas tidak boleh disamarkan: %+v", viewer, r.Actions[1])
		}
	}
}

func TestAksiPeran(t *testing.T) {
	for in, want := range map[string]string{"kades": "perangkat_desa", "perangkat_desa": "perangkat_desa", "bpd": "bpd",
		"inspektorat": "inspektorat", "warga": "sistem", "penyedia": "sistem", "": "sistem"} {
		if got := AksiPeran(in); got != want {
			t.Errorf("%q: %q, mau %q", in, got, want)
		}
	}
}
