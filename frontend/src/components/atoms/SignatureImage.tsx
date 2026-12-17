import Image from "next/image";
import { cn } from "@/lib/utils";

interface Props {
  src: string;
  name: string;
  className?: string;
}

export default function SignatureImage({ src, name, className }: Props) {
  return (
    <Image
      className={cn("h-80 w-auto", className)}
      src={src}
      alt={`Tanda tangan ${name}`}
      width={300}
      height={120}
      unoptimized
    />
  );
}
