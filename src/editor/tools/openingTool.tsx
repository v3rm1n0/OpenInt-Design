import { panBy } from "@/canvas/camera"
import { OpeningShape } from "@/canvas/OpeningView"
import { clampOpening, projectOnWall } from "@/model/geometry"
import type { Opening, Vec2 } from "@/model/types"
import type { ToolCtx, ToolHandler } from "../useTool"

const TOLERANCE_PX = 14
const TAP_SLOP_PX = 8
const OVERLAP_CM = 1
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)

const DEFAULTS: Record<Opening["kind"], Pick<Opening, "width" | "color" | "sillHeight">> = {
  door: { width: 90, color: "#a0724a" },
  window: { width: 120, sillHeight: 90, color: "#7ec0ee" },
  walkway: { width: 100, color: "#94a3b8" },
}

/** Opening centered on the tap, on the nearest wall within tolerance; null if none or it would overlap another. */
function candidate(kind: Opening["kind"], world: Vec2, ctx: ToolCtx): Opening | null {
  let best: { wallId: string; offset: number; dist: number } | null = null
  for (const w of ctx.project.walls) {
    const p = projectOnWall(world, w)
    const tolerance = Math.max((w.thickness || 0) / 2, TOLERANCE_PX / ctx.camera.zoom)
    if (p.dist <= tolerance && (!best || p.dist < best.dist)) best = { wallId: w.id, offset: p.offset, dist: p.dist }
  }
  if (!best) return null
  const wall = ctx.project.walls.find((w) => w.id === best!.wallId)!
  const d = DEFAULTS[kind]
  const o = clampOpening({ id: "", wallId: wall.id, kind, ...d, offset: best.offset - d.width / 2 }, wall)
  const clash = ctx.project.openings.some(
    (x) => x.wallId === wall.id && Math.min(x.offset + x.width, o.offset + o.width) - Math.max(x.offset, o.offset) > OVERLAP_CM,
  )
  return clash ? null : o
}

export function openingTool(kind: Opening["kind"]): ToolHandler {
  let hover: Vec2 | null = null
  let down: { id: number; start: Vec2; prev: Vec2; panning: boolean } | null = null

  return {
    reset() {
      hover = down = null
    },
    onPointer(e, ctx) {
      if (e.type === "down") {
        down = { id: e.pointerId, start: e.screen, prev: e.screen, panning: false }
        hover = e.world
        return true
      }
      if (e.type === "move") {
        if (!down || down.id !== e.pointerId) {
          hover = e.world
          return
        }
        if (!down.panning && dist(e.screen, down.start) >= TAP_SLOP_PX) down.panning = true
        hover = down.panning ? null : e.world
        if (down.panning) ctx.setCamera(panBy(ctx.camera, e.screen.x - down.prev.x, e.screen.y - down.prev.y))
        down.prev = e.screen
        return
      }
      const d = down
      down = null
      if (!d || d.id !== e.pointerId) return
      if (e.cancelled || d.panning) {
        hover = null
        return
      }
      hover = e.world
      const o = candidate(kind, e.world, ctx)
      if (!o) return
      const id = ctx.actions.addOpening({ ...o, id: crypto.randomUUID() })
      if (id) ctx.actions.select([id])
    },
    preview(ctx) {
      if (!hover) return null
      const o = candidate(kind, hover, ctx)
      const wall = o && ctx.project.walls.find((w) => w.id === o.wallId)
      if (!o || !wall) return null
      return (
        <g pointerEvents="none" opacity={0.55}>
          <OpeningShape opening={o} wall={wall} />
        </g>
      )
    },
  }
}
