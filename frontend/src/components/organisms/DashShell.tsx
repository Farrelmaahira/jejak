"use client";

import type { ReactNode } from "react";
import { DashContext } from "@/contexts/dash-context";
import { useDashShell } from "@/hooks/use-dash-shell";
import type { Session } from "@/interfaces/auth";
import NotAllowed from "@/components/molecules/NotAllowed";
import FormAlert from "@/components/atoms/FormAlert";
import SkeletonCards from "@/components/molecules/SkeletonCards";
import { firstSync } from "@/lib/contracts/sync-server-contracts";
import { isNavOn } from "@/lib/dash/is-nav-on";
import DashSidebar from "./DashSidebar";
import DashTopbar from "./DashTopbar";
import SidebarNav from "./SidebarNav";

interface DashShellProps {
  session: Session;
  children: ReactNode;
  onLeaving: () => void;
}

export default function DashShell({ session, children, onLeaving }: DashShellProps) {
  const { nav, actions, items, blocked } = useDashShell(session, onLeaving);
  const { path } = nav;
  // the dashboard store lives in memory: pages wait for the first server sync instead of showing an empty list (citizens read the server directly)
  const sync = firstSync.use();
  const waiting = session.role.role !== "warga" && !sync.done;
  // pages outside the menu (profil, notifikasi) are named after their path
  const seg = path.split("/")[2]?.replace(/-/g, " ");
  const here = items.find((i) => isNavOn(i, path))?.label ?? (seg ? seg[0].toUpperCase() + seg.slice(1) : "Beranda");

  return (
    <div
      className={`[--muted:#6b6b73] [--side-muted:#c3cff5] [--ink-muted:#a6a6b0] [--green:#1b7a3e] [--gray:#5c5c66] [--line:#dcdcd8] bg-soft text-ink text-[1.5rem] min-h-svh [&_code]:font-code lg:[transition:grid-template-columns_0.35s_var(--ease-jejak)] lg:[&.is-collapsed]:grid-cols-[8.8rem_minmax(0,1fr)] lg:grid lg:grid-cols-[30rem_minmax(0,1fr)] app ${nav.collapsed ? "is-collapsed" : ""}`}
    >
      <DashSidebar
        session={session}
        items={items}
        path={path}
        collapsed={nav.collapsed}
        onReset={actions.reset}
        onSwitched={actions.afterSwitch}
      />
      <div className="flex flex-col min-h-svh min-w-0">
        <DashTopbar
          session={session}
          here={here}
          collapsed={nav.collapsed}
          onToggleNav={nav.toggle}
          onSignOut={actions.signOut}
          onReset={actions.reset}
          onSwitched={actions.afterSwitch}
        />
        <main className="grid gap-20 my-0 mx-auto max-w-1500 pt-12 px-20 pb-120 w-full md:gap-24 md:pt-16 md:px-40 md:pb-140 lg:pt-16 lg:px-50 lg:pb-100 [&>*]:min-w-0">
          <DashContext.Provider value={{ session }}>
            {blocked ? (
              <NotAllowed />
            ) : waiting ? (
              <SkeletonCards label="Memuat data dari server" />
            ) : (
              <>
                {sync.error && <FormAlert>{sync.error} Muat ulang halaman untuk mencoba lagi.</FormAlert>}
                {children}
              </>
            )}
          </DashContext.Provider>
        </main>
      </div>
      <SidebarNav dock items={items} path={path} />
    </div>
  );
}
