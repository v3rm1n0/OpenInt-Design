import { hitTopmost } from "@/canvas/objectGeometry"
import type { ToolHandler } from "../useTool"
import { tapGesture } from "./tapGesture"

const TOLERANCE_PX = 8

export function labelTool(): ToolHandler {
  return tapGesture((world, ctx) => {
    const hit = hitTopmost(ctx.project.objects, world, TOLERANCE_PX / ctx.camera.zoom)
    if (!hit) return
    ctx.actions.select([hit.id])
    ctx.setTool("select")
  })
}
