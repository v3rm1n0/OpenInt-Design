import { beforeEach, describe, expect, it } from "vitest"
import type { Opening, Project } from "@/model/types"
import { useProject } from "./projectStore"

const empty = (): Project => ({ version: 1, id: "p1", name: "P", unit: "cm", walls: [], openings: [], objects: [] })
const s = () => useProject.getState()
const door = (wallId: string, offset: number, width = 90, id = "d1"): Opening => ({ id, wallId, offset, width, kind: "door", color: "#fff" })
const walls = () => s().project!.walls
const steps = () => s().past.length

beforeEach(() => s().load(empty()))

describe("moveWallEndpoint", () => {
  it("moves connected endpoints within 1cm in one undo step", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    const b = s().addWall({ x: 100.5, y: 0 }, { x: 100, y: 100 })!
    const c = s().addWall({ x: 300, y: 300 }, { x: 400, y: 300 })!
    const before = steps()
    const snapshot = structuredClone(s().project)
    s().moveWallEndpoint(a, "b", { x: 150, y: 20 })
    expect(steps()).toBe(before + 1)
    expect(walls().find((w) => w.id === a)!.b).toEqual({ x: 150, y: 20 })
    expect(walls().find((w) => w.id === b)!.a).toEqual({ x: 150, y: 20 })
    expect(walls().find((w) => w.id === c)!.a).toEqual({ x: 300, y: 300 })
    s().undo()
    expect(s().project).toEqual(snapshot)
  })

  it("re-clamps openings of every affected wall", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })!
    const b = s().addWall({ x: 300, y: 0 }, { x: 300, y: 300 })!
    s().addOpening(door(a, 200, 90, "d1"))
    s().addOpening(door(b, 0, 200, "d2"))
    const before = steps()
    s().moveWallEndpoint(a, "b", { x: 150, y: 0 })
    expect(steps()).toBe(before + 1)
    const o = s().project!.openings
    expect(o.find((x) => x.id === "d1")).toMatchObject({ offset: 60, width: 90 })
    expect(o.find((x) => x.id === "d2")!.width).toBe(200)
  })

  it("rejects zero-length results and no-op moves", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    const before = steps()
    s().moveWallEndpoint(a, "b", { x: 0.2, y: 0 })
    s().moveWallEndpoint(a, "b", { x: 100, y: 0 })
    expect(steps()).toBe(before)
    expect(walls()[0].b).toEqual({ x: 100, y: 0 })
  })

  it("rejects when a connected wall would collapse", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().addWall({ x: 100, y: 0 }, { x: 150, y: 0 })
    const before = steps()
    s().moveWallEndpoint(a, "b", { x: 150, y: 0 })
    expect(steps()).toBe(before)
  })
})

describe("setWallLength", () => {
  it("keeps a and scales b along the direction", () => {
    const a = s().addWall({ x: 10, y: 10 }, { x: 10, y: 110 })!
    const before = steps()
    s().setWallLength(a, 250)
    expect(steps()).toBe(before + 1)
    expect(walls()[0].a).toEqual({ x: 10, y: 10 })
    expect(walls()[0].b.x).toBeCloseTo(10)
    expect(walls()[0].b.y).toBeCloseTo(260)
  })
  it("rejects <1, NaN and unchanged", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    const before = steps()
    s().setWallLength(a, 0)
    s().setWallLength(a, -5)
    s().setWallLength(a, NaN)
    s().setWallLength(a, 100)
    expect(steps()).toBe(before)
  })
  it("accepts exactly 1cm", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().setWallLength(a, 1)
    expect(walls()[0].b.x).toBeCloseTo(1)
  })
})

describe("updateWall re-clamp", () => {
  it("re-clamps openings in the same step when endpoints change", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })!
    s().addOpening(door(a, 200, 90))
    const before = steps()
    s().updateWall(a, { b: { x: 100, y: 0 } })
    expect(steps()).toBe(before + 1)
    expect(s().project!.openings[0]).toMatchObject({ offset: 10, width: 90 })
  })
})

describe("duplicateSelection", () => {
  it("duplicates objects offset +20 and selects the copies in one step", () => {
    s().addObject({ id: "o1", kind: "block", x: 0, y: 0, w: 10, h: 10, rotation: 0, color: "#ccc" })
    s().select(["o1"])
    const before = steps()
    s().duplicateSelection()
    expect(steps()).toBe(before + 1)
    const objs = s().project!.objects
    expect(objs).toHaveLength(2)
    expect(objs[1]).toMatchObject({ x: 20, y: 20, kind: "block" })
    expect(objs[1].id).not.toBe("o1")
    expect(s().selection).toEqual([objs[1].id])
  })
  it("duplicates walls without openings", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().addOpening(door(a, 0))
    s().select([a])
    s().duplicateSelection()
    expect(walls()).toHaveLength(2)
    expect(walls()[1].a).toEqual({ x: 20, y: 20 })
    expect(s().project!.openings).toHaveLength(1)
    expect(s().selection).toEqual([walls()[1].id])
  })
  it("is a no-op for openings only or empty selection", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().addOpening(door(a, 0))
    const before = steps()
    s().select([])
    s().duplicateSelection()
    s().select(["d1"])
    s().duplicateSelection()
    expect(steps()).toBe(before)
  })
})

describe("setColor", () => {
  it("paints every id in one step and ignores no-ops", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().addObject({ id: "o1", kind: "block", x: 0, y: 0, w: 10, h: 10, rotation: 0, color: "#ccc" })
    const before = steps()
    s().setColor([a, "o1"], "#123456")
    expect(steps()).toBe(before + 1)
    expect(walls()[0].color).toBe("#123456")
    expect(s().project!.objects[0].color).toBe("#123456")
    s().setColor([a, "o1"], "#123456")
    expect(steps()).toBe(before + 1)
  })
})

describe("opening overlap on resize", () => {
  const setup = () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })!
    s().addOpening(door(a, 10, 90, "d1"))
    s().addOpening(door(a, 200, 90, "d2"))
    return a
  }
  it("rejects an endpoint move that would make openings overlap", () => {
    const a = setup()
    const before = steps()
    expect(s().moveWallEndpoint(a, "b", { x: 150, y: 0 })).toBe("overlap")
    expect(steps()).toBe(before)
    expect(walls()[0].b).toEqual({ x: 300, y: 0 })
  })
  it("rejects setWallLength and updateWall endpoint patches likewise", () => {
    const a = setup()
    const before = steps()
    expect(s().setWallLength(a, 150)).toBe("overlap")
    s().updateWall(a, { b: { x: 150, y: 0 } })
    expect(steps()).toBe(before)
  })
  it("setWallLength success undoes both walls and openings exactly", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })!
    s().addOpening(door(a, 200, 90, "d1"))
    const snapshot = structuredClone(s().project)
    expect(s().setWallLength(a, 150)).toBe("moved")
    expect(s().project!.openings[0].offset).toBe(60)
    s().undo()
    expect(s().project).toEqual(snapshot)
  })
})

describe("no-op update guard", () => {
  it("does not add history when the patch changes nothing", () => {
    const a = s().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })!
    s().addObject({ id: "o1", kind: "block", x: 0, y: 0, w: 10, h: 10, rotation: 0, color: "#ccc" })
    s().addOpening(door(a, 10, 90, "d1"))
    const before = steps()
    s().updateWall(a, { thickness: 10, height: undefined, b: { x: 300, y: 0 } })
    s().updateObject("o1", { w: 10 })
    s().updateOpening("d1", { offset: 10 })
    expect(steps()).toBe(before)
  })
})
