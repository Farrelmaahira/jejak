"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/atoms/Icon";
import Select from "@/components/atoms/Select";
import { roleLabels } from "@/data/auth";
import { useOutsideClose } from "@/hooks/use-outside-close";
import { DUMMY } from "@/lib/api/mock";
import type { Session } from "@/interfaces/auth";
import { switchRole } from "@/lib/auth/switch-role";
import { wilayahLabel } from "@/lib/auth/wilayah-label";
import { initials } from "@/lib/dash/initials";

interface DashUserMenuProps {
  session: Session;
  onSignOut: () => void;
  onReset: () => void;
  onSwitched: () => void;
}

export default function DashUserMenu({
  session,
  onSignOut,
  onReset,
  onSwitched,
}: DashUserMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(open, ref, close);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="items-center bg-white border-0 border-none rounded-[3rem] [color:inherit] flex gap-10 p-4 [transition:box-shadow_0.2s] [&:hover]:[box-shadow:0.3rem_0.3rem_0_var(--color-ink)] [&[aria-expanded='true']]:[box-shadow:0.3rem_0.3rem_0_var(--color-ink)]!"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="items-center bg-blue rounded-[50%] text-white flex text-[1.4rem] font-[500] h-38 justify-center w-38">
          {initials(session.name)}
        </span>
        <span className="hidden pr-14 text-left [&_strong]:block [&_strong]:leading-[1.25] [&_small]:block [&_small]:leading-[1.25]! [&_strong]:text-[1.4rem] [&_strong]:font-[450] [&_small]:text-[1.2rem]! [&_small]:text-dim md:block">
          <strong>{session.name}</strong>
          <small>{session.role.title}</small>
        </span>
      </button>
      {open && (
        <div
          className="[animation:pop_0.2s_ease-out] bg-white border-[0.15rem] border-ink border-solid rounded-[1.6rem] [box-shadow:0.6rem_0.6rem_0_var(--color-ink)] grid min-w-240 w-[min(32rem,calc(100vw-4rem))] p-8 absolute right-0 top-[calc(100%_+_1rem)] [&_p]:border-b-[0.1rem] [&_p]:border-b-[#e3e3e0] [&_p]:[border-bottom-style:solid] [&_p]:mb-6 [&_p]:pt-8 [&_p]:px-10 [&_p]:pb-12 [&_p_strong]:block [&_p_small]:block! [&_p_strong]:font-[450] [&_p_small]:text-[1.2rem] [&_p_small]:text-dim [&>a]:items-center [&>a]:[background:none] [&>a]:border-0! [&>a]:border-none! [&>a]:rounded-[1rem] [&>a]:[color:inherit] [&>a]:flex [&>a]:text-[1.4rem] [&>a]:gap-10 [&>a]:p-10! [&>a]:text-left [&>button]:items-center! [&>button]:[background:none]! [&>button]:border-0! [&>button]:border-none! [&>button]:rounded-[1rem]! [&>button]:[color:inherit]! [&>button]:flex! [&>button]:text-[1.4rem]! [&>button]:gap-10! [&>button]:p-10! [&>button]:text-left! [&>a:hover]:bg-soft [&>button:hover]:bg-soft!"
          role="menu"
        >
          <p>
            <strong>{session.name}</strong>
            <small>{session.email}</small>
            <small>{session.role.title || roleLabels[session.role.role]}, {wilayahLabel(session.role)}</small>
          </p>
          {session.roles.length > 1 && (
            <div className="lg:hidden grid gap-6 pt-2 px-10 pb-12 mb-6 border-b-[0.1rem] border-b-[#e3e3e0] [border-bottom-style:solid]">
              <label htmlFor="ganti-peran" className="text-[1.2rem] text-dim uppercase">Ganti peran</label>
              <Select
                id="ganti-peran"
                value={session.role.id}
                options={session.roles.map((r) => ({ value: r.id, label: `${roleLabels[r.role]}, ${wilayahLabel(r)}` }))}
                onChange={(id) => {
                  switchRole(id);
                  close();
                  onSwitched();
                }}
              />
            </div>
          )}
          <Link role="menuitem" href="/dashboard/profil" onClick={close}>
            <Icon name="user" />
            Profil
          </Link>
          <Link role="menuitem" href="/lacak" onClick={close} className="lg:hidden!">
            <Icon name="globe" />
            Portal publik
          </Link>
          {DUMMY && (
            <button role="menuitem" type="button" className="lg:hidden!" onClick={() => { close(); onReset(); }}>
              <Icon name="refresh" />
              Reset data demo
            </button>
          )}
          <button role="menuitem" type="button" onClick={onSignOut}>
            <Icon name="logout" />
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
