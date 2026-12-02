import type { Obj, Vec2 } from "@/model/types"

export const GRID = 10
export const MIN_SIZE = 10
export const ROTATE_STEP = 15
export const HANDLE_HIT_PX = 44
export const HANDLE_VISUAL_PX = 12
export const ROTATE_OFFSET_PX = 32

const RAD = Math.PI / 180
const snap = (v: number, grid = GRID) => (grid > 0 ? Math.round(v / grid) * grid : v)

const rotate = (v: Vec2, deg: number): Vec2 => {
  const c = Math.cos(deg * RAD)
  const s = Math.sin(deg * RAD)
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }
}

/** World point expressed in the object's unrotated frame, origin at its center. */
export const toLocal = (o: Obj, p: Vec2): Vec2 => rotate({ x: p.x - o.x, y: p.y - o.y }, -o.rotation)

export function hitObject(o: Obj, p: Vec2, tol: number): boolean {
  const l = toLocal(o, p)
  const hw = o.w / 2 + tol
  const hh = o.h / 2 + tol
  if (o.kind === "circle") return (l.x / hw) ** 2 + (l.y / hh) ** 2 <= 1
  return Math.abs(l.x) <= hw && Math.abs(l.y) <= hh
}

/** Later objects are drawn on top, so they win. */
export function hitTopmost(objects: Obj[], p: Vec2, tol: number): Obj | undefined {
  for (let i = objects.length - 1; i >= 0; i--) if (hitObject(objects[i], p, tol)) return objects[i]
  return undefined
}

export function localHandles(o: Obj, zoom: number): { resize: Vec2; rotate: Vec2 } {
  return { resize: { x: o.w / 2, y: o.h / 2 }, rotate: { x: 0, y: -o.h / 2 - ROTATE_OFFSET_PX / zoom } }
}

export function worldHandles(o: Obj, zoom: number): { resize: Vec2; rotate: Vec2 } {
  const h = localHandles(o, zoom)
  const toWorld = (v: Vec2): Vec2 => {
    const r = rotate(v, o.rotation)
    return { x: o.x + r.x, y: o.y + r.y }
  }
  return { resize: toWorld(h.resize), rotate: toWorld(h.rotate) }
}

export function hitHandle(o: Obj, p: Vec2, zoom: number): "resize" | "rotate" | null {
  const h = worldHandles(o, zoom)
  const r = HANDLE_HIT_PX / 2 / zoom
  const d = (a: Vec2) => Math.hypot(a.x - p.x, a.y - p.y)
  const dr = d(h.resize)
  const dt = d(h.rotate)
  if (dr <= r && (dr <= dt || dt > r)) return "resize"
  return dt <= r ? "rotate" : null
}

export const moveObject = (o: Obj, delta: Vec2, grid = GRID): Pick<Obj, "x" | "y"> => ({
  x: snap(o.x + delta.x, grid),
  y: snap(o.y + delta.y, grid),
})

/** Drags the bottom-right corner; the opposite corner stays fixed in world space. */
export function resizeObject(o: Obj, p: Vec2, grid = GRID): Pick<Obj, "x" | "y" | "w" | "h"> {
  const l = toLocal(o, p)
  let w = Math.max(MIN_SIZE, snap(l.x + o.w / 2, grid))
  let h = Math.max(MIN_SIZE, snap(l.y + o.h / 2, grid))
  if (o.kind === "circle") w = h = Math.max(w, h)
  // New centre = fixed corner + R(w/2, h/2), with the fixed corner at c + R(-w0/2, -h0/2).
  const shift = rotate({ x: (w - o.w) / 2, y: (h - o.h) / 2 }, o.rotation)
  return { x: o.x + shift.x, y: o.y + shift.y, w, h }
}

export function rotateObject(o: Obj, p: Vec2, step = ROTATE_STEP): number {
  const deg = Math.atan2(p.y - o.y, p.x - o.x) / RAD + 90
  return ((Math.round(deg / step) * step) % 360 + 360) % 360
}
