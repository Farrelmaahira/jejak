import ResearchStat from '@/components/molecules/ResearchStat'
import PatternPanels from '@/components/organisms/PatternPanels'
import { patternFindings } from '@/data/landing-patterns'

/* The problem: the patterns KPK keeps finding, one panel each, then the research that shows oversight works */
export default function PatternSection() {
  return (
    <section className="py-120 lg:py-180">
      <div className="container grid gap-50 max-w-1680 mx-auto px-20 relative w-full md:px-40 lg:gap-70 lg:px-80">
        <div data-reveal>
          <p className="text-blue text-[1.4rem] font-[350] tracking-[0.01em] leading-[1.6] mb-30 uppercase md:text-[2rem] md:mb-40">Catatan KPK</p>
          <h2 className="text-[5.2rem] font-[320] tracking-[-0.04em] leading-[1] md:text-[8rem] lg:text-[12rem]">Modusnya berulang.</h2>
        </div>
        <PatternPanels findings={patternFindings} />
      </div>
      <ResearchStat
        source="Riset Olken, 2007"
        value="8"
        unit="poin persen"
        text="Penurunan dana yang hilang ketika audit dilakukan secara menyeluruh. Pengawasan yang rapi terbukti berpengaruh."
        illustration="document-warning_2es6"
      />
    </section>
  )
}
