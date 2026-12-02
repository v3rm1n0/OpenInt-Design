import type { Vec2 } from "@/model/types"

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
