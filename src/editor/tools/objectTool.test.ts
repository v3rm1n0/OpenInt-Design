import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Obj, Project, Vec2 } from "@/model/types"
import { worldHandles } from "@/canvas/objectGeometry"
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

describe("selectTool history and edge cases", () => {
  const setup = (p: Partial<Obj> = {}) => {
    useProject.getState().addObject(obj(p))
    useProject.getState().select(["o1"])
  }

  it("undo of a move restores the exact original object", () => {
    setup()
    const original = objects()[0]
    drag(selectTool(), { x: 200, y: 200 }, { x: 260, y: 230 })
    expect(objects()[0]).not.toEqual(original)
    useProject.getState().undo()
    expect(objects()[0]).toEqual(original)
  })

  it("undo of a resize restores the exact original object", () => {
    setup({ rotation: 30 })
    const original = objects()[0]
    const h = worldHandles(original, 1).resize
    drag(selectTool(), h, { x: h.x + 40, y: h.y + 30 })
    expect(objects()[0].w).not.toBe(original.w)
    useProject.getState().undo()
    expect(objects()[0]).toEqual(original)
  })

  it("a cancelled drag leaves no overrides and no history", () => {
    setup()
    const before = useProject.getState().past.length
    const t = selectTool()
    t.onPointer(ev("down", { x: 200, y: 200 }), ctx())
    t.onPointer(ev("move", { x: 280, y: 200 }), ctx())
    expect(Object.keys(t.overrides!())).toHaveLength(1)
    t.onPointer(ev("up", { x: 280, y: 200 }, { cancelled: true }), ctx())
    expect(Object.keys(t.overrides!())).toHaveLength(0)
    expect(useProject.getState().past.length).toBe(before)
  })

  it("overrides identity is stable when idle", () => {
    const t = selectTool()
    expect(t.overrides!()).toBe(t.overrides!())
  })

  it("the handle wins over the body when they overlap", () => {
    setup({ w: 20, h: 20 })
    // resize handle at (210,210) lies inside the 8px-tolerance body zone
    drag(selectTool(), { x: 209, y: 209 }, { x: 249, y: 249 })
    expect(objects()[0]).toMatchObject({ w: 60, h: 60 })
  })

  it("remove clears the selection, and undo does not resurrect stale ids", () => {
    setup()
    useProject.getState().remove(useProject.getState().selection)
    expect(selection()).toEqual([])
    useProject.getState().undo()
    useProject.getState().undo()
    expect(selection()).toEqual([])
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

describe("snapping toggle off", () => {
  const off = (): ToolCtx => ({ ...ctx(), snap: false })
  it("places an object at the exact tapped point", () => {
    const h = objectTool("block")
    h.onPointer(ev("down", { x: 123, y: 87 }), off())
    h.onPointer(ev("up", { x: 123, y: 87 }), off())
    expect(objects()[0]).toMatchObject({ x: 123, y: 87 })
  })

  it("drags an object freely, off the grid", () => {
    useProject.getState().addObject(obj())
    const h = selectTool()
    const from = { x: 200, y: 200 }
    h.onPointer(ev("down", from), off())
    h.onPointer(ev("move", { x: 230, y: 230 }), off())
    h.onPointer(ev("move", { x: 233, y: 227 }), off())
    h.onPointer(ev("up", { x: 233, y: 227 }), off())
    expect(objects()[0]).toMatchObject({ x: 233, y: 227 })
  })
})

describe("cursor feedback and wall-flush placement", () => {
  beforeEach(() => {
    useProject.getState().load({ ...empty(), walls: [{ id: "w", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 20, color: "#999" }] })
    tools = []
  })

  it("places furniture flush against the wall face", () => {
    tap(objectTool("block"), { x: 200, y: 40 })
    const o = objects()[0]
    expect(o.y).toBeCloseTo(40) // face at 10 + half-height 30
  })

  it("shows resize / move / grab cursors", () => {
    useProject.getState().addObject({ id: "o", kind: "block", x: 200, y: 200, w: 100, h: 60, rotation: 0, color: "#fff" })
    useProject.getState().select(["o"])
    const t = selectTool()
    const hoverAt = (p: Vec2) => t.onPointer(ev("move", p), ctx())
    hoverAt({ x: 250, y: 230 })
    expect(t.cursor!(ctx())).toBe("nwse-resize")
    hoverAt({ x: 200, y: 200 })
    expect(t.cursor!(ctx())).toBe("move")
    hoverAt({ x: 200, y: 154 - 32 })
    expect(t.cursor!(ctx())).toBe("grab")
    hoverAt({ x: 900, y: 900 })
    expect(t.cursor!(ctx())).toBeUndefined()
  })

  it("shows grabbing while dragging an object", () => {
    useProject.getState().addObject({ id: "o", kind: "block", x: 200, y: 200, w: 100, h: 60, rotation: 0, color: "#fff" })
    const t = selectTool()
    t.onPointer(ev("down", { x: 200, y: 200 }), ctx())
    t.onPointer(ev("move", { x: 230, y: 200 }), ctx())
    expect(t.cursor!(ctx())).toBe("grabbing")
  })
})
