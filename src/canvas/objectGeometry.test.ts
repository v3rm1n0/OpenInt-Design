import { describe, expect, it } from "vitest"
import type { Obj } from "@/model/types"
import { hitObject, hitTopmost, hitHandle, resizeObject, rotateObject, toLocal } from "./objectGeometry"

const corner = (o: Obj, lx: number, ly: number) => {
  const a = (o.rotation * Math.PI) / 180
  return { x: o.x + lx * Math.cos(a) - ly * Math.sin(a), y: o.y + lx * Math.sin(a) + ly * Math.cos(a) }
}
const topLeft = (o: Obj) => corner(o, -o.w / 2, -o.h / 2)
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6)
  expect(a.y).toBeCloseTo(b.y, 6)
}

const block = (p: Partial<Obj> = {}): Obj => ({ id: "a", kind: "block", x: 0, y: 0, w: 100, h: 60, rotation: 0, color: "#fff", ...p })

describe("objectGeometry", () => {
  it("hit-tests in rotated local space with tolerance", () => {
    const o = block({ rotation: 90 })
    expect(hitObject(o, { x: 0, y: 45 }, 0)).toBe(true)
    expect(hitObject(o, { x: 45, y: 0 }, 0)).toBe(false)
    expect(hitObject(o, { x: 0, y: 55 }, 8)).toBe(true)
  })

  it("circle hit is elliptical", () => {
    const c = block({ kind: "circle", w: 60, h: 60 })
    expect(hitObject(c, { x: 25, y: 25 }, 0)).toBe(false)
    expect(hitObject(c, { x: 29, y: 0 }, 0)).toBe(true)
  })

  it("topmost is the last in the array", () => {
    const objs = [block({ id: "a" }), block({ id: "b" })]
    expect(hitTopmost(objs, { x: 0, y: 0 }, 0)?.id).toBe("b")
  })

  it("finds handles with a 44px target", () => {
    const o = block()
    expect(hitHandle(o, { x: 50 + 15, y: 30 + 15 }, 1)).toBe("resize")
    expect(hitHandle(o, { x: 0, y: -30 - 32 }, 1)).toBe("rotate")
    expect(hitHandle(o, { x: 0, y: 0 }, 1)).toBeNull()
  })

  it("resizes rotation-aware with min size and fixed opposite corner", () => {
    const r = resizeObject(block({ rotation: 90 }), { x: -30, y: 70 })
    expect(r).toMatchObject({ w: 120, h: 60 })
    expect(resizeObject(block(), { x: -500, y: -500 })).toMatchObject({ w: 10, h: 10 })
  })

  it("circle resize keeps w === h", () => {
    const r = resizeObject(block({ kind: "circle", w: 60, h: 60 }), { x: 80, y: 40 })
    expect(r.w).toBe(r.h)
  })

  it("rotates in 15 degree steps", () => {
    expect(rotateObject(block(), { x: 0, y: -50 })).toBe(0)
    expect(rotateObject(block(), { x: 50, y: 0 })).toBe(90)
    expect(rotateObject(block(), { x: 50, y: -45 })).toBe(45)
    expect(rotateObject(block(), { x: -50, y: 0 })).toBe(270)
  })

  it.each([0, 90, 30])("keeps the top-left corner fixed in world space at rotation %i", (rotation) => {
    for (const kind of ["block", "circle"] as const) {
      const o = block({ kind, rotation, x: 130, y: -70, ...(kind === "circle" ? { w: 60, h: 60 } : {}) })
      const target = corner(o, 85, 62)
      const r = resizeObject(o, target)
      const next = { ...o, ...r }
      near(topLeft(next), topLeft(o))
      if (kind === "circle") expect(r.w).toBe(r.h)
      expect(toLocal(next, target).x).toBeLessThanOrEqual(next.w / 2 + 5)
    }
  })

  it.each([0, 90, 30])("min-size clamp does not move the fixed corner at rotation %i", (rotation) => {
    const o = block({ rotation, x: 40, y: 20 })
    const r = resizeObject(o, corner(o, -900, -900))
    expect(r).toMatchObject({ w: 10, h: 10 })
    near(topLeft({ ...o, ...r }), topLeft(o))
  })

  it("matches the worked rotated example", () => {
    const r = resizeObject(block({ rotation: 90 }), { x: -30, y: 70 })
    expect(r.x).toBeCloseTo(0)
    expect(r.y).toBeCloseTo(10)
  })
})
