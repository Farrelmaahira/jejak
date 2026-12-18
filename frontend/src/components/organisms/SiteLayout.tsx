"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import "lenis/dist/lenis.css";
import { useSmoothScroll } from "@/hooks/use-smooth-scroll";
import { dropOldKeys } from "@/lib/store/drop-old-keys";
import MenuOverlay from "@/components/organisms/MenuOverlay";
import Navbar from "@/components/organisms/Navbar";

interface SiteLayoutProps {
  children: ReactNode;
  /* server-rendered footer, passed in so it stays out of the client bundle */
  footer: ReactNode;
}

export default function SiteLayout({ children, footer }: SiteLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  const isStandalone = pathname?.startsWith("/dashboard");
  useSmoothScroll(!isStandalone, menuOpen);

  useEffect(() => {
    dropOldKeys();
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const cta =
    pathname === "/simulasi"
      ? { label: "Lacak kontrak", href: "/lacak" }
      : { label: "Coba simulasi", href: "/simulasi" };

  if (isStandalone) return <>{children}</>;

  return (
    <>
      <Navbar cta={cta} onOpenMenu={() => setMenuOpen(true)} />
      <MenuOverlay open={menuOpen} onClose={() => setMenuOpen(false)} />
      {children}
      {footer}
    </>
  );
}
