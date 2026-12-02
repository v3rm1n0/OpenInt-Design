import { beforeEach, describe, expect, it } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Background, Project, Vec2 } from "@/model/types"
import { useProject } from "@/store/projectStore"
import type { ToolCtx } from "../useTool"
import { backgroundMoveTool } from "./backgroundMoveTool"

const bg = (locked = false): Background => ({ image: "data:image/png;base64,AA", pxPerCm: 1, x: 10, y: 20, opacity: 0.5, locked })
const load = (b: Background) =>
  useProject.getState().load({ version: 1, id: "p", name: "P", unit: "cm", background: b, walls: [], openings: [], objects: [] } as Project)
const ctx = (): ToolCtx => ({
  project: useProject.getState().project!,
  camera: { x: 0, y: 0, zoom: 1 },
  actions: useProject.getState(),
  setTool: () => {},
  setCamera: () => {},
})
const ev = (type: ViewportPointerEvent["type"], p: Vec2, extra: Partial<ViewportPointerEvent> = {}): ViewportPointerEvent => ({ type, world: p, screen: p, pointerId: 1, ...extra })

describe("backgroundMoveTool", () => {
  beforeEach(() => load(bg()))

  it("drags live, then commits one history step on up", () => {
    const h = backgroundMoveTool()
    expect(h.onPointer(ev("down", { x: 100, y: 100 }), ctx())).toBe(true)
    h.onPointer(ev("move", { x: 150, y: 130 }), ctx())
    expect(h.background?.()).toMatchObject({ x: 60, y: 50 })
    expect(useProject.getState().past).toHaveLength(0)
    h.onPointer(ev("up", { x: 150, y: 130 }), ctx())
    expect(useProject.getState().project!.background).toMatchObject({ x: 60, y: 50 })
    expect(useProject.getState().past).toHaveLength(1)
    expect(h.background?.()).toBeUndefined()
  })

  it("does nothing for a locked background or a cancelled gesture", () => {
    load(bg(true))
    const h = backgroundMoveTool()
    h.onPointer(ev("down", { x: 0, y: 0 }), ctx())
    h.onPointer(ev("move", { x: 50, y: 50 }), ctx())
    h.onPointer(ev("up", { x: 50, y: 50 }), ctx())
    expect(useProject.getState().past).toHaveLength(0)

    load(bg())
    h.onPointer(ev("down", { x: 0, y: 0 }), ctx())
    h.onPointer(ev("move", { x: 50, y: 50 }), ctx())
    h.onPointer(ev("up", { x: 50, y: 50 }, { cancelled: true }), ctx())
    expect(useProject.getState().past).toHaveLength(0)
  })
})
