import type { Project, Vec2 } from "@/model/types"

/** x,y: world point (cm) at the screen origin. zoom: pixels per world cm. */
export interface Camera {
  x: number
  y: number
  zoom: number
}

export const MIN_ZOOM = 0.05
export const MAX_ZOOM = 20

export function screenToWorld(c: Camera, p: Vec2): Vec2 {
  return { x: p.x / c.zoom + c.x, y: p.y / c.zoom + c.y }
}

export function worldToScreen(c: Camera, p: Vec2): Vec2 {
  return { x: (p.x - c.x) * c.zoom, y: (p.y - c.y) * c.zoom }
}

export function zoomAt(c: Camera, screenPt: Vec2, factor: number): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.zoom * factor))
  const w = screenToWorld(c, screenPt)
  return { zoom, x: w.x - screenPt.x / zoom, y: w.y - screenPt.y / zoom }
}

export function panBy(c: Camera, dxScreen: number, dyScreen: number): Camera {
  return { ...c, x: c.x - dxScreen / c.zoom, y: c.y - dyScreen / c.zoom }
}

export interface Size {
  w: number
  h: number
}

/** After the viewport resizes, keep the world point at its centre where it was; zoom is left alone. */
export function recenterOnResize(c: Camera, from: Size, to: Size): Camera {
  if (from.w <= 0 || from.h <= 0 || to.w <= 0 || to.h <= 0) return c
  return { ...c, x: c.x + (from.w - to.w) / 2 / c.zoom, y: c.y + (from.h - to.h) / 2 / c.zoom }
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Camera that centres `box` in a viewport of `size`, leaving `padding` (fraction) free. */
export function fitBounds(box: Box, size: Size, padding = 0.08): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (Math.min(size.w / box.w, size.h / box.h)) * (1 - padding)))
  return { zoom, x: box.x + box.w / 2 - size.w / 2 / zoom, y: box.y + box.h / 2 - size.h / 2 / zoom }
}

const FALLBACK_THICKNESS = 15
const EMPTY_VISIBLE_CM = 1000

/** World bounds (cm) of everything drawn; the background counts only when `bgSize` (image px) is given. */
export function projectBounds(project: Project, bgSize?: { w: number; h: number }): Box | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const grow = (x0: number, y0: number, x1: number, y1: number) => {
    minX = Math.min(minX, x0)
    minY = Math.min(minY, y0)
    maxX = Math.max(maxX, x1)
    maxY = Math.max(maxY, y1)
  }
  for (const w of project.walls) {
    const r = (w.thickness || FALLBACK_THICKNESS) / 2
    grow(Math.min(w.a.x, w.b.x) - r, Math.min(w.a.y, w.b.y) - r, Math.max(w.a.x, w.b.x) + r, Math.max(w.a.y, w.b.y) + r)
  }
  for (const o of project.objects) {
    const t = (o.rotation * Math.PI) / 180
    const c = Math.abs(Math.cos(t))
    const s = Math.abs(Math.sin(t))
    const hw = o.w / 2
    const hh = o.h / 2
    const hx = o.kind === "circle" ? Math.hypot(hw * c, hh * s) : hw * c + hh * s
    const hy = o.kind === "circle" ? Math.hypot(hw * s, hh * c) : hw * s + hh * c
    grow(o.x - hx, o.y - hy, o.x + hx, o.y + hy)
  }
  const bg = project.background
  if (bg && bgSize) grow(bg.x, bg.y, bg.x + bgSize.w / bg.pxPerCm, bg.y + bgSize.h / bg.pxPerCm)
  if (!Number.isFinite(minX)) return null
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

/** Camera that centres the project's content in the viewport with `paddingPx` free on every side. */
export function fitCamera(
  project: Project,
  viewport: { width: number; height: number },
  paddingPx = 32,
  bgSize?: { w: number; h: number },
): Camera {
  const vw = Math.max(1, viewport.width || 0)
  const vh = Math.max(1, viewport.height || 0)
  const clamp = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))
  const box = projectBounds(project, bgSize)
  if (!box) {
    const zoom = clamp(Math.min(vw, vh) / EMPTY_VISIBLE_CM)
    return { zoom, x: -vw / 2 / zoom, y: -vh / 2 / zoom }
  }
  const availW = Math.max(1, vw - 2 * paddingPx)
  const availH = Math.max(1, vh - 2 * paddingPx)
  const zoom = clamp(Math.min(availW / Math.max(box.w, 1e-6), availH / Math.max(box.h, 1e-6)))
  return { zoom, x: box.x + box.w / 2 - vw / 2 / zoom, y: box.y + box.h / 2 - vh / 2 / zoom }
}
