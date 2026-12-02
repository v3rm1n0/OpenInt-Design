import type { Background, Vec2 } from "@/model/types"
import type { ToolHandler } from "../useTool"

/** Drags an unlocked background; only active while the Plan panel's "Move plan" toggle is on. */
export function backgroundMoveTool(): ToolHandler {
  let drag: { id: number; start: Vec2; from: Background; live: Background } | null = null

  return {
    reset: () => {
      drag = null
    },
    isActive: () => drag !== null,
    showsDone: () => false,
    background: () => drag?.live,
    onPointer(e, ctx) {
      const bg = ctx.project.background
      if (e.type === "down") {
        if (!bg || bg.locked) return false
        drag = { id: e.pointerId, start: e.world, from: bg, live: bg }
        return true
      }
      if (!drag || drag.id !== e.pointerId) return
      if (e.type === "move") {
        drag.live = { ...drag.from, x: drag.from.x + e.world.x - drag.start.x, y: drag.from.y + e.world.y - drag.start.y }
        return
      }
      const d = drag
      drag = null
      if (e.cancelled) return
      if (d.live.x !== d.from.x || d.live.y !== d.from.y) ctx.actions.setBackground(d.live)
    },
  }
}
