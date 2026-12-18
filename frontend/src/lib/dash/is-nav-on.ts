import type { NavItem } from "@/interfaces/dash";

export const isNavOn = (i: NavItem, path: string) =>
  i.end ? path === i.to : path.startsWith(i.to);
