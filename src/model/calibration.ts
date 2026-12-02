import type { Background, Project, Vec2 } from "./types"

/** Image pixels per real-world cm, from a measured pixel distance and the real distance it spans. */
export function computePxPerCm(pxDistance: number, realCm: number): number {
  if (!Number.isFinite(pxDistance) || pxDistance <= 0) throw new RangeError("pxDistance must be a positive finite number")
  if (!Number.isFinite(realCm) || realCm <= 0) throw new RangeError("realCm must be a positive finite number")
  return pxDistance / realCm
}

/** World point (cm) to pixel coordinates within the background image. */
export const imagePoint = (bg: Pick<Background, "x" | "y" | "pxPerCm">, world: Vec2): Vec2 => ({
  x: (world.x - bg.x) * bg.pxPerCm,
  y: (world.y - bg.y) * bg.pxPerCm,
})

export const worldPoint = (bg: Pick<Background, "x" | "y" | "pxPerCm">, img: Vec2): Vec2 => ({
  x: bg.x + img.x / bg.pxPerCm,
  y: bg.y + img.y / bg.pxPerCm,
})

/** Rescales the image so the two world points are `realCm` apart, keeping `p1` fixed in world space. */
export function applyCalibration(bg: Background, p1: Vec2, p2: Vec2, realCm: number): Background {
  const i1 = imagePoint(bg, p1)
  const i2 = imagePoint(bg, p2)
  const pxPerCm = computePxPerCm(Math.hypot(i2.x - i1.x, i2.y - i1.y), realCm)
  return { ...bg, pxPerCm, x: p1.x - i1.x / pxPerCm, y: p1.y - i1.y / pxPerCm }
}

/** Factor by which the image's world size changes when `applyCalibration` rescales it about the first tapped point. */
export const calibrationFactor = (before: Pick<Background, "pxPerCm">, after: Pick<Background, "pxPerCm">): number =>
  before.pxPerCm / after.pxPerCm

/**
 * Scales every length in the drawing by `factor` about `p1`, so it stays registered with a background
 * that was rescaled about the same point. Thickness and heights are real sizes and stay as they are.
 */
export function scaleProjectAbout(project: Project, p1: Vec2, factor: number): Project {
  if (!Number.isFinite(factor) || factor <= 0) throw new RangeError("factor must be a positive finite number")
  const pt = (q: Vec2): Vec2 => ({ x: p1.x + (q.x - p1.x) * factor, y: p1.y + (q.y - p1.y) * factor })
  return {
    ...project,
    walls: project.walls.map((w) => ({ ...w, a: pt(w.a), b: pt(w.b) })),
    openings: project.openings.map((o) => ({ ...o, offset: o.offset * factor, width: o.width * factor })),
    objects: project.objects.map((o) => ({ ...o, ...pt(o), w: o.w * factor, h: o.h * factor })),
  }
}
