import { panBy } from "@/canvas/camera"
import { hitHandle, hitTopmost, moveObject, resizeObject, rotateObject } from "@/canvas/objectGeometry"
import type { Obj, Vec2 } from "@/model/types"
import type { ToolHandler } from "../useTool"
import { TAP_SLOP_PX } from "./tapGesture"

const TOLERANCE_PX = 8

type Mode = "move" | "resize" | "rotate" | "empty"
interface Down {
  id: number
  mode: Mode
  start: Vec2
  startWorld: Vec2
  prev: Vec2
  target?: Obj
  moved: boolean
  patch?: Partial<Obj>
}

export function selectTool(): ToolHandler {
  let down: Down | null = null
  const NONE: Record<string, Partial<Obj>> = {}

  let cached: { d: Down; patch: Partial<Obj>; value: Record<string, Partial<Obj>> } | null = null

  const compute = (d: Down, world: Vec2): Partial<Obj> | undefined => {
    const o = d.target
    if (!o) return undefined
    if (d.mode === "move") return moveObject(o, { x: world.x - d.startWorld.x, y: world.y - d.startWorld.y })
    if (d.mode === "resize") return resizeObject(o, world)
    return { rotation: rotateObject(o, world) }
  }

  return {
    reset() {
      down = null
    },
    isActive: () => !!down?.moved && down.mode !== "empty",
    showsDone: () => false,
    overrides: () => {
      if (!down?.moved || !down.target || !down.patch) return NONE
      if (cached?.d !== down || cached.patch !== down.patch) cached = { d: down, patch: down.patch, value: { [down.target.id]: down.patch } }
      return cached.value
    },
    onPointer(e, ctx) {
      const { objects } = ctx.project
      if (e.type === "down") {
        const base = { id: e.pointerId, start: e.screen, startWorld: e.world, prev: e.screen, moved: false }
        const sel = ctx.actions.selection
        const selected = sel.length === 1 ? objects.find((o) => o.id === sel[0]) : undefined
        const handle = selected && hitHandle(selected, e.world, ctx.camera.zoom)
        if (selected && handle) {
          down = { ...base, mode: handle, target: selected }
          return true
        }
        const hit = hitTopmost(objects, e.world, TOLERANCE_PX / ctx.camera.zoom)
        down = hit ? { ...base, mode: "move", target: hit } : { ...base, mode: "empty" }
        return true
      }
      if (!down || down.id !== e.pointerId) return
      const d = down
      if (e.type === "move") {
        if (!d.moved && Math.hypot(e.screen.x - d.start.x, e.screen.y - d.start.y) >= TAP_SLOP_PX) d.moved = true
        if (!d.moved) return
        if (d.mode === "empty") ctx.setCamera(panBy(ctx.camera, e.screen.x - d.prev.x, e.screen.y - d.prev.y))
        else d.patch = compute(d, e.world)
        d.prev = e.screen
        return
      }
      down = null
      if (e.cancelled) return
      if (!d.moved) {
        if (d.mode === "move" && d.target) ctx.actions.select([d.target.id])
        else if (d.mode === "empty") ctx.actions.select([])
        return
      }
      if (d.target && d.patch) {
        const o = d.target
        const changed = (Object.keys(d.patch) as (keyof Obj)[]).some((k) => o[k] !== d.patch![k])
        if (changed) ctx.actions.updateObject(d.target.id, d.patch)
        ctx.actions.select([d.target.id])
      }
    },
  }
}
