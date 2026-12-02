import { describe, expect, it } from "vitest"
import { fitCamera, fitBounds, projectBounds, recenterOnResize, screenToWorld, worldToScreen, zoomAt, type Camera } from "./camera"
import type { Project } from "@/model/types"

const cam: Camera = { x: 120, y: -40, zoom: 0.8 }

describe("camera", () => {
  it("round-trips screen and world", () => {
    const p = { x: 333, y: 71 }
    const r = screenToWorld(cam, worldToScreen(cam, p))
    expect(r.x).toBeCloseTo(p.x)
    expect(r.y).toBeCloseTo(p.y)
  })

  it("maps camera origin to screen origin", () => {
    expect(worldToScreen(cam, { x: 120, y: -40 })).toEqual({ x: 0, y: 0 })
  })

  it("keeps the world point under the cursor fixed when zooming", () => {
    const pt = { x: 200, y: 150 }
    const before = screenToWorld(cam, pt)
    const next = zoomAt(cam, pt, 2.5)
    const after = screenToWorld(next, pt)
    expect(next.zoom).toBeCloseTo(2)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it("clamps zoom at both limits", () => {
    expect(zoomAt(cam, { x: 0, y: 0 }, 1000).zoom).toBe(20)
    expect(zoomAt(cam, { x: 0, y: 0 }, 0.00001).zoom).toBe(0.05)
  })

  it("keeps the anchor fixed even when clamped", () => {
    const pt = { x: 50, y: 60 }
    const before = screenToWorld(cam, pt)
    const after = screenToWorld(zoomAt(cam, pt, 1000), pt)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })
})

describe("recenterOnResize", () => {
  it("keeps the world point at the viewport centre fixed and zoom unchanged", () => {
    const old = { w: 800, h: 600 }
    const next = { w: 800, h: 300 }
    const before = screenToWorld(cam, { x: 400, y: 300 })
    const c = recenterOnResize(cam, old, next)
    expect(c.zoom).toBe(cam.zoom)
    const after = screenToWorld(c, { x: 400, y: 150 })
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })
  it("ignores empty sizes", () => {
    expect(recenterOnResize(cam, { w: 0, h: 0 }, { w: 500, h: 400 })).toBe(cam)
  })
})

describe("fitBounds", () => {
  it("centres the box and fits it with padding", () => {
    const c = fitBounds({ x: 0, y: 0, w: 1000, h: 500 }, { w: 800, h: 600 }, 0.1)
    expect(c.zoom).toBeCloseTo(0.72)
    const centre = screenToWorld(c, { x: 400, y: 300 })
    expect(centre.x).toBeCloseTo(500)
    expect(centre.y).toBeCloseTo(250)
  })
})

describe("projectBounds / fitCamera", () => {
  const base = (): Project => ({ version: 1, id: "p", name: "P", unit: "cm", walls: [], openings: [], objects: [] })
  const vp = { width: 800, height: 600 }

  it("returns null bounds for an empty project", () => {
    expect(projectBounds(base())).toBeNull()
  })

  it("includes wall thickness", () => {
    const p = base()
    p.walls.push({ id: "w", a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, thickness: 20, color: "#000" })
    expect(projectBounds(p)).toEqual({ x: -10, y: -10, w: 120, h: 20 })
  })

  it("uses rotated extents of objects and ellipses", () => {
    const p = base()
    p.objects.push({ id: "o", kind: "block", x: 0, y: 0, w: 100, h: 20, rotation: 90, color: "#fff" })
    const b = projectBounds(p)!
    expect(b.w).toBeCloseTo(20)
    expect(b.h).toBeCloseTo(100)
    p.objects = [{ id: "c", kind: "circle", x: 50, y: 50, w: 40, h: 40, rotation: 33, color: "#fff" }]
    const c = projectBounds(p)!
    expect(c.x).toBeCloseTo(30)
    expect(c.w).toBeCloseTo(40)
  })

  it("includes the background rect only when its size is given", () => {
    const p = base()
    p.background = { image: "x", pxPerCm: 2, x: 10, y: 20, opacity: 1, locked: false }
    expect(projectBounds(p)).toBeNull()
    expect(projectBounds(p, { w: 200, h: 100 })).toEqual({ x: 10, y: 20, w: 100, h: 50 })
  })

  it("centres an empty project on the origin with ~10 m across", () => {
    const c = fitCamera(base(), vp)
    expect(c.zoom).toBeCloseTo(0.6)
    expect(c.x + 800 / 2 / c.zoom).toBeCloseTo(0)
    expect(c.y + 600 / 2 / c.zoom).toBeCloseTo(0)
  })

  it("fits and centres the bounds with pixel padding", () => {
    const p = base()
    p.walls.push({ id: "w", a: { x: 0, y: 0 }, b: { x: 1000, y: 0 }, thickness: 20, color: "#000" })
    p.walls.push({ id: "v", a: { x: 0, y: 0 }, b: { x: 0, y: 500 }, thickness: 20, color: "#000" })
    const c = fitCamera(p, vp, 32)
    expect(c.zoom).toBeCloseTo((800 - 64) / 1020)
    const centre = worldToScreen(c, { x: 500, y: 250 })
    expect(centre.x).toBeCloseTo(400)
    expect(centre.y).toBeCloseTo(300)
  })

  it("clamps zoom for tiny and huge content", () => {
    const p = base()
    p.objects.push({ id: "o", kind: "block", x: 0, y: 0, w: 1, h: 1, rotation: 0, color: "#fff" })
    expect(fitCamera(p, vp).zoom).toBe(20)
    p.objects = [{ id: "o", kind: "block", x: 0, y: 0, w: 1e6, h: 1e6, rotation: 0, color: "#fff" }]
    expect(fitCamera(p, vp).zoom).toBe(0.05)
  })

  const finite = (c: Camera) => [c.x, c.y, c.zoom].every(Number.isFinite)

  it("never yields NaN for a 0x0 viewport", () => {
    const p = base()
    expect(finite(fitCamera(p, { width: 0, height: 0 }))).toBe(true)
    expect(fitCamera(p, { width: 0, height: 0 }).zoom).toBeGreaterThanOrEqual(0.05)
    p.objects.push({ id: "o", kind: "block", x: 0, y: 0, w: 100, h: 100, rotation: 0, color: "#fff" })
    expect(finite(fitCamera(p, { width: 0, height: 0 }))).toBe(true)
  })

  it("clamps the empty-project zoom", () => {
    const tiny = fitCamera(base(), { width: 10, height: 10 })
    expect(tiny.zoom).toBe(0.05)
    expect(fitCamera(base(), { width: 1e6, height: 1e6 }).zoom).toBe(20)
  })

  it("copes with padding larger than the viewport", () => {
    const p = base()
    p.objects.push({ id: "o", kind: "block", x: 0, y: 0, w: 100, h: 100, rotation: 0, color: "#fff" })
    const c = fitCamera(p, { width: 50, height: 50 }, 500)
    expect(finite(c)).toBe(true)
    const centre = worldToScreen(c, { x: 0, y: 0 })
    expect(centre.x).toBeCloseTo(25)
  })

  it("fits the background rect when its size is given", () => {
    const p = base()
    p.background = { image: "x", pxPerCm: 1, x: 0, y: 0, opacity: 1, locked: false }
    const c = fitCamera(p, vp, 0, { w: 1600, h: 1200 })
    expect(c.zoom).toBeCloseTo(0.5)
    expect(c.x).toBeCloseTo(0)
  })
})
