import { memo, useEffect, useState } from "react"
import type { Background } from "@/model/types"

export interface ImageSize {
  width: number
  height: number
}

let last: { src: string; size: ImageSize } | null = null

/** Natural pixel size of an image URL, or null while loading or if it can't be decoded. */
export function useImageSize(src: string | undefined): ImageSize | null {
  const [size, setSize] = useState<ImageSize | null>(last && last.src === src ? last.size : null)
  useEffect(() => {
    if (!src) return setSize(null)
    if (last && last.src === src) return setSize(last.size)
    let cancelled = false
    setSize(null)
    const img = new Image()
    img.onload = () => {
      const s = { width: img.naturalWidth, height: img.naturalHeight }
      last = { src, size: s }
      if (!cancelled) setSize(s)
    }
    img.src = src
    return () => {
      cancelled = true
    }
  }, [src])
  return size
}

/** World-space bounds (cm) of the background image. */
export const backgroundBounds = (bg: Background, size: ImageSize) => ({
  x: bg.x,
  y: bg.y,
  w: size.width / bg.pxPerCm,
  h: size.height / bg.pxPerCm,
})

/** Never receives pointer events: the plan is moved only through the explicit move tool. */
export const BackgroundView = memo(function BackgroundView({ background }: { background: Background }) {
  const size = useImageSize(background.image)
  if (!size) return null
  const b = backgroundBounds(background, size)
  return (
    <image
      data-testid="background"
      href={background.image}
      x={b.x}
      y={b.y}
      width={b.w}
      height={b.h}
      opacity={background.opacity}
      preserveAspectRatio="none"
      pointerEvents="none"
      style={{ userSelect: "none" }}
    />
  )
})
