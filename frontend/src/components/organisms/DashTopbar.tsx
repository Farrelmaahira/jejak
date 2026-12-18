import Icon from "@/components/atoms/Icon";
import DashUserMenu from "@/components/molecules/DashUserMenu";
import type { Session } from "@/interfaces/auth";
import Notifications from "./Notifications";

interface DashTopbarProps {
  session: Session;
  /* name of the page the person is on */
  here: string;
  collapsed: boolean;
  onToggleNav: () => void;
  onSignOut: () => void;
  onReset: () => void;
  onSwitched: () => void;
}

export default function DashTopbar({ session, here, collapsed, onToggleNav, onSignOut, onReset, onSwitched }: DashTopbarProps) {
  return (
    <header className="items-center bg-soft border-b-[0.1rem] border-b-line [border-bottom-style:solid] flex gap-14 py-14 px-20 sticky top-0 z-20 md:py-16 md:px-40 lg:py-16 lg:px-50 app-top">
      <button
        className="hidden items-center shrink-0 bg-white rounded-[50%] h-40 justify-center w-40 text-ink [transition:box-shadow_0.2s] hover:[box-shadow:0.3rem_0.3rem_0_var(--color-ink)] lg:flex"
        type="button"
        onClick={onToggleNav}
        aria-label={collapsed ? "Tampilkan navigasi" : "Sembunyikan navigasi"}
        aria-expanded={!collapsed}
        title={collapsed ? "Tampilkan navigasi" : "Sembunyikan navigasi"}
      >
        <Icon name="sidebar" />
      </button>
      <p className="flex-1 min-w-0 truncate text-[1.3rem] tracking-[0.04em] text-dim uppercase">
        <span className="hidden md:inline">Dashboard / </span>
        <strong className="font-[500] text-ink">{here}</strong>
      </p>
      <Notifications session={session} />
      <DashUserMenu session={session} onSignOut={onSignOut} onReset={onReset} onSwitched={onSwitched} />
    </header>
  );
}
