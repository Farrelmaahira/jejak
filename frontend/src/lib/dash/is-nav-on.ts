import type { NavItem } from '@/interfaces/dash'

// A section stays highlighted on its sub-pages (detail, "baru"); Beranda only on itself
export const isNavOn = (i: NavItem, path: string) => (i.end ? path === i.to : path.startsWith(i.to))
