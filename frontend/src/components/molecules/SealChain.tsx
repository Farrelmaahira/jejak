import Badge from "@/components/atoms/Badge";
import HashCode from "@/components/atoms/HashCode";
import type { Seal } from "@/interfaces/db";
import { fmtDateTime } from "@/lib/dates/fmt-date-time";

interface SealChainProps {
  seals: Seal[];
}

export default function SealChain({ seals }: SealChainProps) {
  return (
    <ol className="grid gap-10 list-none list-outside [&_li]:border-l-[0.3rem] [&_li]:border-l-blue [&_li]:[border-left-style:solid] [&_li]:grid [&_li]:gap-8 [&_li]:pt-4 [&_li]:pr-0 [&_li]:pb-4 [&_li]:pl-16 [&_dt]:text-[1.2rem] [&_dt]:text-dim [&_dd]:mb-6 d-chain">
      {[...seals].reverse().map((s, i) => (
        <li key={`${s.at}-${i}`}>
          <div className="items-center flex gap-10 [&_small]:text-[1.25rem] [&_small]:text-dim">
            <Badge tone="blue">Versi {s.versionNo}</Badge>
            <small>{fmtDateTime(s.at)}</small>
          </div>
          <dl>
            <dt>Hash</dt>
            <dd>
              <HashCode>{s.hash || "menghitung…"}</HashCode>
            </dd>
            <dt>Hash sebelumnya</dt>
            <dd>
              {s.prev ? (
                <HashCode>{s.prev}</HashCode>
              ) : (
                <span className="text-[1.4rem] leading-[1.5] text-dim">
                  Segel pertama
                </span>
              )}
            </dd>
          </dl>
        </li>
      ))}
    </ol>
  );
}
