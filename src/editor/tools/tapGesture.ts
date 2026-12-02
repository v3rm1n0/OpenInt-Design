import { panBy } from "@/canvas/camera"
import type { Vec2 } from "@/model/types"
import type { ToolHandler } from "../useTool"

export const TAP_SLOP_PX = 8

/** Consumes every gesture: a tap calls onTap, a drag past the slop pans the camera. */
export function tapGesture(onTap: (world: Vec2, ctx: Parameters<ToolHandler["onPointer"]>[1]) => void): ToolHandler {
  let down: { id: number; start: Vec2; prev: Vec2; panning: boolean } | null = null
  return {
    reset() {
      down = null
    },
    onPointer(e, ctx) {
      if (e.type === "down") {
        down = { id: e.pointerId, start: e.screen, prev: e.screen, panning: false }
        return true
      }
      if (!down || down.id !== e.pointerId) return
      if (e.type === "move") {
        if (!down.panning && Math.hypot(e.screen.x - down.start.x, e.screen.y - down.start.y) >= TAP_SLOP_PX) down.panning = true
        if (down.panning) ctx.setCamera(panBy(ctx.camera, e.screen.x - down.prev.x, e.screen.y - down.prev.y))
        down.prev = e.screen
        return
      }
      const d = down
      down = null
      if (!e.cancelled && !d.panning) onTap(e.world, ctx)
    },
  }
}
