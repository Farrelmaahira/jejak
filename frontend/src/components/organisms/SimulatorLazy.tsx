"use client";

import dynamic from "next/dynamic";
import LoadingRegion from "@/components/atoms/LoadingRegion";
import Skeleton from "@/components/atoms/Skeleton";

// The drag-and-drop code (@dnd-kit) loads only on this page, after the rest of it; the box keeps the page from jumping meanwhile.
const Simulator = dynamic(() => import("@/components/organisms/Simulator"), {
  ssr: false,
  loading: () => (
    <LoadingRegion label="Memuat simulator">
      <Skeleton className="min-h-[1650px] md:min-h-[1600px] lg:min-h-[960px] w-full rounded-[2rem]" />
    </LoadingRegion>
  ),
});

/* Simulator, loaded only when it is first shown */
export default function SimulatorLazy() {
  return <Simulator />;
}
