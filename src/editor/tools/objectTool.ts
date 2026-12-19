import { GRID, placeObjectSnapped } from "@/canvas/objectGeometry"
import type { Obj } from "@/model/types"
import type { ToolHandler } from "../useTool"
import { tapGesture } from "./tapGesture"

export const OBJECT_PALETTE = ["#d6b88a", "#9cc5a1", "#a5b8d8", "#e0a8a0", "#c9b6d9"]

const SNAP_PX = 12
const PANE_COLOR = "#cbd5e1"

const DEFAULT_SIZE: Record<Obj["kind"], { w: number; h: number }> = {
  block: { w: 100, h: 60 },
  circle: { w: 60, h: 60 },
  pane: { w: 200, h: 200 },
}

export function objectTool(kind: Obj["kind"]): ToolHandler {
  return tapGesture((world, ctx) => {
    const snapOn = ctx.snap !== false
    const size = DEFAULT_SIZE[kind]
    const { x, y } = snapOn ? placeObjectSnapped({ kind, ...world, ...size, rotation: 0 }, ctx.project.walls, SNAP_PX / ctx.camera.zoom, GRID) : world
    const id = crypto.randomUUID()
    const color = kind === "pane" ? PANE_COLOR : OBJECT_PALETTE[ctx.project.objects.length % OBJECT_PALETTE.length]
    ctx.actions.addObject({ id, kind, x, y, ...size, rotation: 0, color })
    ctx.actions.select([id])
    ctx.setTool("select")
  })
}
