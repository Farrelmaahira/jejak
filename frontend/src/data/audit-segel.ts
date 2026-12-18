import type { RoleKey } from "@/interfaces/auth";

export const auditSegelTabs: {
  key: "jejak" | "segel";
  label: string;
  roles: RoleKey[];
}[] = [
  {
    key: "jejak",
    label: "Jejak Audit",
    roles: ["perangkat_desa", "pihak_kedua", "bpd", "inspektorat"],
  },
  { key: "segel", label: "Verifikasi Segel", roles: ["bpd", "inspektorat"] },
];
