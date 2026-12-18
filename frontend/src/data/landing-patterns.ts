import type { PatternFinding } from "@/interfaces/content";

/* The KPK corruption patterns in village contracts, one expanding panel each (see PatternPanels) */
export const patternFindings: PatternFinding[] = [
  {
    icon: "wallet",
    title: "Penggelembungan anggaran",
    note: "Harga di kontrak dinaikkan jauh di atas harga pasar, selisihnya tidak pernah sampai ke desa.",
    illustration: "data-reports_l2u3",
    photo: "/photos/pattern-papers.jpg",
    keywords: ["Harga dinaikkan", "Volume dilebihkan"],
  },
  {
    icon: "pin",
    title: "Proyek fiktif",
    note: "Pekerjaan dibayar lunas, tetapi bangunannya tidak pernah ada di lapangan.",
    illustration: "image-dropzone_zdre",
    photo: "/photos/pattern-empty-plot.jpg",
    keywords: ["Tanpa bangunan", "Dibayar lunas"],
  },
  {
    icon: "image",
    title: "Laporan tidak sesuai kondisi lapangan",
    note: "Foto dan angka progres di laporan berbeda dengan yang dilihat warga setiap hari.",
    illustration: "fingerprint_kdwq",
    photo: "/photos/pattern-field-road.jpg",
    keywords: ["Foto daur ulang", "Progres dilebihkan"],
  },
  {
    icon: "shield",
    title: "Belum ada sistem yang khusus mengurus kontrak desa",
    note: "JEJAK mencatat kontrak, tanda tangan, dan progresnya di satu tempat yang bisa dilihat warga.",
    illustration: "document-ready_o5d5",
    photo: "/photos/pattern-hill-house.jpg",
    keywords: ["Kontrak tercatat", "Terbuka untuk warga"],
    answer: true,
  },
];
