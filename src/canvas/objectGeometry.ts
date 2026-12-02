import type { Obj, Vec2, Wall } from "@/model/types"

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

const WALL_FALLBACK_THICKNESS = 15
type Box = Pick<Obj, "x" | "y" | "w" | "h" | "rotation" | "kind">

/** Half-extent of the object's outline projected on a unit direction. */
function extentAlong(o: Box, dir: Vec2): number {
  const a = o.rotation * RAD
  const px = dir.x * Math.cos(a) + dir.y * Math.sin(a)
  const py = -dir.x * Math.sin(a) + dir.y * Math.cos(a)
  if (o.kind === "circle") return Math.hypot((o.w / 2) * px, (o.h / 2) * py)
  return (o.w / 2) * Math.abs(px) + (o.h / 2) * Math.abs(py)
}

function wallFrame(w: Wall) {
  const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)
  if (len < 1e-6) return null
  const u = { x: (w.b.x - w.a.x) / len, y: (w.b.y - w.a.y) / len }
  return { len, u, n: { x: -u.y, y: u.x }, half: (w.thickness || WALL_FALLBACK_THICKNESS) / 2 }
}

/**
 * Slides the object so its outline sits flush against a nearby wall face (not the centreline)
 * when it is within `threshold` cm of touching or overlapping it. Up to two non-parallel walls
 * apply, so furniture also settles into corners.
 */
export function snapObjectToWallFaces(o: Box, walls: Wall[], threshold: number): Vec2 {
  let c: Vec2 = { x: o.x, y: o.y }
  const applied = new Set<string>()
  const dirs: Vec2[] = []
  for (let pass = 0; pass < 2; pass++) {
    let best: { id: string; shift: Vec2; gap: number; u: Vec2 } | null = null
    for (const w of walls) {
      if (applied.has(w.id)) continue
      const f = wallFrame(w)
      if (!f || dirs.some((v) => Math.abs(v.x * f.u.x + v.y * f.u.y) > 0.999)) continue
      const rel = { x: c.x - w.a.x, y: c.y - w.a.y }
      const along = rel.x * f.u.x + rel.y * f.u.y
      const d = rel.x * f.n.x + rel.y * f.n.y
      const box = { ...o, x: c.x, y: c.y }
      const eu = extentAlong(box, f.u)
      if (along < -eu || along > f.len + eu) continue
      const s = d >= 0 ? 1 : -1
      const gap = Math.abs(d) - (f.half + extentAlong(box, f.n))
      if (Math.abs(gap) > threshold) continue
      if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { id: w.id, shift: { x: -s * gap * f.n.x, y: -s * gap * f.n.y }, gap, u: f.u }
    }
    if (!best) break
    c = { x: c.x + best.shift.x, y: c.y + best.shift.y }
    applied.add(best.id)
    dirs.push(best.u)
  }
  return c
}

/** Moves a point onto the nearest wall face (centreline +/- half thickness) when within `threshold`. */
export function snapPointToWallFaces(p: Vec2, walls: Wall[], threshold: number): Vec2 | null {
  let best: { shift: Vec2; gap: number } | null = null
  for (const w of walls) {
    const f = wallFrame(w)
    if (!f) continue
    const rel = { x: p.x - w.a.x, y: p.y - w.a.y }
    const along = rel.x * f.u.x + rel.y * f.u.y
    if (along < -threshold || along > f.len + threshold) continue
    const d = rel.x * f.n.x + rel.y * f.n.y
    const s = d >= 0 ? 1 : -1
    const gap = Math.abs(d) - f.half
    if (Math.abs(gap) > threshold) continue
    if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { shift: { x: -s * gap * f.n.x, y: -s * gap * f.n.y }, gap }
  }
  return best ? { x: p.x + best.shift.x, y: p.y + best.shift.y } : null
}

/** Per axis: a wall-face snap wins over the grid, otherwise the grid value is used. */
const pickAxis = (raw: number, flushed: number, gridded: number) => (Math.abs(flushed - raw) > 1e-9 ? flushed : gridded)

/**
 * Flush snapping is judged from the pointer position, not the grid-rounded one: rounding to the
 * grid can move the object further from the wall than the (screen-sized) threshold, which made
 * snapping fail when zoomed in.
 */
export function moveObjectSnapped(o: Obj, delta: Vec2, walls: Wall[], threshold: number, grid = GRID): Pick<Obj, "x" | "y"> {
  const raw = { x: o.x + delta.x, y: o.y + delta.y }
  const gridded = moveObject(o, delta, grid)
  const flushed = snapObjectToWallFaces({ ...o, ...raw }, walls, threshold)
  return { x: pickAxis(raw.x, flushed.x, gridded.x), y: pickAxis(raw.y, flushed.y, gridded.y) }
}

/** Grid-snaps the dragged corner, but pulls it flush onto a wall face when the pointer is near one. */
export function resizeObjectSnapped(o: Obj, p: Vec2, walls: Wall[], threshold: number, grid = GRID): Pick<Obj, "x" | "y" | "w" | "h"> {
  const r = resizeObject(o, p, grid)
  const flush = snapPointToWallFaces(p, walls, threshold)
  if (!flush) return r
  const gridded = worldHandles({ ...o, ...r }, 1).resize
  return resizeObject(o, { x: pickAxis(p.x, flush.x, gridded.x), y: pickAxis(p.y, flush.y, gridded.y) }, 0)
}

/** Grid-snapped placement that still lands flush against a nearby wall face. */
export function placeObjectSnapped(o: Box, walls: Wall[], threshold: number, grid = GRID): Vec2 {
  const flushed = snapObjectToWallFaces(o, walls, threshold)
  return { x: pickAxis(o.x, flushed.x, snap(o.x, grid)), y: pickAxis(o.y, flushed.y, snap(o.y, grid)) }
}

export function resizeCursor(rotation: number): string {
  const a = (((rotation + 45) % 180) + 180) % 180
  if (a < 22.5 || a >= 157.5) return "ew-resize"
  if (a < 67.5) return "nwse-resize"
  if (a < 112.5) return "ns-resize"
  return "nesw-resize"
}
