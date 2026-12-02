import { describe, expect, it } from "vitest"
import type { Obj, Wall } from "@/model/types"
import { hitObject, hitTopmost, hitHandle, resizeCursor, resizeObject, moveObjectSnapped, placeObjectSnapped, resizeObjectSnapped, rotateObject, snapObjectToWallFaces, snapPointToWallFaces, toLocal, worldHandles } from "./objectGeometry"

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

describe("wall face snapping", () => {
  const wall = (ax: number, ay: number, bx: number, by: number, thickness = 20): Wall => ({ id: `${ax}${ay}${bx}${by}`, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness, color: "#999" })
  const box = (x: number, y: number, rotation = 0) => ({ kind: "block" as const, x, y, w: 100, h: 60, rotation })
  const horizontal = wall(0, 0, 400, 0)

  it("sits flush on the wall face, not the centreline", () => {
    // wall face at y = 10; box half-height 30 -> centre at y = 40
    const c = snapObjectToWallFaces(box(150, 38), [horizontal], 12)
    expect(c.x).toBeCloseTo(150)
    expect(c.y).toBeCloseTo(40)
  })

  it("works from the other side of the wall", () => {
    const c = snapObjectToWallFaces(box(150, -42), [horizontal], 12)
    expect(c.y).toBeCloseTo(-40)
  })

  it("leaves objects that are far from the wall alone", () => {
    expect(snapObjectToWallFaces(box(150, 120), [horizontal], 12)).toEqual({ x: 150, y: 120 })
  })

  it("uses the rotated extent", () => {
    // rotated 90deg the box is 60 wide / 100 tall in world -> half-height 50
    const c = snapObjectToWallFaces(box(150, 58, 90), [horizontal], 12)
    expect(c.y).toBeCloseTo(60)
  })

  it("settles into a corner against two walls", () => {
    const walls = [wall(0, 0, 400, 0), wall(0, 0, 0, 400)]
    const c = snapObjectToWallFaces(box(62, 38), walls, 12)
    expect(c.x).toBeCloseTo(60) // 10 face + 50 half-width
    expect(c.y).toBeCloseTo(40)
  })

  it("works on diagonal walls", () => {
    const diag = wall(0, 0, 400, 400)
    const c = snapObjectToWallFaces({ kind: "circle", x: 200 + 30, y: 200 - 30, w: 60, h: 60, rotation: 0 }, [diag], 12)
    // distance from centreline = radius 30 + half thickness 10 = 40
    const d = Math.abs(c.x - c.y) / Math.SQRT2
    expect(d).toBeCloseTo(40)
  })

  it("snaps a point onto the nearest face", () => {
    expect(snapPointToWallFaces({ x: 100, y: 14 }, [horizontal], 12)).toEqual({ x: 100, y: 10 })
    expect(snapPointToWallFaces({ x: 100, y: 60 }, [horizontal], 12)).toBeNull()
  })

  it("resizing pulls the dragged corner flush to the wall face", () => {
    const o: Obj = { id: "o", kind: "block", x: 50, y: 60, w: 100, h: 60, rotation: 0, color: "#fff" }
    // top-left stays at (0,30); dragging the corner to y=88 would grid-snap to 90 -> pulled flush onto... a wall at y=100 (face y=90)
    const w = wall(-100, 100, 300, 100, 20)
    const r = resizeObjectSnapped(o, { x: 100, y: 88 }, [w], 12)
    near(worldHandles({ ...o, ...r }, 1).resize, { x: 100, y: 90 })
  })
})

describe("resizeCursor", () => {
  it("rotates the resize cursor with the object", () => {
    expect(resizeCursor(0)).toBe("nwse-resize")
    expect(resizeCursor(45)).toBe("ns-resize")
    expect(resizeCursor(90)).toBe("nesw-resize")
    expect(resizeCursor(135)).toBe("ew-resize")
  })
})

describe("flush snapping when zoomed in (small cm threshold)", () => {
  const w: Wall = { id: "w", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 15, color: "#999" }
  const o: Obj = { id: "o", kind: "block", x: 150, y: 200, w: 100, h: 60, rotation: 0, color: "#fff" }
  // face at y = 7.5, half-height 30 -> flush centre y = 37.5, which is 2.5cm from the grid value (40)

  it("moves flush even though grid rounding would land outside the threshold", () => {
    const r = moveObjectSnapped(o, { x: 0, y: 38 - 200 }, [w], 1)
    expect(r.y).toBeCloseTo(37.5)
    expect(r.x).toBeCloseTo(150)
  })

  it("places flush at high zoom", () => {
    const r = placeObjectSnapped({ kind: "block", x: 153, y: 38, w: 100, h: 60, rotation: 0 }, [w], 1)
    expect(r.y).toBeCloseTo(37.5)
    expect(r.x).toBe(150)
  })

  it("resize pulls flush at high zoom while the other axis stays on the grid", () => {
    const b: Obj = { ...o, x: 50, y: -100, h: 60 }
    const r = resizeObjectSnapped(b, { x: 103, y: -7.5 - 0.4 }, [w], 1)
    near(worldHandles({ ...b, ...r }, 1).resize, { x: 100, y: -7.5 })
  })

  it("falls back to the grid when no wall is near", () => {
    expect(moveObjectSnapped(o, { x: 3, y: 3 }, [w], 1)).toEqual({ x: 150, y: 200 })
  })
})
