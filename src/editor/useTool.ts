import type { ReactNode } from "react"
import type { Camera } from "@/canvas/camera"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Background, Obj, Opening, Project, Wall } from "@/model/types"
import type { useProject } from "@/store/projectStore"

export type Tool = "select" | "wall" | "door" | "window" | "walkway" | "block" | "circle" | "pane" | "label" | "calibrate" | "moveBg"

export interface ToolCtx {
  project: Project
  camera: Camera
  actions: ReturnType<typeof useProject.getState>
  setTool(t: Tool): void
  /** Lets a tool that consumed "down" still pan the view when the gesture turns into a drag. */
  setCamera(c: Camera): void
  /** Grid, angle and wall-edge snapping; endpoint snapping always stays on so rooms close. Defaults to on. */
  snap?: boolean
}

export interface ToolHandler {
  onPointer(e: ViewportPointerEvent, ctx: ToolCtx): boolean | void
  preview?(ctx: ToolCtx): ReactNode
  /** Live, uncommitted object changes to render while a gesture is in progress. */
  overrides?(): Record<string, Partial<Obj>>
  /** Live, uncommitted wall/opening changes (full replacement lists) to render during a gesture. */
  scene?(): { walls?: Wall[]; openings?: Opening[] } | undefined
  /** Live, uncommitted background while it is being dragged. */
  background?(): Background | undefined
  /** Abort transient state (tool change, Esc, "Done"). */
  reset?(): void
  /** True while a multi-step gesture is in progress. */
  isActive?(): boolean
  /** CSS cursor for the current hover/gesture state; the editor falls back to a per-tool default. */
  cursor?(ctx: ToolCtx): string | undefined
  /** Whether the "Done" button is shown; defaults to isActive. */
  showsDone?(): boolean
}

export const noopTool = (): ToolHandler => ({ onPointer: () => false })
