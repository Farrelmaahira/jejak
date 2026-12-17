import type { AboutItem } from "@/interfaces/content";

interface AboutCardProps {
  item: AboutItem;
  index: number;
}

export default function AboutCard({ item, index }: AboutCardProps) {
  return (
    <article data-reveal>
      <span className="text-blue text-[1.4rem]">0{index + 1}</span>
      <h3>{item.title}</h3>
      <p>{item.text}</p>
    </article>
  );
}
