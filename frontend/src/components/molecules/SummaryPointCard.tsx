interface SummaryPointCardProps {
  title: string
  desc: string
}

/* One point of a plain-language contract summary */
export default function SummaryPointCard({ title, desc }: SummaryPointCardProps) {
  return (
    <div className="bg-soft rounded-[1.2rem] p-16 flex flex-col gap-4">
      <span className="text-[1.2rem] font-[500] uppercase tracking-[0.04em] text-dim">{title}</span>
      <p className="text-[1.4rem] leading-[1.45] text-ink">{desc}</p>
    </div>
  )
}
