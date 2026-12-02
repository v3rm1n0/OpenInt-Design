import type { ReactNode } from "react"
import type { Camera } from "@/canvas/camera"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Obj, Project } from "@/model/types"
import type { useProject } from "@/store/projectStore"

export type Tool = "select" | "wall" | "door" | "window" | "walkway" | "block" | "circle" | "label" | "measure"

export interface ToolCtx {
  project: Project
  camera: Camera
  actions: ReturnType<typeof useProject.getState>
  setTool(t: Tool): void
  /** Lets a tool that consumed "down" still pan the view when the gesture turns into a drag. */
  setCamera(c: Camera): void
}

export interface ToolHandler {
  onPointer(e: ViewportPointerEvent, ctx: ToolCtx): boolean | void
  preview?(ctx: ToolCtx): ReactNode
  /** Live, uncommitted object changes to render while a gesture is in progress. */
  overrides?(): Record<string, Partial<Obj>>
  /** Abort transient state (tool change, Esc, "Done"). */
  reset?(): void
  /** True while a multi-step gesture is in progress. */
  isActive?(): boolean
  /** Whether the "Done" button is shown; defaults to isActive. */
  showsDone?(): boolean
}

export const noopTool = (): ToolHandler => ({ onPointer: () => false })
