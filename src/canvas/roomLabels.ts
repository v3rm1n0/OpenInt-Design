import { findRooms } from "@/model/geometry"
import type { Vec2, Wall } from "@/model/types"

export interface RoomLabel {
  key: string
  at: Vec2
  area: number
}

const TOL = 1

const near = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y) <= TOL

/** Walks the walls end to end; null when they don't form a single closed loop. */
function loop(walls: Wall[]): Vec2[] | null {
  if (walls.length < 3) return null
  const rest = walls.slice(1)
  const pts: Vec2[] = [walls[0].a, walls[0].b]
  while (rest.length) {
    const tail = pts[pts.length - 1]
    const i = rest.findIndex((w) => near(w.a, tail) || near(w.b, tail))
    if (i < 0) return null
    const [w] = rest.splice(i, 1)
    pts.push(near(w.a, tail) ? w.b : w.a)
  }
  return near(pts[0], pts[pts.length - 1]) ? pts.slice(0, -1) : null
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

/** A point inside the room: its centroid when that lies inside, otherwise the middle of a scanline. Null if the walls don't close a simple loop. */
function labelPoint(walls: Wall[]): Vec2 | null {
  const pts = loop(walls)
  if (!pts) return null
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
  const byId = new Map(walls.map((w) => [w.id, w]))
  const out: RoomLabel[] = []
  for (const r of findRooms(walls)) {
    const at = labelPoint(r.wallIds.map((id) => byId.get(id)!).filter(Boolean))
    if (at) out.push({ key: [...r.wallIds].sort().join("|"), at, area: r.area })
  }
  return out
}
