package domain

import "testing"

func TestCitizenReport_RedactFor(t *testing.T) {
	mk := func() CitizenReport {
		return CitizenReport{PelaporUserID: 3, PelaporNama: "Budi", Actions: []ReportAction{
			{AktorUserID: 3, AktorNama: "Budi"}, {AktorUserID: 1, AktorNama: "Kades"}}}
	}
	r := mk()
	r.RedactFor(3)
	if r.PelaporUserID != 3 || r.PelaporNama != "Budi" || r.Actions[0].AktorNama != "Budi" {
		t.Errorf("pelapor sendiri harus melihat identitasnya: %+v", r)
	}
	for _, viewer := range []int64{0, 1, 99} {
		r := mk()
		r.RedactFor(viewer)
		if r.PelaporUserID != 0 || r.PelaporNama != AnonimPelapor {
			t.Errorf("viewer %d: pelapor bocor: %+v", viewer, r)
		}
		if r.Actions[0].AktorUserID != 0 || r.Actions[0].AktorNama != AnonimPelapor {
			t.Errorf("viewer %d: aksi pelapor bocor: %+v", viewer, r.Actions[0])
		}
		if r.Actions[1].AktorUserID != 1 || r.Actions[1].AktorNama != "Kades" {
			t.Errorf("viewer %d: aksi petugas tidak boleh disamarkan: %+v", viewer, r.Actions[1])
		}
	}
}
