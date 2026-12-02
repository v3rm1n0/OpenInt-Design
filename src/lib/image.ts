export const MAX_SIDE = 4096
const MAX_BYTES = 6 * 1024 * 1024
const START_QUALITY = 0.85
const MIN_QUALITY = 0.5
const QUALITY_STEP = 0.1

export class ImageError extends Error {}

export interface LoadedImage {
  width: number
  height: number
  /** Opaque token handed back to encode/release. */
  handle: unknown
}

export interface ImageDeps {
  load(src: string): Promise<LoadedImage>
  /** Draws the loaded image at the given size and encodes it. */
  encode(handle: unknown, width: number, height: number, type: string, quality?: number): string
  release?(handle: unknown): void
}

const SHRINK_STEPS = [1, 0.75, 0.5625, 0.421875]

export function targetSize(width: number, height: number, max = MAX_SIDE) {
  const long = Math.max(width, height)
  if (!(long > max)) return { width, height, factor: 1 }
  const factor = max / long
  return { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)), factor }
}

const approxBytes = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4)

export const browserDeps: ImageDeps = {
  load: (src) =>
    new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve({ width: el.naturalWidth, height: el.naturalHeight, handle: el })
      el.onerror = () => reject(new ImageError("Couldn't read that image. Try another file."))
      el.src = src
    }),
  encode(handle, width, height, type, quality) {
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const g = canvas.getContext("2d")
    if (!g) throw new ImageError("Couldn't process that image in this browser.")
    if (type === "image/jpeg") {
      // JPEG has no alpha; transparent pixels would otherwise turn black.
      g.fillStyle = "#fff"
      g.fillRect(0, 0, width, height)
    }
    g.drawImage(handle as HTMLImageElement, 0, 0, width, height)
    const out = canvas.toDataURL(type, quality)
    canvas.width = canvas.height = 0
    return out
  },
  release(handle) {
    ;(handle as HTMLImageElement).src = ""
  },
}

const valid = (url: string) => url.startsWith("data:image/") && url.length > "data:image/png;base64,".length

/**
 * Downscales images whose long side exceeds MAX_SIDE, or whose encoded size exceeds the byte cap. `factor` is the scale applied (1 = untouched);
 * callers that already know a pxPerCm must multiply it by `factor`.
 */
export async function prepareImage(src: string, mime: string, deps: ImageDeps = browserDeps): Promise<{ dataUrl: string; factor: number }> {
  const img = await deps.load(src)
  try {
    const base = targetSize(img.width, img.height)
    if (base.factor === 1 && approxBytes(src) <= MAX_BYTES) return { dataUrl: src, factor: 1 }
    const encode = (w: number, h: number, type: string, q?: number) => {
      const out = deps.encode(img.handle, w, h, type, q)
      if (!valid(out)) throw new ImageError("Couldn't convert that image. Try another file.")
      return out
    }
    // Re-encoding a PNG at its own size would not make it smaller, so oversized PNGs go straight to JPEG.
    if (mime === "image/png" && base.factor < 1) {
      const png = encode(base.width, base.height, "image/png")
      if (approxBytes(png) <= MAX_BYTES) return { dataUrl: png, factor: base.factor }
    }
    for (const shrink of SHRINK_STEPS) {
      const w = Math.max(1, Math.round(base.width * shrink))
      const h = Math.max(1, Math.round(base.height * shrink))
      let quality = START_QUALITY
      for (;;) {
        const out = encode(w, h, "image/jpeg", quality)
        if (approxBytes(out) <= MAX_BYTES) return { dataUrl: out, factor: base.factor * shrink }
        if (quality <= MIN_QUALITY) break
        quality = Math.max(MIN_QUALITY, quality - QUALITY_STEP)
      }
    }
    throw new ImageError("That image is too large to store. Try a smaller file.")
  } finally {
    deps.release?.(img.handle)
  }
}
