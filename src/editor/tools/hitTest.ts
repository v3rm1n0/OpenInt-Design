import { hitTopmost } from "@/canvas/objectGeometry"
import { projectOnWall, wallLength } from "@/model/geometry"
import type { Opening, Project, Vec2, Wall } from "@/model/types"

export const OBJECT_TOLERANCE_PX = 8
export const THIN_TOLERANCE_PX = 10
const FALLBACK_THICKNESS = 15

export type Hit = { kind: "object" | "opening" | "wall"; id: string }

export function hitWall(w: Wall, p: Vec2, zoom: number): boolean {
  const reach = Math.max((w.thickness || FALLBACK_THICKNESS) / 2, THIN_TOLERANCE_PX / zoom)
  return projectOnWall(p, w).dist <= reach
}

/** Inside the opening's rectangle in the wall's local frame (width x wall thickness), grown by the tolerance. */
export function hitOpening(o: Opening, w: Wall, p: Vec2, zoom: number): boolean {
  const len = wallLength(w)
  if (len === 0) return false
  const tol = THIN_TOLERANCE_PX / zoom
  const ux = (w.b.x - w.a.x) / len
  const uy = (w.b.y - w.a.y) / len
  const dx = p.x - w.a.x
  const dy = p.y - w.a.y
  const along = dx * ux + dy * uy
  const across = -dx * uy + dy * ux
  return (
    along >= o.offset - tol &&
    along <= o.offset + o.width + tol &&
    Math.abs(across) <= (w.thickness || FALLBACK_THICKNESS) / 2 + tol
  )
}

export function hitOpenings(project: Project, p: Vec2, zoom: number): Opening | undefined {
  for (let i = project.openings.length - 1; i >= 0; i--) {
    const o = project.openings[i]
    const w = project.walls.find((x) => x.id === o.wallId)
    if (w && hitOpening(o, w, p, zoom)) return o
  }
  return undefined
}

export function hitWalls(walls: Wall[], p: Vec2, zoom: number): Wall | undefined {
  for (let i = walls.length - 1; i >= 0; i--) if (hitWall(walls[i], p, zoom)) return walls[i]
  return undefined
}

/** Objects first, then openings, then walls; later entries are drawn on top so they win. */
export function hitScene(project: Project, p: Vec2, zoom: number): Hit | undefined {
  const tol = OBJECT_TOLERANCE_PX / zoom
  const o = hitTopmost(project.objects.filter((x) => x.kind !== "pane"), p, tol)
  if (o) return { kind: "object", id: o.id }
  const op = hitOpenings(project, p, zoom)
  if (op) return { kind: "opening", id: op.id }
  const w = hitWalls(project.walls, p, zoom)
  if (w) return { kind: "wall", id: w.id }
  // Panes lie on the ground beneath everything else, so they only catch what nothing above them did.
  const pane = hitTopmost(project.objects.filter((x) => x.kind === "pane"), p, tol)
  return pane ? { kind: "object", id: pane.id } : undefined
}
