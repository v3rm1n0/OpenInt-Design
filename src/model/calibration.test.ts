import { describe, expect, it } from "vitest"
import { applyCalibration, calibrationFactor, imagePoint, scaleProjectAbout, worldPoint } from "./calibration"
import type { Background, Project } from "./types"

const bg: Background = { image: "data:image/png;base64,AAAA", pxPerCm: 2, x: -20, y: 10, opacity: 0.5, locked: false }
const project = (): Project => ({
  version: 1,
  id: "p",
  name: "P",
  unit: "cm",
  background: bg,
  walls: [{ id: "w", a: { x: 140, y: 50 }, b: { x: 300, y: 130 }, thickness: 10, height: 240, color: "#999" }],
  openings: [{ id: "o", wallId: "w", offset: 20, width: 30, kind: "door", color: "#444" }],
  objects: [{ id: "b", kind: "block", x: 220, y: 90, w: 40, h: 20, rotation: 30, height: 80, color: "#c80" }],
})

describe("scaleProjectAbout", () => {
  const p1 = { x: 100, y: 50 }
  const p2 = { x: 300, y: 50 }

  it("scales the drawing by the same factor the image changes size, about the first point", () => {
    const next = applyCalibration(bg, p1, p2, 500)
    const f = calibrationFactor(bg, next)
    expect(next.pxPerCm).toBeCloseTo(0.8)
    expect(f).toBeCloseTo(2.5)
    // A pixel's world position moves exactly as scaleProjectAbout moves a drawn point there.
    for (const pixel of [{ x: 0, y: 0 }, { x: 240, y: 80 }, { x: 640, y: 80 }, { x: 333, y: 77 }]) {
      const before = worldPoint(bg, pixel)
      const after = worldPoint(next, pixel)
      expect(after.x).toBeCloseTo(p1.x + (before.x - p1.x) * f)
      expect(after.y).toBeCloseTo(p1.y + (before.y - p1.y) * f)
    }
    expect(imagePoint(next, p1)).toEqual(imagePoint(bg, p1))
  })

  it("moves wall ends, openings and objects; keeps thickness, heights and rotation", () => {
    const out = scaleProjectAbout(project(), p1, 2.5)
    expect(out.walls[0].a).toEqual({ x: 200, y: 50 })
    expect(out.walls[0].b).toEqual({ x: 600, y: 250 })
    expect(out.walls[0]).toMatchObject({ thickness: 10, height: 240 })
    expect(out.openings[0]).toMatchObject({ offset: 50, width: 75, wallId: "w" })
    expect(out.objects[0]).toMatchObject({ x: 400, y: 150, w: 100, h: 50, rotation: 30, height: 80 })
  })

  it("leaves the first point fixed and does not mutate its input", () => {
    const src = project()
    src.walls[0].a = { ...p1 }
    const out = scaleProjectAbout(src, p1, 0.4)
    expect(out.walls[0].a).toEqual(p1)
    expect(src.walls[0].b).toEqual({ x: 300, y: 130 })
  })

  it("rejects a non-positive factor", () => {
    expect(() => scaleProjectAbout(project(), p1, 0)).toThrow(RangeError)
    expect(() => scaleProjectAbout(project(), p1, NaN)).toThrow(RangeError)
  })
})
