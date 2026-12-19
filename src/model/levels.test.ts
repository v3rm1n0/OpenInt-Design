import { describe, expect, it } from "vitest"
import { levelCount, levelElevation, projectAtLevel, withoutLevel } from "./levels"
import { migrate } from "./migrate"
import type { Project } from "./types"

const wall = (id: string, level?: number, height?: number) => ({ id, a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, thickness: 10, color: "#999999", height, ...(level ? { level } : {}) })

const base: Project = {
  version: 1,
  id: "p",
  name: "P",
  unit: "cm",
  levels: 3,
  walls: [wall("w0"), wall("w1", 1, 300), wall("w2", 2)],
  openings: [{ id: "d1", wallId: "w1", offset: 10, width: 80, kind: "door", color: "#999999" }],
  objects: [
    { id: "f0", kind: "pane", x: 0, y: 0, w: 100, h: 100, rotation: 0, color: "#cccccc" },
    { id: "b2", kind: "block", x: 0, y: 0, w: 10, h: 10, rotation: 0, color: "#cccccc", level: 2 },
  ],
}

describe("levels", () => {
  it("counts one storey by default", () => {
    expect(levelCount({ ...base, levels: undefined })).toBe(1)
  })

  it("filters walls, their openings and objects to one storey", () => {
    const l1 = projectAtLevel(base, 1)
    expect(l1.walls.map((w) => w.id)).toEqual(["w1"])
    expect(l1.openings.map((o) => o.id)).toEqual(["d1"])
    expect(l1.objects).toEqual([])
    expect(projectAtLevel(base, 0).openings).toEqual([])
    expect(projectAtLevel(base, 2).objects.map((o) => o.id)).toEqual(["b2"])
  })

  it("stacks storeys by the tallest wall beneath", () => {
    expect(levelElevation(base, 0)).toBe(0)
    expect(levelElevation(base, 1)).toBe(250)
    expect(levelElevation(base, 2)).toBe(550)
  })

  it("removes a storey and shifts the ones above down", () => {
    const next = withoutLevel(base, 1)
    expect(next.levels).toBe(2)
    expect(next.walls.map((w) => [w.id, w.level])).toEqual([["w0", undefined], ["w2", 1]])
    expect(next.openings).toEqual([])
    expect(next.objects.find((o) => o.id === "b2")?.level).toBe(1)
    expect(withoutLevel(next, 1).levels).toBeUndefined()
  })

  it("round-trips through migrate and clamps stray storeys", () => {
    expect(migrate(JSON.parse(JSON.stringify(base)))).toEqual(base)
    const raw = JSON.parse(JSON.stringify({ ...base, levels: 2 }))
    expect(migrate(raw).walls.find((w) => w.id === "w2")?.level).toBe(1)
  })
})
