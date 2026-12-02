import { describe, expect, it } from "vitest"
import type { Project } from "@/model/types"
import { hitScene } from "./hitTest"

const project: Project = {
  version: 1,
  id: "p",
  name: "P",
  unit: "cm",
  walls: [{ id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 20, color: "#999" }],
  openings: [{ id: "d1", wallId: "w1", offset: 100, width: 90, kind: "door", color: "#a07" }],
  objects: [{ id: "o1", kind: "block", x: 300, y: 0, w: 60, h: 60, rotation: 0, color: "#ccc" }],
}

describe("hitScene", () => {
  it("hits a wall within half thickness", () => {
    expect(hitScene(project, { x: 20, y: 9 }, 1)).toEqual({ kind: "wall", id: "w1" })
  })
  it("uses a 10px tolerance on thin walls when zoomed out", () => {
    const thin = { ...project, walls: [{ ...project.walls[0], thickness: 2 }], openings: [] }
    expect(hitScene(thin, { x: 20, y: 18 }, 0.5)).toEqual({ kind: "wall", id: "w1" })
    expect(hitScene(thin, { x: 20, y: 25 }, 0.5)).toBeUndefined()
  })
  it("opening wins over its host wall", () => {
    expect(hitScene(project, { x: 140, y: 0 }, 1)).toEqual({ kind: "opening", id: "d1" })
    expect(hitScene(project, { x: 195, y: 0 }, 1)).toEqual({ kind: "opening", id: "d1" })
    expect(hitScene(project, { x: 215, y: 0 }, 1)).toEqual({ kind: "wall", id: "w1" })
  })
  it("objects win over openings and walls", () => {
    const p = { ...project, objects: [{ ...project.objects[0], x: 140 }] }
    expect(hitScene(p, { x: 140, y: 0 }, 1)).toEqual({ kind: "object", id: "o1" })
  })
  it("returns undefined on empty space", () => {
    expect(hitScene(project, { x: 200, y: 200 }, 1)).toBeUndefined()
  })
  it("picks the topmost of overlapping openings and walls (last wins)", () => {
    const p: Project = {
      ...project,
      walls: [project.walls[0], { id: "w2", a: { x: 0, y: 0 }, b: { x: 0, y: 100 }, thickness: 20, color: "#999" }],
      openings: [],
    }
    expect(hitScene(p, { x: 0, y: 0 }, 1)).toEqual({ kind: "wall", id: "w2" })
  })
})
