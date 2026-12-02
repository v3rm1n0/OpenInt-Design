import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Obj, Project, Vec2 } from "@/model/types"
import { useProject } from "@/store/projectStore"
import type { Tool, ToolCtx, ToolHandler } from "../useTool"
import { labelTool } from "./labelTool"
import { objectTool } from "./objectTool"
import { selectTool } from "./selectTool"

const empty = (): Project => ({ version: 1, id: "p", name: "P", unit: "cm", walls: [], openings: [], objects: [] })
let tools: Tool[] = []
const setCamera = vi.fn()

const ctx = (zoom = 1): ToolCtx => ({
  project: useProject.getState().project!,
  camera: { x: 0, y: 0, zoom },
  actions: useProject.getState(),
  setTool: (t) => tools.push(t),
  setCamera,
})

const ev = (type: ViewportPointerEvent["type"], p: Vec2, extra: Partial<ViewportPointerEvent> = {}): ViewportPointerEvent => ({
  type,
  world: p,
  screen: p,
  pointerId: 1,
  ...extra,
})
const tap = (h: ToolHandler, p: Vec2) => {
  h.onPointer(ev("down", p), ctx())
  h.onPointer(ev("up", p), ctx())
}
const drag = (h: ToolHandler, from: Vec2, to: Vec2) => {
  h.onPointer(ev("down", from), ctx())
  h.onPointer(ev("move", { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }), ctx())
  h.onPointer(ev("move", to), ctx())
  h.onPointer(ev("up", to), ctx())
}
const objects = () => useProject.getState().project!.objects
const selection = () => useProject.getState().selection
const obj = (p: Partial<Obj> = {}): Obj => ({ id: "o1", kind: "block", x: 200, y: 200, w: 100, h: 60, rotation: 0, color: "#ccc", ...p })

beforeEach(() => {
  useProject.getState().load(empty())
  tools = []
  setCamera.mockClear()
})

describe("objectTool", () => {
  it("tap adds a snapped 100x60 block, selects it and switches to select", () => {
    tap(objectTool("block"), { x: 203, y: 197 })
    expect(objects()).toHaveLength(1)
    expect(objects()[0]).toMatchObject({ kind: "block", x: 200, y: 200, w: 100, h: 60, rotation: 0 })
    expect(selection()).toEqual([objects()[0].id])
    expect(tools).toEqual(["select"])
  })

  it("places a 60 diameter circle", () => {
    tap(objectTool("circle"), { x: 50, y: 50 })
    expect(objects()[0]).toMatchObject({ kind: "circle", w: 60, h: 60 })
  })

  it("a drag pans instead of placing", () => {
    drag(objectTool("block"), { x: 0, y: 0 }, { x: 40, y: 0 })
    expect(objects()).toHaveLength(0)
    expect(setCamera).toHaveBeenCalled()
  })
})

describe("selectTool", () => {
  it("tap selects the topmost object and tap on empty clears", () => {
    useProject.getState().addObject(obj({ id: "a" }))
    useProject.getState().addObject(obj({ id: "b" }))
    const t = selectTool()
    tap(t, { x: 200, y: 200 })
    expect(selection()).toEqual(["b"])
    tap(t, { x: 600, y: 600 })
    expect(selection()).toEqual([])
  })

  it("dragging an object by (50,0) is one undo step", () => {
    useProject.getState().addObject(obj())
    useProject.getState().select(["o1"])
    const before = useProject.getState().past.length
    const t = selectTool()
    t.onPointer(ev("down", { x: 200, y: 200 }), ctx())
    t.onPointer(ev("move", { x: 230, y: 200 }), ctx())
    expect(t.overrides?.().o1).toMatchObject({ x: 230 })
    expect(useProject.getState().past.length).toBe(before)
    t.onPointer(ev("move", { x: 250, y: 200 }), ctx())
    t.onPointer(ev("up", { x: 250, y: 200 }), ctx())
    expect(objects()[0].x).toBe(250)
    expect(useProject.getState().past.length).toBe(before + 1)
    expect(t.overrides?.() ?? {}).toEqual({})
  })

  it("cancelled up aborts the drag", () => {
    useProject.getState().addObject(obj())
    const t = selectTool()
    t.onPointer(ev("down", { x: 200, y: 200 }), ctx())
    t.onPointer(ev("move", { x: 260, y: 200 }), ctx())
    t.onPointer(ev("up", { x: 260, y: 200 }, { cancelled: true }), ctx())
    expect(objects()[0].x).toBe(200)
  })

  it("dragging empty space pans the camera", () => {
    selectTool().onPointer(ev("down", { x: 600, y: 600 }), ctx())
    const t = selectTool()
    t.onPointer(ev("down", { x: 600, y: 600 }), ctx())
    t.onPointer(ev("move", { x: 640, y: 600 }), ctx())
    expect(setCamera).toHaveBeenCalled()
  })

  it("circle resize via the corner handle keeps w===h as one step", () => {
    useProject.getState().addObject(obj({ kind: "circle", w: 60, h: 60 }))
    useProject.getState().select(["o1"])
    const before = useProject.getState().past.length
    // resize handle sits at local (30,30) => world (230,230)
    drag(selectTool(), { x: 230, y: 230 }, { x: 260, y: 250 })
    expect(objects()[0].w).toBe(objects()[0].h)
    expect(objects()[0].w).toBeGreaterThan(60)
    expect(useProject.getState().past.length).toBe(before + 1)
  })

  it("rotate handle snaps to 15 degrees", () => {
    useProject.getState().addObject(obj())
    useProject.getState().select(["o1"])
    // rotate handle at (200, 200-30-32)
    drag(selectTool(), { x: 200, y: 138 }, { x: 300, y: 200 })
    expect(objects()[0].rotation).toBe(90)
  })
})

describe("labelTool", () => {
  it("selects the tapped object and returns to select", () => {
    useProject.getState().addObject(obj())
    tap(labelTool(), { x: 200, y: 200 })
    expect(selection()).toEqual(["o1"])
    expect(tools).toEqual(["select"])
  })
})
