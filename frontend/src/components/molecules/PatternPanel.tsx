import Badge from "@/components/atoms/Badge";
import CoverPhoto from "@/components/atoms/CoverPhoto";
import Icon from "@/components/atoms/Icon";
import Illustration from "@/components/atoms/Illustration";
import type { PatternFinding } from "@/interfaces/content";
import { cn } from "@/lib/utils";

interface PatternPanelProps {
  finding: PatternFinding;
  open: boolean;
  onOpen: () => void;
}

const TONE = {
  plain: {
    panel: "bg-soft text-ink hover:bg-line",
    icon: "bg-white text-ink",
    note: "text-dim",
    art: "",
    photo: "mix-blend-multiply opacity-75",
    fade: "from-soft",
  },
  answer: {
    panel: "bg-blue text-white hover:bg-deep",
    icon: "bg-white text-blue",
    note: "text-side-dim",
    art: "bg-white rounded-[1.6rem] p-16",
    photo: "mix-blend-luminosity opacity-40",
    fade: "from-blue",
  },
};

const OPEN_ONLY =
  "h-0 invisible opacity-0 overflow-hidden group-data-[active]:h-auto group-data-[active]:visible group-data-[active]:opacity-100";
const CLOSED_ONLY =
  "[transition:opacity_0.5s,visibility_0.5s] motion-reduce:transition-none group-data-[active]:invisible group-data-[active]:opacity-0";

/* One corruption pattern as a panel. Closed: a toned photo, the title and two keywords. Open: the illustration and the note. A row on phones, a column in the wide strip. */
export default function PatternPanel({
  finding,
  open,
  onOpen,
}: PatternPanelProps) {
  const { icon, title, note, illustration, photo, keywords, answer } = finding;
  const tone = TONE[answer ? "answer" : "plain"];
  const bodyId = `pattern-${icon}`;
  return (
    <li
      data-panel
      data-active={open || undefined}
      onMouseEnter={onOpen}
      className={cn(
        "group gap-x-14 grid grid-cols-[auto_1fr] isolate items-center overflow-hidden p-20 relative rounded-[2.4rem] [transition:background-color_0.3s] md:p-24 lg:basis-0 lg:flex lg:flex-col lg:grow lg:items-start lg:min-w-0 lg:data-[active]:grow-[2.4]",
        tone.panel,
      )}
    >
      <div
        aria-hidden
        data-panel-photo
        className={cn("absolute inset-0 -z-1", CLOSED_ONLY)}
      >
        <CoverPhoto
          src={photo}
          sizes="(min-width: 1024px) 25vw, 100vw"
          className={cn("grayscale", tone.photo)}
        />
        <div
          className={cn(
            "absolute bg-linear-to-r from-35% inset-0 to-transparent lg:bg-linear-to-t lg:from-30%",
            tone.fade,
          )}
        />
      </div>
      <span
        aria-hidden
        className={cn(
          "items-center rounded-[50%] flex h-44 justify-center shrink-0 w-44 lg:h-52 lg:w-52 [&_svg]:h-22 [&_svg]:w-22",
          tone.icon,
        )}
      >
        <Icon name={icon} />
      </span>
      <h3 className="lg:order-2 lg:w-full">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onOpen}
          onFocus={onOpen}
          className="items-center [background:none] border-0 [color:inherit] cursor-pointer flex gap-12 justify-between p-0 text-left text-[2.2rem] font-[350] tracking-[-0.02em] leading-[1.15] w-full lg:text-[2.6rem]"
        >
          {title}
          <span
            aria-hidden
            className="shrink-0 [transition:rotate_0.4s] group-data-[active]:rotate-45 lg:hidden [&_svg]:h-20 [&_svg]:w-20"
          >
            <Icon name="plus" />
          </span>
        </button>
      </h3>
      <div
        aria-hidden
        data-panel-body
        className={cn(
          OPEN_ONLY,
          "col-span-2 lg:flex lg:grow lg:items-center lg:order-1 lg:w-full",
        )}
      >
        <div
          className={cn(
            "mx-auto mt-16 w-[70%] max-w-360 lg:max-w-none lg:mt-0 lg:w-auto [&_img]:h-auto [&_img]:w-full lg:[&_img]:h-[26rem] lg:[&_img]:w-auto",
            tone.art,
          )}
        >
          <Illustration name={illustration} />
        </div>
      </div>
      <div
        id={bodyId}
        data-panel-body
        className={cn(OPEN_ONLY, "col-span-2 lg:order-3")}
      >
        <p
          className={cn(
            "text-[1.6rem] leading-[1.5] pt-10 lg:max-w-[40rem] lg:text-[1.7rem]",
            tone.note,
          )}
        >
          {note}
        </p>
      </div>
      <div
        data-panel-chips
        className={cn(
          CLOSED_ONLY,
          "hidden lg:flex lg:flex-wrap lg:gap-6 lg:order-4 lg:pt-12 lg:group-data-[active]:hidden",
        )}
      >
        {keywords.map((k) => (
          <Badge key={k} tone="outline">
            {k}
          </Badge>
        ))}
      </div>
    </li>
  );
}
