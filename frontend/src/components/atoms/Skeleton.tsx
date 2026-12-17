import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
}
export default function Skeleton({ className }: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={cn("block bg-soft rounded-[0.6rem] animate-pulse motion-reduce:animate-none", className)}
    />
  );
}
