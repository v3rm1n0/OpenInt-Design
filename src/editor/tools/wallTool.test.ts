import { beforeEach, describe, expect, it } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Project, Vec2 } from "@/model/types"
import { useProject } from "@/store/projectStore"
import type { ToolCtx } from "../useTool"
import { wallTool } from "./wallTool"

const empty = (): Project => ({ version: 1, id: "p", name: "P", unit: "cm", walls: [], openings: [], objects: [] })

const ctx = (): ToolCtx => ({
  project: useProject.getState().project!,
  camera: { x: 0, y: 0, zoom: 1 },
  actions: useProject.getState(),
  setTool: () => {},
  setCamera: () => {},
})

const ev = (type: ViewportPointerEvent["type"], p: Vec2, extra: Partial<ViewportPointerEvent> = {}): ViewportPointerEvent => ({
  type,
  world: p,
  screen: p,
  pointerId: 1,
  ...extra,
})

function tap(h: ReturnType<typeof wallTool>, p: Vec2) {
  h.onPointer(ev("down", p), ctx())
  h.onPointer(ev("up", p), ctx())
}
const walls = () => useProject.getState().project!.walls

beforeEach(() => useProject.getState().load(empty()))

describe("wallTool", () => {
  it("three taps produce two connected walls", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 200, y: 0 })
    tap(h, { x: 200, y: 300 })
    expect(walls()).toHaveLength(2)
    expect(walls()[1].a).toEqual(walls()[0].b)
  })

  it("tapping the same point twice adds no wall and ends the chain", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 0, y: 0 })
    expect(walls()).toHaveLength(0)
    expect(h.isActive!()).toBe(false)
  })

  it("double-tap on the last point ends the chain without a zero-length wall", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 200, y: 0 })
    tap(h, { x: 200, y: 0 })
    expect(walls()).toHaveLength(1)
    expect(h.isActive!()).toBe(false)
  })

  it("tapping the first point closes the loop and ends the chain", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 200, y: 0 })
    tap(h, { x: 200, y: 200 })
    tap(h, { x: 3, y: 4 })
    expect(walls()).toHaveLength(3)
    expect(walls()[2].b).toEqual({ x: 0, y: 0 })
    expect(h.isActive!()).toBe(false)
  })

  it("snaps to an existing endpoint", () => {
    useProject.getState().addWall({ x: 500, y: 500 }, { x: 800, y: 500 })
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 505, y: 497 })
    expect(walls()[1].b).toEqual({ x: 500, y: 500 })
  })

  it("a drag pans instead of placing a point, and cancelled ups do nothing", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    h.onPointer(ev("down", { x: 100, y: 0 }), ctx())
    h.onPointer(ev("move", { x: 150, y: 0 }), ctx())
    h.onPointer(ev("up", { x: 150, y: 0 }), ctx())
    h.onPointer(ev("down", { x: 100, y: 0 }), ctx())
    h.onPointer(ev("up", { x: 100, y: 0 }, { cancelled: true }), ctx())
    expect(walls()).toHaveLength(0)
  })

  it("reset ends the chain", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    expect(h.isActive!()).toBe(true)
    h.reset!()
    tap(h, { x: 200, y: 0 })
    expect(walls()).toHaveLength(0)
  })

  it("one segment then tapping the first point does not add a reverse duplicate", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 200, y: 0 })
    tap(h, { x: 2, y: 1 })
    expect(walls()).toHaveLength(1)
    expect(h.isActive!()).toBe(false)
  })

  it("never adds a wall duplicating an existing one in either order", () => {
    useProject.getState().addWall({ x: 0, y: 0 }, { x: 200, y: 0 })
    const h = wallTool()
    tap(h, { x: 200, y: 0 })
    tap(h, { x: 0, y: 0 })
    expect(walls()).toHaveLength(1)
  })

  it("shows a live preview while the finger is down, hides it once it becomes a pan", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    h.onPointer(ev("down", { x: 100, y: 0 }), ctx())
    expect(h.preview!(ctx())).not.toBeNull()
    h.onPointer(ev("move", { x: 200, y: 0 }), ctx())
    expect(h.preview!(ctx())).toBeNull()
  })

  it("clears the preview when a gesture is cancelled", () => {
    const h = wallTool()
    tap(h, { x: 0, y: 0 })
    h.onPointer(ev("down", { x: 100, y: 0 }), ctx())
    h.onPointer(ev("up", { x: 100, y: 0 }, { cancelled: true }), ctx())
    expect(h.preview!(ctx())).toBeNull()
  })

  it("draws free-angle, free-length walls when snapping is off", () => {
    const h = wallTool()
    const off = (): ToolCtx => ({ ...ctx(), snap: false })
    for (const p of [{ x: 3, y: 4 }, { x: 203, y: 71 }]) {
      h.onPointer(ev("down", p), off())
      h.onPointer(ev("up", p), off())
    }
    expect(walls()[0].a).toEqual({ x: 3, y: 4 })
    expect(walls()[0].b).toEqual({ x: 203, y: 71 })
  })

  it("still snaps to an existing endpoint when snapping is off", () => {
    useProject.getState().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })
    const h = wallTool()
    const off = (): ToolCtx => ({ ...ctx(), snap: false })
    for (const p of [{ x: 302, y: 3 }, { x: 301, y: 200 }]) {
      h.onPointer(ev("down", p), off())
      h.onPointer(ev("up", p), off())
    }
    expect(walls()[1].a).toEqual({ x: 300, y: 0 })
  })

  it("snaps a new wall's start onto the body of an existing wall (T-junction)", () => {
    useProject.getState().addWall({ x: 0, y: 0 }, { x: 400, y: 0 })
    const h = wallTool()
    tap(h, { x: 137, y: 5 })
    tap(h, { x: 137, y: 200 })
    expect(walls()[1].a).toEqual({ x: 137, y: 0 })
  })
})
