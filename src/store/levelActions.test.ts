import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { useEditorUi } from "@/editor/editorUi"
import type { Project } from "@/model/types"
import { useProject } from "./projectStore"

const empty = (): Project => ({ version: 1, id: "p1", name: "P", unit: "cm", walls: [], openings: [], objects: [] })
const s = () => useProject.getState()

beforeEach(() => s().load(empty()))
afterEach(() => useEditorUi.getState().setLevel(0))

describe("levels", () => {
  it("adds a storey, switches to it and stamps new elements", () => {
    s().addLevel()
    expect(s().project!.levels).toBe(2)
    expect(useEditorUi.getState().level).toBe(1)
    const id = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().addObject({ id: "f", kind: "pane", x: 0, y: 0, w: 100, h: 100, rotation: 0, color: "#ccc" })
    expect(s().project!.walls.find((w) => w.id === id)!.level).toBe(1)
    expect(s().project!.objects[0].level).toBe(1)
  })

  it("leaves ground-floor elements unmarked", () => {
    const id = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    expect("level" in s().project!.walls.find((w) => w.id === id)!).toBe(false)
  })

  it("only joins wall endpoints on the same storey", () => {
    const ground = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().addLevel()
    const upper = s().addWall({ x: 0, y: 0 }, { x: 0, y: 100 })!
    s().moveWallEndpoint(upper, "a", { x: 5, y: 5 })
    expect(s().project!.walls.find((w) => w.id === ground)!.a).toEqual({ x: 0, y: 0 })
  })

  it("removes a storey with its contents in one undo step", () => {
    s().addLevel()
    s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })
    s().removeLevel(1)
    expect(s().project!.levels).toBeUndefined()
    expect(s().project!.walls).toEqual([])
    expect(useEditorUi.getState().level).toBe(0)
    s().undo()
    expect(s().project!.walls).toHaveLength(1)
  })
})
