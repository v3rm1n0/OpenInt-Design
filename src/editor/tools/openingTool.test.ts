import { beforeEach, describe, expect, it } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import type { Project, Vec2 } from "@/model/types"
import { useProject } from "@/store/projectStore"
import type { ToolCtx } from "../useTool"
import { openingTool } from "./openingTool"

const empty = (): Project => ({ version: 1, id: "p", name: "P", unit: "cm", walls: [], openings: [], objects: [] })

const ctx = (zoom = 1): ToolCtx => ({
  project: useProject.getState().project!,
  camera: { x: 0, y: 0, zoom },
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

function tap(h: ReturnType<typeof openingTool>, p: Vec2, zoom = 1) {
  h.onPointer(ev("down", p), ctx(zoom))
  h.onPointer(ev("up", p), ctx(zoom))
}
const openings = () => useProject.getState().project!.openings

beforeEach(() => {
  useProject.getState().load(empty())
  useProject.getState().addWall({ x: 0, y: 0 }, { x: 400, y: 0 })
})

describe("openingTool", () => {
  it("adds a centered door of default width at the tapped offset and selects it", () => {
    tap(openingTool("door"), { x: 200, y: 10 })
    expect(openings()).toHaveLength(1)
    expect(openings()[0]).toMatchObject({ kind: "door", width: 90, offset: 155, wallId: useProject.getState().project!.walls[0].id })
    expect(useProject.getState().selection).toEqual([openings()[0].id])
  })

  it("uses kind defaults for windows and walkways", () => {
    tap(openingTool("window"), { x: 200, y: 0 })
    tap(openingTool("walkway"), { x: 350, y: 0 })
    expect(openings()[0]).toMatchObject({ kind: "window", width: 120, sillHeight: 90 })
    expect(openings()[1]).toMatchObject({ kind: "walkway", width: 100 })
  })

  it("adds nothing when the tap is far from every wall", () => {
    tap(openingTool("door"), { x: 200, y: 100 })
    expect(openings()).toHaveLength(0)
  })

  it("tolerance scales with zoom", () => {
    tap(openingTool("door"), { x: 200, y: 20 }, 0.5)
    expect(openings()).toHaveLength(1)
    tap(openingTool("door"), { x: 350, y: 20 }, 4)
    expect(openings()).toHaveLength(1)
  })

  it("clamps near a wall end so the opening stays inside", () => {
    tap(openingTool("door"), { x: 5, y: 0 })
    expect(openings()[0].offset).toBe(0)
    tap(openingTool("window"), { x: 399, y: 0 })
    expect(openings()[1].offset).toBe(280)
  })

  it("clamps width to the wall length", () => {
    useProject.getState().load(empty())
    useProject.getState().addWall({ x: 0, y: 0 }, { x: 60, y: 0 })
    tap(openingTool("door"), { x: 30, y: 0 })
    expect(openings()[0]).toMatchObject({ width: 60, offset: 0 })
  })

  it("picks the closest wall", () => {
    useProject.getState().addWall({ x: 0, y: 12 }, { x: 400, y: 12 })
    const second = useProject.getState().project!.walls[1]
    tap(openingTool("door"), { x: 200, y: 10 })
    expect(openings()[0].wallId).toBe(second.id)
  })

  it("refuses an opening overlapping an existing one on the same wall", () => {
    const h = openingTool("door")
    tap(h, { x: 200, y: 0 })
    tap(h, { x: 250, y: 0 })
    expect(openings()).toHaveLength(1)
    tap(h, { x: 300, y: 0 })
    expect(openings()).toHaveLength(2)
  })

  it("a drag pans instead of placing, and cancelled ups place nothing", () => {
    const h = openingTool("door")
    h.onPointer(ev("down", { x: 200, y: 0 }), ctx())
    h.onPointer(ev("move", { x: 260, y: 0 }), ctx())
    h.onPointer(ev("up", { x: 260, y: 0 }), ctx())
    h.onPointer(ev("down", { x: 200, y: 0 }), ctx())
    h.onPointer(ev("up", { x: 200, y: 0 }, { cancelled: true }), ctx())
    expect(openings()).toHaveLength(0)
  })

  it("previews a ghost only while near a wall and clears on cancel", () => {
    const h = openingTool("door")
    h.onPointer(ev("move", { x: 200, y: 100 }), ctx())
    expect(h.preview!(ctx())).toBeNull()
    h.onPointer(ev("move", { x: 200, y: 0 }), ctx())
    expect(h.preview!(ctx())).not.toBeNull()
    h.onPointer(ev("down", { x: 200, y: 0 }), ctx())
    h.onPointer(ev("up", { x: 200, y: 0 }, { cancelled: true }), ctx())
    expect(h.preview!(ctx())).toBeNull()
  })

  it("measures the offset from wall.a on a reversed diagonal wall", () => {
    useProject.getState().load(empty())
    useProject.getState().addWall({ x: 300, y: 400 }, { x: 0, y: 0 })
    tap(openingTool("door"), { x: 90, y: 120 })
    expect(openings()[0].offset).toBeCloseTo(500 - 150 - 45, 5)
    expect(openings()[0].width).toBe(90)
  })

  it("lets a thick wall's half-thickness exceed the screen tolerance", () => {
    useProject.getState().load(empty())
    useProject.getState().addWall({ x: 0, y: 0 }, { x: 400, y: 0 })
    useProject.getState().updateWall(useProject.getState().project!.walls[0].id, { thickness: 60 })
    tap(openingTool("door"), { x: 200, y: 25 }, 4)
    expect(openings()).toHaveLength(1)
  })

  it("allows exactly 1cm overlap but refuses more", () => {
    const h = openingTool("door")
    tap(h, { x: 100, y: 0 })
    tap(h, { x: 100 + 89, y: 0 })
    expect(openings()).toHaveLength(2)
    tap(h, { x: 300, y: 0 })
    tap(h, { x: 300 - 88, y: 0 })
    expect(openings()).toHaveLength(3)
  })
})
