"use client";

import "lenis/dist/lenis.css";
import { useHeroSink } from "@/hooks/use-hero-sink";
import { useLoreRings } from "@/hooks/use-lore-rings";
import { useReveal } from "@/hooks/use-reveal";
import { useSmoothScroll } from "@/hooks/use-smooth-scroll";
import { useTextReveal } from "@/hooks/use-text-reveal";

/* Renders nothing; starts the scroll animations of the home page. */
export default function HomeEffects() {
  useSmoothScroll();
  useReveal();
  useHeroSink();
  useTextReveal();
  useLoreRings();
  return null;
}
