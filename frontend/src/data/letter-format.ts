import type { Perataan } from "@/interfaces/drafting";

/* The alignment choices of the letter body: icon buttons, each named for screen readers and on hover */
export const perataanOptions: readonly Perataan[] = [
  "justify",
  "left",
  "center",
  "right",
];
export const perataanLabels: Record<Perataan, string> = {
  justify: "Rata kiri-kanan",
  left: "Rata kiri",
  center: "Rata tengah",
  right: "Rata kanan",
};
export const perataanIcons: Record<Perataan, string> = {
  justify: "align-justify",
  left: "align-left",
  center: "align-center",
  right: "align-right",
};
