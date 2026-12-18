"use client";

import { useRef } from "react";
import PatternPanel from "@/components/molecules/PatternPanel";
import type { PatternFinding } from "@/interfaces/content";
import { useExpandingPanels } from "@/hooks/use-expanding-panels";

interface PatternPanelsProps {
  findings: PatternFinding[];
}

/* The patterns as expanding panels: a strip on wide screens, an accordion on phones (see useExpandingPanels) */
export default function PatternPanels({ findings }: PatternPanelsProps) {
  const root = useRef<HTMLUListElement>(null);
  const { active, setActive } = useExpandingPanels(root);
  return (
    <ul
      ref={root}
      className="flex flex-col gap-12 list-none min-w-0 lg:flex-row lg:h-[56rem]"
      data-reveal
    >
      {findings.map((f, i) => (
        <PatternPanel
          key={f.title}
          finding={f}
          open={i === active}
          onOpen={() => setActive(i)}
        />
      ))}
    </ul>
  );
}
