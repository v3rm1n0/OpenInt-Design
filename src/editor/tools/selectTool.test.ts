import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Opening, Project, Vec2 } from "@/model/types"
import { useProject } from "@/store/projectStore"
import type { ToolCtx, ToolHandler } from "../useTool"
import { labelTool } from "./labelTool"
import { selectTool } from "./selectTool"
import { useEditorUi } from "../editorUi"

const empty = (): Project => ({ version: 1, id: "p", name: "P", unit: "cm", walls: [], openings: [], objects: [] })
const setCamera = vi.fn()
const ctx = (zoom = 1): ToolCtx => ({
  project: useProject.getState().project!,
  camera: { x: 0, y: 0, zoom },
  actions: useProject.getState(),
  setTool: vi.fn(),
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
const drag = (h: ToolHandler, from: Vec2, to: Vec2, up = true) => {
  h.onPointer(ev("down", from), ctx())
  h.onPointer(ev("move", { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }), ctx())
  h.onPointer(ev("move", to), ctx())
  if (up) h.onPointer(ev("up", to), ctx())
}
const s = () => useProject.getState()
const door = (id: string, offset: number, width = 90): Opening => ({ id, wallId: "w1", offset, width, kind: "door", color: "#a07" })

beforeEach(() => {
  s().load({ ...empty(), walls: [{ id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 10, color: "#999" }] })
  setCamera.mockClear()
})

describe("selectTool wall/opening selection", () => {
  it("tap selects a wall, tap on empty clears", () => {
    const h = selectTool()
    tap(h, { x: 200, y: 4 })
    expect(s().selection).toEqual(["w1"])
    tap(h, { x: 200, y: 200 })
    expect(s().selection).toEqual([])
  })
  it("tap on an opening selects it over the wall", () => {
    s().addOpening(door("d1", 100))
    tap(selectTool(), { x: 140, y: 0 })
    expect(s().selection).toEqual(["d1"])
  })
  it("dragging an unselected wall pans instead of editing", () => {
    const before = s().past.length
    drag(selectTool(), { x: 200, y: 0 }, { x: 260, y: 40 })
    expect(setCamera).toHaveBeenCalled()
    expect(s().past.length).toBe(before)
  })
})

describe("endpoint dragging", () => {
  it("moves a selected wall endpoint with one history step, dragging connected walls", () => {
    s().addWall({ x: 400, y: 0 }, { x: 400, y: 300 })
    s().select(["w1"])
    const before = s().past.length
    drag(selectTool(), { x: 400, y: 0 }, { x: 500, y: 100 })
    expect(s().past.length).toBe(before + 1)
    const [w1, w2] = s().project!.walls
    expect(w1.b).toEqual({ x: 500, y: 100 })
    expect(w2.a).toEqual({ x: 500, y: 100 })
  })
  it("re-clamps openings in the same step", () => {
    s().addOpening(door("d1", 300))
    s().select(["w1"])
    const before = s().past.length
    drag(selectTool(), { x: 400, y: 0 }, { x: 200, y: 0 })
    expect(s().past.length).toBe(before + 1)
    expect(s().project!.openings[0].offset).toBe(110)
  })
  it("rejects a zero-length result", () => {
    s().select(["w1"])
    const before = s().past.length
    drag(selectTool(), { x: 400, y: 0 }, { x: 1, y: 0 })
    expect(s().past.length).toBe(before)
  })
  it("cancelled gesture leaves no history", () => {
    s().select(["w1"])
    const before = s().past.length
    const h = selectTool()
    drag(h, { x: 400, y: 0 }, { x: 500, y: 100 }, false)
    expect(h.scene?.()?.walls?.[0].b).toEqual({ x: 500, y: 100 })
    h.onPointer(ev("up", { x: 500, y: 100 }, { cancelled: true }), ctx())
    expect(s().past.length).toBe(before)
    expect(h.scene?.()).toBeUndefined()
  })
  it("does not snap to the far end of a connected wall that moves with it", () => {
    s().addWall({ x: 400, y: 0 }, { x: 400, y: 15 })
    s().select(["w1"])
    drag(selectTool(), { x: 400, y: 0 }, { x: 408, y: 14 })
    const [w1, w2] = s().project!.walls
    expect(w1.b).toEqual({ x: 410, y: 10 })
    expect(w2.a).toEqual({ x: 410, y: 10 })
  })
  it("keeps an overlapping resize from committing and shows no movement", () => {
    s().addOpening(door("d1", 10, 90))
    s().addOpening(door("d2", 250, 150))
    s().select(["w1"])
    const before = s().past.length
    const h = selectTool()
    drag(h, { x: 400, y: 0 }, { x: 200, y: 0 }, false)
    expect(h.scene?.()).toBeUndefined()
    h.onPointer(ev("up", { x: 200, y: 0 }), ctx())
    expect(s().past.length).toBe(before)
  })
  it("drags an endpoint freely when snapping is off", () => {
    s().select(["w1"])
    const h = selectTool()
    const off = () => ({ ...ctx(), snap: false })
    h.onPointer(ev("down", { x: 400, y: 0 }), off())
    h.onPointer(ev("move", { x: 450, y: 20 }), off())
    h.onPointer(ev("move", { x: 457, y: 23 }), off())
    h.onPointer(ev("up", { x: 457, y: 23 }), off())
    expect(s().project!.walls[0].b).toEqual({ x: 457, y: 23 })
  })
  it("has a 44px hit area at the endpoint", () => {
    s().select(["w1"])
    const h = selectTool()
    drag(h, { x: 415, y: 15 }, { x: 515, y: 15 })
    expect(s().project!.walls[0].b).toEqual({ x: 500, y: 0 })
  })
})

describe("opening sliding", () => {
  it("slides a selected opening along the wall in one step, clamped", () => {
    s().addOpening(door("d1", 100))
    s().select(["d1"])
    const before = s().past.length
    drag(selectTool(), { x: 140, y: 0 }, { x: 600, y: 0 })
    expect(s().past.length).toBe(before + 1)
    expect(s().project!.openings[0].offset).toBe(310)
  })
  it("refuses overlap with another opening", () => {
    s().addOpening(door("d1", 100))
    s().addOpening(door("d2", 250))
    s().select(["d1"])
    const before = s().past.length
    drag(selectTool(), { x: 140, y: 0 }, { x: 300, y: 0 })
    expect(s().project!.openings[0].offset).toBe(100)
    expect(s().past.length).toBe(before)
  })
})

describe("labelTool", () => {
  it("selects a tapped wall and requests label focus", () => {
    const before = useEditorUi.getState().focusLabel
    tap(labelTool(), { x: 200, y: 0 })
    expect(s().selection).toEqual(["w1"])
    expect(useEditorUi.getState().focusLabel).toBe(before + 1)
  })
})
