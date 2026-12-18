import Link from "next/link";
import Logo from "@/components/atoms/Logo";
import SidebarFooter from "@/components/organisms/SidebarFooter";
import SidebarNav from "@/components/organisms/SidebarNav";
import SidebarRoleCard from "@/components/organisms/SidebarRoleCard";
import type { Session } from "@/interfaces/auth";
import type { NavItem } from "@/interfaces/dash";

interface DashSidebarProps {
  session: Session;
  items: NavItem[];
  path: string;
  collapsed: boolean;
  onReset: () => void;
  onSwitched: () => void;
}

export default function DashSidebar({
  session,
  items,
  path,
  collapsed,
  onReset,
  onSwitched,
}: DashSidebarProps) {
  return (
    <aside
      className="hidden bg-blue text-white flex-col gap-24 overflow-y-auto py-24 px-16 lg:flex lg:h-svh lg:sticky lg:top-0 lg:[.is-collapsed_&]:items-center lg:[.is-collapsed_&]:px-12 app-side"
      aria-label="Navigasi dashboard"
    >
      <div className="items-center flex justify-between py-0 px-8 lg:[.is-collapsed_&]:justify-center lg:[.is-collapsed_&]:p-0">
        <Link
          className="items-center flex text-[2.2rem] font-[500] gap-10 tracking-[0.04em] lg:[.is-collapsed_&_span]:hidden app-logo"
          href="/"
          aria-label="JEJAK, ke beranda publik"
        >
          <Logo tone="white" />
          <span>JEJAK</span>
        </Link>
      </div>

      <SidebarRoleCard session={session} onSwitched={onSwitched} />

      <SidebarNav items={items} path={path} collapsed={collapsed} />

      <SidebarFooter collapsed={collapsed} onReset={onReset} />
    </aside>
  );
}
