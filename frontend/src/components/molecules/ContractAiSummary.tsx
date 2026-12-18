"use client";

import Badge from "@/components/atoms/Badge";
import Btn from "@/components/atoms/Btn";
import SkeletonLines from "@/components/molecules/SkeletonLines";
import SummaryPointCard from "@/components/molecules/SummaryPointCard";
import { useContractSummary } from "@/hooks/use-contract-summary";
import type { SealedContract } from "@/interfaces/contract";

interface ContractAiSummaryProps {
  c: SealedContract;
}

/* "Ringkasan Bahasa Warga": the contract's clauses explained in plain words, on request */
export default function ContractAiSummary({ c }: ContractAiSummaryProps) {
  const { summary, loading, notice, summarize } = useContractSummary(c);

  return (
    <div className="bg-white border-[0.15rem] border-line border-solid rounded-[1.6rem] p-24 mt-20 flex flex-col gap-16">
      <div className="flex items-center justify-between gap-12 flex-wrap">
        <div className="flex items-center gap-10">
          <Badge tone="blue">Ringkasan AI</Badge>
          <span className="text-[1.5rem] font-[450] text-ink">
            Ringkasan Bahasa Warga
          </span>
        </div>
        <Btn
          small
          variant={summary ? "ghost" : "primary"}
          onClick={summarize}
          disabled={loading}
        >
          {summary
            ? loading
              ? "Loading.."
              : "Refresh"
            : loading
              ? "Analisis draft…"
              : "Ringkas dengan AI"}
        </Btn>
      </div>

      {loading ? (
        <SkeletonLines label="Menyusun ringkasan" />
      ) : !summary ? (
        <p className="text-[1.4rem] leading-[1.5] text-dim">
          Klik tombol di atas untuk merangkum seluruh klausul hukum kontrak ini
          ke dalam penjelasan bahasa awam yang ringkas dan mudah dipahami warga.
        </p>
      ) : (
        <div className="flex flex-col gap-16 pt-6 border-t border-line border-solid">
          <p className="text-[1.5rem] leading-[1.55] text-ink font-[400]">
            {summary.lead}
          </p>
          <div className="grid gap-12 sm:grid-cols-2">
            {summary.items.map((it) => (
              <SummaryPointCard
                key={it.title}
                title={it.title}
                desc={it.desc}
              />
            ))}
          </div>
          {notice && (
            <p className="text-[1.3rem] leading-[1.5] text-red">{notice}</p>
          )}
          <p className="text-[1.2rem] text-dim">
            Ringkasan disusun otomatis oleh sistem analisis AI JEJAK berdasarkan
            klausul yang diterbitkan. Naskah kontrak asli tetap menjadi rujukan
            hukum yang mengikat.
          </p>
        </div>
      )}
    </div>
  );
}
