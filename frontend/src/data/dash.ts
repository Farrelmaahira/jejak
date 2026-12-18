import type { ReportFlow } from "@/interfaces/db";
import type { RoleKey } from "@/interfaces/auth";
import type { StatusLabel } from "@/data/db";

export const iconPaths: Record<string, string> = {
  home: "M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  file: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
  plus: "M12 5v14M5 12h14",
  // text alignment (letter body), line shapes as in lucide
  "align-justify": "M3 6h18M3 12h18M3 18h18",
  "align-left": "M3 6h18M3 12h12M3 18h15",
  "align-center": "M3 6h18M7 12h10M5 18h14",
  "align-right": "M21 6H3M21 12H9M21 18H6",
  // writing tools (clause editor), as in lucide
  bold: "M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8",
  "list-ordered": "M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  shield: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M9 12l2 2 4-4",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4.5-6 8-6s7 2 8 6",
  wallet:
    "M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l12-3v3M16 13.5h1.5",
  doc: "M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6M9 16h3",
  logout: "M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 8l-4 4 4 4M6 12h10",
  globe:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  alert: "M12 4l9 16H3zM12 10v4M12 17.5v.5",
  arrow: "M5 12h14M13 6l6 6-6 6",
  search: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM16 16l4 4",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  refresh:
    "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5",
  sign: "M3 17c3-1 4-6 6-6s1 5 3 5 3-3 5-3 2 2 4 2M3 21h18",
  lock: "M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  "eye-off": "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  map: "M9 4l6 2 5-2v14l-5 2-6-2-5 2V6zM9 4v14M15 6v14",
  pin: "M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  image:
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0",
  sidebar:
    "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 5v14",
};

/* One colour per status label (see statusLabels): the same badge everywhere */
export const statusTone: Record<StatusLabel, string> = {
  Draft: "muted",
  Review: "tint",
  Berjalan: "done",
  Selesai: "ink",
  Batal: "red",
};

export const flowTone: Record<ReportFlow, string> = {
  baru: "red",
  diverifikasi: "tint",
  diteruskan: "ink",
  ditindaklanjuti: "blue",
  ditutup: "done",
};

export const placeholderFor: Partial<Record<string, string>> = {
  perangkat_desa:
    "Contoh: Penyedia akan memperbaiki retakan paling lambat Jumat.",
  bpd: "Contoh: Mohon desa menjelaskan foto progres minggu lalu.",
  inspektorat: "Contoh: Hasil cek lapangan sesuai laporan, kasus ditutup.",
};

export const buatKontrakSteps = [
  "Jenis kontrak",
  "Pihak kedua",
  "Pertanyaan",
  "Draf & audit AI",
  "Pratinjau & simpan",
];

/* Sections (the old tab keys) each role sees on a contract; null = all */
export const sectionsFor: Record<RoleKey, string[] | null> = {
  perangkat_desa: null,
  pihak_kedua: [
    "ringkasan",
    "draf",
    "peninjauan",
    "tanda-tangan",
    "spk",
    "termin",
    "progres",
    "riwayat",
  ],
  bpd: null,
  inspektorat: null,
  warga: ["ringkasan", "progres", "laporan", "riwayat"],
  admin_daerah: ["ringkasan", "riwayat"],
};

export const whoLabel = {
  perangkat_desa: "Perangkat desa",
  pihak_kedua: "Pihak kedua",
  bpd: "BPD",
  inspektorat: "Inspektorat",
  warga: "Warga",
  admin_daerah: "Admin daerah",
};
