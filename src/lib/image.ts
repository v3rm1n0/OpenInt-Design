export const MAX_SIDE = 4096
const MAX_BYTES = 6 * 1024 * 1024
const START_QUALITY = 0.85
const MIN_QUALITY = 0.5
const QUALITY_STEP = 0.1

export interface ImageDeps {
  load(src: string): Promise<{ width: number; height: number }>
  /** Draws the loaded image at the given size and encodes it. */
  encode(width: number, height: number, type: string, quality?: number): string
}

export function targetSize(width: number, height: number, max = MAX_SIDE) {
  const long = Math.max(width, height)
  if (!(long > max)) return { width, height, factor: 1 }
  const factor = max / long
  return { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)), factor }
}

const approxBytes = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4)

export const browserDeps: ImageDeps = (() => {
  let img: HTMLImageElement | null = null
  return {
    load: (src) =>
      new Promise((resolve, reject) => {
        const el = new Image()
        el.onload = () => {
          img = el
          resolve({ width: el.naturalWidth, height: el.naturalHeight })
        }
        el.onerror = () => reject(new Error("undecodable"))
        el.src = src
      }),
    encode(width, height, type, quality) {
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const g = canvas.getContext("2d")
      if (!g || !img) throw new Error("canvas unavailable")
      g.drawImage(img, 0, 0, width, height)
      return canvas.toDataURL(type, quality)
    },
  }
})()

/**
 * Downscales images whose long side exceeds MAX_SIDE. `factor` is the scale applied (1 = untouched);
 * callers that already know a pxPerCm must multiply it by `factor`.
 */
export async function prepareImage(src: string, mime: string, deps: ImageDeps = browserDeps): Promise<{ dataUrl: string; factor: number }> {
  const size = await deps.load(src)
  const { width, height, factor } = targetSize(size.width, size.height)
  if (factor === 1) return { dataUrl: src, factor }
  if (mime === "image/png") {
    const png = deps.encode(width, height, "image/png")
    if (approxBytes(png) <= MAX_BYTES) return { dataUrl: png, factor }
  }
  let quality = START_QUALITY
  let out = deps.encode(width, height, "image/jpeg", quality)
  while (approxBytes(out) > MAX_BYTES && quality > MIN_QUALITY) {
    quality = Math.max(MIN_QUALITY, quality - QUALITY_STEP)
    out = deps.encode(width, height, "image/jpeg", quality)
  }
  return { dataUrl: out, factor }
}
