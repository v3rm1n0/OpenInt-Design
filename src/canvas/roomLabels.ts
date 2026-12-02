import { findRooms } from "@/model/geometry"
import type { Vec2, Wall } from "@/model/types"

export interface RoomLabel {
  key: string
  at: Vec2
  area: number
}

function inside(pts: Vec2[], p: Vec2): boolean {
  let in_ = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) in_ = !in_
  }
  return in_
}

/** Midpoint of the longest stretch of the horizontal line `y` that lies inside the polygon. */
function scanlineMid(pts: Vec2[], y: number): Vec2 | null {
  const xs: number[] = []
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
  }
  xs.sort((m, n) => m - n)
  let best: Vec2 | null = null
  let len = -1
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1] - xs[i] > len) {
      len = xs[i + 1] - xs[i]
      best = { x: (xs[i] + xs[i + 1]) / 2, y }
    }
  }
  return best
}

/** A point inside the room: its centroid when that lies inside, otherwise the middle of a scanline. */
function labelPoint(pts: Vec2[]): Vec2 | null {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    const cross = p.x * q.y - q.x * p.y
    a += cross
    cx += (p.x + q.x) * cross
    cy += (p.y + q.y) * cross
  }
  if (Math.abs(a) < 1e-6) return null
  const c = { x: cx / (3 * a), y: cy / (3 * a) }
  if (inside(pts, c)) return c
  const ys = pts.map((p) => p.y)
  return scanlineMid(pts, c.y) ?? scanlineMid(pts, (Math.min(...ys) + Math.max(...ys)) / 2)
}

export function roomLabels(walls: Wall[]): RoomLabel[] {
  const out: RoomLabel[] = []
  for (const r of findRooms(walls)) {
    const at = labelPoint(r.polygon)
    if (at) out.push({ key: [...r.wallIds].sort().join("|"), at, area: r.area })
  }
  return out
}
