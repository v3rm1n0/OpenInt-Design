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

function centroid(walls: Wall[]): Vec2 {
  const pts = loop(walls)
  if (pts) {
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
    if (Math.abs(a) > 1e-6) return { x: cx / (3 * a), y: cy / (3 * a) }
  }
  const ends = walls.flatMap((w) => [w.a, w.b])
  return { x: ends.reduce((s, p) => s + p.x, 0) / ends.length, y: ends.reduce((s, p) => s + p.y, 0) / ends.length }
}

export function roomLabels(walls: Wall[]): RoomLabel[] {
  const byId = new Map(walls.map((w) => [w.id, w]))
  return findRooms(walls).map((r) => ({
    key: [...r.wallIds].sort().join("|"),
    at: centroid(r.wallIds.map((id) => byId.get(id)!).filter(Boolean)),
    area: r.area,
  }))
}
