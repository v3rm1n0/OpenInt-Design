import { describe, expect, it } from "vitest"
import type { Obj } from "@/model/types"
import { hitObject, hitTopmost, hitHandle, resizeObject, rotateObject } from "./objectGeometry"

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
})
