import { describe, expect, it } from "vitest"
import { screenToWorld, worldToScreen, zoomAt, type Camera } from "./camera"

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
