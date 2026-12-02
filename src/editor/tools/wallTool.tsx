import { panBy } from "@/canvas/camera"
import { DimensionLabel } from "@/canvas/DimensionLabel"
import { isValidWall, snapPoint } from "@/model/geometry"
import type { Vec2 } from "@/model/types"
import type { ToolCtx, ToolHandler } from "../useTool"

const SNAP_PX = 14
const TAP_SLOP_PX = 8
const GRID_CM = 10
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * Touch-first chain drawing. The handler consumes "down" (return true) so it receives
 * the matching "up", but a drag beyond TAP_SLOP_PX is treated as a pan: the handler pans
 * the camera itself through ctx.setCamera and places nothing. A point is placed on "up".
 * Returning false on "down" would hand the whole gesture to the viewport and the tool
 * would never see "up", so taps could not be told apart from drags.
 */
export function wallTool(): ToolHandler {
  let first: Vec2 | null = null
  let last: Vec2 | null = null
  let segments = 0
  let hover: Vec2 | null = null
  let down: { id: number; start: Vec2; prev: Vec2; panning: boolean } | null = null

  const reset = () => {
    first = last = hover = down = null
    segments = 0
  }

  const snap = (raw: Vec2, ctx: ToolCtx) =>
    snapPoint(raw, {
      grid: ctx.snap === false ? 0 : GRID_CM,
      walls: ctx.project.walls,
      threshold: SNAP_PX / ctx.camera.zoom,
      from: last ?? undefined,
      angleSnap: ctx.snap === false ? 0 : 15,
      edgeSnap: ctx.snap !== false,
    })

  const addUnique = (a: Vec2, b: Vec2, ctx: ToolCtx) => {
    const same = (p: Vec2, q: Vec2) => dist(p, q) < 1
    const dup = ctx.project.walls.some((w) => (same(w.a, a) && same(w.b, b)) || (same(w.a, b) && same(w.b, a)))
    if (!dup) ctx.actions.addWall(a, b)
  }

  const place = (raw: Vec2, ctx: ToolCtx) => {
    const threshold = SNAP_PX / ctx.camera.zoom
    if (!first || !last) {
      first = last = snap(raw, ctx)
      return
    }
    if (dist(raw, last) <= threshold) return reset()
    if (dist(raw, first) <= threshold) {
      if (segments >= 2) addUnique(last, first, ctx)
      return reset()
    }
    const p = snap(raw, ctx)
    if (!isValidWall(last, p)) return reset()
    addUnique(last, p, ctx)
    segments++
    last = p
  }

  return {
    reset,
    isActive: () => last !== null,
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
      place(e.world, ctx)
    },
    preview(ctx) {
      if (!last || !hover) return null
      const p = snap(hover, ctx)
      if (!isValidWall(last, p)) return null
      return (
        <g pointerEvents="none">
          <line
            x1={last.x}
            y1={last.y}
            x2={p.x}
            y2={p.y}
            stroke="var(--primary)"
            strokeWidth={2}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={last.x} cy={last.y} r={4 / ctx.camera.zoom} fill="var(--primary)" />
          <DimensionLabel a={last} b={p} unit={ctx.project.unit} zoom={ctx.camera.zoom} />
        </g>
      )
    },
  }
}
