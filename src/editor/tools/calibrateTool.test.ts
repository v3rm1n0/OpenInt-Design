import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import { wallLength } from "@/model/geometry"
import type { Background, Project, Vec2 } from "@/model/types"
import { useProject } from "@/store/projectStore"
import type { ToolCtx } from "../useTool"
import { applyCalibration, computePxPerCm, imagePoint, worldPoint } from "@/model/calibration"
import { calibrateTool } from "./calibrateTool"

const bg = (over: Partial<Background> = {}): Background => ({ image: "data:image/png;base64,AA", pxPerCm: 1, x: 100, y: 50, opacity: 0.5, locked: false, ...over })
const project = (b?: Background): Project => ({ version: 1, id: "p", name: "P", unit: "cm", background: b, walls: [], openings: [], objects: [] })

const ctx = (): ToolCtx => ({
  project: useProject.getState().project!,
  camera: { x: 0, y: 0, zoom: 1 },
  actions: useProject.getState(),
  setTool: () => {},
  setCamera: () => {},
})
const ev = (type: ViewportPointerEvent["type"], p: Vec2): ViewportPointerEvent => ({ type, world: p, screen: p, pointerId: 1 })
const tap = (h: ReturnType<typeof calibrateTool>, p: Vec2) => {
  h.onPointer(ev("down", p), ctx())
  h.onPointer(ev("up", p), ctx())
}

describe("computePxPerCm", () => {
  it("returns image pixels per real cm", () => {
    expect(computePxPerCm(400, 200)).toBe(2)
  })
  it.each([[0, 10], [-5, 10], [10, 0], [10, -1], [NaN, 10], [10, NaN], [Infinity, 10], [10, Infinity]])("throws for (%s, %s)", (px, cm) => {
    expect(() => computePxPerCm(px, cm)).toThrow()
  })
})

describe("applyCalibration", () => {
  it("keeps the first point fixed in world space", () => {
    const b = bg({ pxPerCm: 1, x: 100, y: 50 })
    const p1 = { x: 300, y: 250 }
    const p2 = { x: 700, y: 250 }
    const next = applyCalibration(b, p1, p2, 200)
    expect(next.pxPerCm).toBe(2)
    const before = imagePoint(b, p1)
    expect(worldPoint(next, before)).toEqual(p1)
  })

  it("a wall between the same two image points has the entered length", () => {
    const b = bg({ pxPerCm: 1.5, x: -20, y: 30 })
    const p1 = { x: 10, y: 10 }
    const p2 = { x: 10 + 600 / 1.5, y: 10 }
    const i1 = imagePoint(b, p1)
    const i2 = imagePoint(b, p2)
    expect(Math.hypot(i2.x - i1.x, i2.y - i1.y)).toBeCloseTo(600)
    const next = applyCalibration(b, p1, p2, 300)
    const wall = { id: "w", a: worldPoint(next, i1), b: worldPoint(next, i2), thickness: 10, color: "#000" }
    expect(wallLength(wall)).toBeCloseTo(300)
  })

  it("throws for coincident points", () => {
    expect(() => applyCalibration(bg(), { x: 1, y: 1 }, { x: 1, y: 1 }, 100)).toThrow()
  })
})

describe("calibrateTool", () => {
  beforeEach(() => useProject.getState().load(project(bg())))

  it("prompts after two taps with the pixel distance", () => {
    const onPrompt = vi.fn()
    const h = calibrateTool({ onPrompt })
    tap(h, { x: 200, y: 100 })
    expect(onPrompt).not.toHaveBeenCalled()
    expect(h.isActive?.()).toBe(true)
    tap(h, { x: 600, y: 100 })
    expect(onPrompt).toHaveBeenCalledWith({ p1: { x: 200, y: 100 }, p2: { x: 600, y: 100 }, pxDistance: 400 })
  })

  it("converts to image pixels using the current background scale", () => {
    const onPrompt = vi.fn()
    useProject.getState().load(project(bg({ pxPerCm: 2 })))
    const h = calibrateTool({ onPrompt })
    tap(h, { x: 0, y: 0 })
    tap(h, { x: 100, y: 0 })
    expect(onPrompt.mock.calls[0][0].pxDistance).toBe(200)
  })

  it("ignores a second tap on the same spot and reset aborts", () => {
    const onPrompt = vi.fn()
    const h = calibrateTool({ onPrompt })
    tap(h, { x: 200, y: 100 })
    tap(h, { x: 201, y: 100 })
    expect(onPrompt).not.toHaveBeenCalled()
    h.reset?.()
    expect(h.isActive?.()).toBe(false)
  })

  it("ignores taps outside the image bounds, with a small tolerance", () => {
    const onPrompt = vi.fn()
    const h = calibrateTool({ onPrompt, getSize: () => ({ width: 1000, height: 500 }) })
    tap(h, { x: 50, y: 100 })
    tap(h, { x: 600, y: 700 })
    expect(h.isActive?.()).toBe(false)
    tap(h, { x: 95, y: 100 })
    expect(h.isActive?.()).toBe(true)
    tap(h, { x: 1500, y: 100 })
    expect(onPrompt).not.toHaveBeenCalled()
    tap(h, { x: 1000, y: 100 })
    expect(onPrompt).toHaveBeenCalledTimes(1)
  })

  it("is inert on a locked plan", () => {
    useProject.getState().load(project(bg({ locked: true })))
    const h = calibrateTool({ onPrompt: vi.fn() })
    tap(h, { x: 200, y: 100 })
    expect(h.isActive?.()).toBe(false)
  })

  it("does not change the project until confirmed", () => {
    const h = calibrateTool({ onPrompt: () => {} })
    tap(h, { x: 200, y: 100 })
    tap(h, { x: 600, y: 100 })
    expect(useProject.getState().past).toHaveLength(0)
  })
})
