import { memo, useEffect, useRef, useState } from "react"
import type { Background } from "@/model/types"

export interface ImageSize {
  width: number
  height: number
}

let last: { src: string; size: ImageSize } | null = null
let inflight: { src: string; promise: Promise<ImageSize> } | null = null

// Shared so the editor and the view never decode the same data URL twice.
function loadSize(src: string): Promise<ImageSize> {
  if (inflight && inflight.src === src) return inflight.promise
  const promise = new Promise<ImageSize>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      last = { src, size: { width: img.naturalWidth, height: img.naturalHeight } }
      resolve(last.size)
    }
    img.onerror = () => reject(new Error("undecodable"))
    img.src = src
  })
  inflight = { src, promise }
  promise.catch(() => inflight?.promise === promise && (inflight = null))
  return promise
}

/** Natural pixel size of an image URL, or null while loading or if it can't be decoded. */
export function useImageSize(src: string | undefined, onError?: () => void): ImageSize | null {
  const [loaded, setLoaded] = useState<{ src: string; size: ImageSize } | null>(last && last.src === src ? last : null)
  const errRef = useRef(onError)
  errRef.current = onError
  useEffect(() => {
    if (!src) return setLoaded(null)
    if (last && last.src === src) return setLoaded(last)
    let cancelled = false
    loadSize(src).then(
      (size) => !cancelled && setLoaded({ src, size }),
      () => !cancelled && errRef.current?.(),
    )
    return () => {
      cancelled = true
    }
  }, [src])
  // A stale size from the previous image must never be paired with a new one.
  return loaded && loaded.src === src ? loaded.size : null
}

/** World-space bounds (cm) of the background image. */
export const backgroundBounds = (bg: Background, size: ImageSize) => ({
  x: bg.x,
  y: bg.y,
  w: size.width / bg.pxPerCm,
  h: size.height / bg.pxPerCm,
})

/** Never receives pointer events: the plan is moved only through the explicit move tool. */
export const BackgroundView = memo(function BackgroundView({ background, onImageError }: { background: Background; onImageError?: () => void }) {
  const size = useImageSize(background.image, onImageError)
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
