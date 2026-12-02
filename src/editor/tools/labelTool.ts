import { hitTopmost } from "@/canvas/objectGeometry"
import type { ToolHandler } from "../useTool"
import { useEditorUi } from "../editorUi"
import { hitWalls, OBJECT_TOLERANCE_PX } from "./hitTest"
import { tapGesture } from "./tapGesture"

export function labelTool(): ToolHandler {
  return tapGesture((world, ctx) => {
    const { zoom } = ctx.camera
    const target =
      hitTopmost(ctx.project.objects, world, OBJECT_TOLERANCE_PX / zoom) ?? hitWalls(ctx.project.walls, world, zoom)
    if (!target) return
    ctx.actions.select([target.id])
    useEditorUi.getState().requestLabelFocus()
    ctx.setTool("select")
  })
}
