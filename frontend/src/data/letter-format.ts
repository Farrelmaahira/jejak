import type { Perataan } from "@/interfaces/drafting";

/* The alignment choices of the letter body: icon buttons, each named for screen readers and on hover */
export const perataanOptions: readonly Perataan[] = [
  "justify",
  "left",
  "right",
];
export const perataanLabels: Record<Perataan, string> = {
  justify: "Rata kiri-kanan",
  left: "Rata kiri",
  right: "Rata kanan",
};
export const perataanIcons: Record<Perataan, string> = {
  justify: "align-justify",
  left: "align-left",
  right: "align-right",
};
