import { GRID, snapObjectToWallFaces } from "@/canvas/objectGeometry"
import { snapPoint } from "@/model/geometry"
import type { Obj } from "@/model/types"
import type { ToolHandler } from "../useTool"
import { tapGesture } from "./tapGesture"

export const OBJECT_PALETTE = ["#d6b88a", "#9cc5a1", "#a5b8d8", "#e0a8a0", "#c9b6d9"]

const SNAP_PX = 12

const DEFAULT_SIZE: Record<Obj["kind"], { w: number; h: number }> = {
  block: { w: 100, h: 60 },
  circle: { w: 60, h: 60 },
}

export function objectTool(kind: Obj["kind"]): ToolHandler {
  return tapGesture((world, ctx) => {
    const snapOn = ctx.snap !== false
    const at = snapPoint(world, { grid: snapOn ? GRID : 0, walls: [], threshold: 0 })
    const size = DEFAULT_SIZE[kind]
    const { x, y } = snapOn ? snapObjectToWallFaces({ kind, ...at, ...size, rotation: 0 }, ctx.project.walls, SNAP_PX / ctx.camera.zoom) : at
    const id = crypto.randomUUID()
    const color = OBJECT_PALETTE[ctx.project.objects.length % OBJECT_PALETTE.length]
    ctx.actions.addObject({ id, kind, x, y, ...size, rotation: 0, color })
    ctx.actions.select([id])
    ctx.setTool("select")
  })
}
