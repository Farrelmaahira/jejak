"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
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

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const isStandalone = pathname?.startsWith("/dashboard");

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
