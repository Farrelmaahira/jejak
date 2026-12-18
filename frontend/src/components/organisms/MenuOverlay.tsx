import Link from "next/link";
import Logo from "@/components/atoms/Logo";
import { useEffect } from "react";
import CloseIcon from "@/components/atoms/CloseIcon";
import { useNavLinks } from "@/hooks/use-nav-links";
import { SITE_TAGLINE } from "@/data/site";
import { cn } from "@/lib/utils";

interface MenuOverlayProps {
  open: boolean;
  onClose: () => void;
}

export default function MenuOverlay({ open, onClose }: MenuOverlayProps) {
  const navLinks = useNavLinks();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
    {/* desktop: the panel slides over the page from the right, the page stays put under a dim layer */}
    <div
      className={cn(
        "hidden lg:block fixed inset-0 z-40 [background:rgba(10,12,30,0.45)] opacity-0 pointer-events-none [transition:opacity_0.6s_var(--ease-jejak)]",
        open && "opacity-100 pointer-events-auto",
      )}
      onClick={onClose}
      aria-hidden="true"
    />
    <div
      className={cn(
        "bg-deep text-white grid gap-30 grid-rows-[1fr_auto] inset-0 overflow-y-auto pt-100 px-20 pb-30 fixed [transform:translateY(-100%)] [transition:transform_0.9s_var(--ease-jejak)] z-50 [&.is-open]:[transform:translateY(0)] [&_nav]:flex [&_nav]:flex-col [&_nav_a]:items-baseline [&_nav_a]:flex [&_nav_a]:text-[4.4rem] [&_nav_a]:font-[300] [&_nav_a]:gap-20 [&_nav_a]:tracking-[-0.04em] [&_nav_a]:leading-[1] [&_nav_a]:py-18 [&_nav_a]:px-0 [&_nav_a]:[transition:padding_0.5s_var(--ease-jejak)] [&.is-open_nav_a]:[animation:menu-in_0.9s_var(--ease-jejak)_both] [&.is-open_nav_a:nth-child(1)]:[animation-delay:0.35s] [&.is-open_nav_a:nth-child(2)]:[animation-delay:0.41s]! [&.is-open_nav_a:nth-child(3)]:[animation-delay:0.47s]! [&.is-open_nav_a:nth-child(4)]:[animation-delay:0.53s]! [&.is-open_nav_a:nth-child(5)]:[animation-delay:0.59s]! [&.is-open_nav_a:nth-child(6)]:[animation-delay:0.65s]! [&_nav_a:hover]:pl-20 md:pt-120 md:px-40 md:pb-40 md:[&_nav_a]:text-[6rem] lg:left-auto lg:w-[min(76rem,50vw)] lg:rounded-l-[2.4rem] lg:[box-shadow:-2rem_0_6rem_rgba(0,0,0,0.25)] lg:[transform:translateX(100%)] lg:pt-120 lg:px-60 lg:pb-44 lg:[&_nav]:self-center lg:[&_nav_a]:text-[clamp(5.6rem,6vw,9.6rem)] lg:[&_nav_a]:py-12 menu",
        open && "is-open",
      )}
      aria-hidden={!open}
    >
      <Link
        href="/"
        onClick={onClose}
        tabIndex={open ? 0 : -1}
        aria-label="JEJAK, ke beranda"
        className="items-center flex h-50 gap-12 text-[2rem] font-[500] tracking-[0.12em] absolute left-20 top-20 md:left-40 lg:h-60 lg:left-60 lg:top-30"
      >
        <Logo tone="white" />
        <span>JEJAK</span>
      </Link>
      <button
        className="items-center [background:none] border-[0.1rem] border-current border-solid rounded-[50%] [color:inherit] flex h-50 justify-center absolute right-20 top-20 [transition:background_0.4s,_color_0.4s] w-50 z-1 [&:hover]:bg-white [&:hover]:text-deep [&_svg]:[fill:none] [&_svg]:h-20 [&_svg]:[stroke:currentColor] [&_svg]:[stroke-width:1.4] [&_svg]:w-20 md:right-40 lg:h-60 lg:right-40 lg:top-30 lg:w-60"
        onClick={onClose}
        aria-label="Tutup menu"
        tabIndex={open ? 0 : -1}
      >
        <CloseIcon />
      </button>
      <nav>
        {navLinks.map(({ label, href }) => (
          <Link
            key={href}
            href={href}
            tabIndex={open ? 0 : -1}
            onClick={onClose}
          >
            {label}
          </Link>
        ))}
      </nav>
      <p className="text-[1.3rem] opacity-[0.6] uppercase ">
        {SITE_TAGLINE}
      </p>
    </div>
    </>
  );
}
