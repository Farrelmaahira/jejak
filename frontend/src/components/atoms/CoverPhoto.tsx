import Image from 'next/image'
import { cn } from '@/lib/utils'

interface CoverPhotoProps {
  src: string
  /* leave empty when the photo only sets a mood */
  alt?: string
  sizes?: string
  className?: string
}

/* A photo that fills its positioned parent, cropped to cover */
export default function CoverPhoto({ src, alt = '', sizes = '50vw', className }: CoverPhotoProps) {
  return <Image src={src} alt={alt} fill sizes={sizes} className={cn('object-cover', className)} />
}
