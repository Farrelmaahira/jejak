import type { ReactNode } from "react";
import Locked from "@/components/atoms/Locked";

interface PageSectionProps {
  id: string;
  title: string;
  action?: ReactNode;
  locked?: string | false;
  children?: ReactNode;
}

export default function PageSection({
  id,
  title,
  action,
  locked,
  children,
}: PageSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid gap-14 scroll-mt-90 [&>*]:min-w-0"
    >
      <header className="items-center flex flex-wrap gap-12 justify-between min-h-36">
        <h2
          id={`${id}-title`}
          className="text-[1.25rem] tracking-[0.06em] text-dim uppercase"
        >
          {title}
        </h2>
        {action}
      </header>
      {locked ? <Locked text={locked} /> : children}
    </section>
  );
}
