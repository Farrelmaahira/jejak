import CurvedArrow from "@/components/atoms/CurvedArrow";
import Illustration from "@/components/atoms/Illustration";
import type { IllustrationName } from "@/data/illustrations";

interface ResearchStatProps {
  /* the source, shown as the label */
  source: string;
  value: string;
  unit: string;
  text: string;
  illustration: IllustrationName;
}

export default function ResearchStat({
  source,
  value,
  unit,
  text,
  illustration,
}: ResearchStatProps) {
  return (
    <div className="container max-w-1680 mx-auto px-20 relative w-full md:px-40 lg:px-80">
      <div
        className="items-center grid gap-40 mt-100 md:grid-cols-[0.8fr_1.2fr] lg:mt-180 lg:px-60"
        data-reveal
      >
        <div className="[&_img]:mx-auto [&_img]:w-[60%] md:[&_img]:w-[80%]">
          <Illustration name={illustration} />
        </div>
        <div>
          <p className="text-blue text-[1.4rem] font-[350] tracking-[0.01em] leading-[1.6] mb-30 uppercase md:text-[2rem] md:mb-40">
            {source}
          </p>
          <p className="text-blue text-[14rem] font-[300] tracking-[-0.06em] leading-[0.9] mb-30 relative lg:text-[24rem]">
            <CurvedArrow className="text-ink h-70 -left-90 absolute -top-50 w-90 hidden md:block" />
            {value}
            <span className="text-[3rem] tracking-[-0.02em] ml-15 lg:text-[4.4rem]">
              {unit}
            </span>
          </p>
          <p className="text-[2rem] leading-[1.5] max-w-520 lg:text-[2.4rem]">
            {text}
          </p>
        </div>
      </div>
    </div>
  );
}
