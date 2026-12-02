import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Project } from "@/model/types"
import { useProject } from "./projectStore"

const empty = (): Project => ({
  version: 1,
  id: "p1",
  name: "P",
  unit: "cm",
  walls: [],
  openings: [],
  objects: [],
})

const s = () => useProject.getState()

beforeEach(() => {
  s().load(empty())
})

describe("projectStore", () => {
  it("addWall then undo removes it and redo restores", () => {
    s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })
    expect(s().project!.walls).toHaveLength(1)
    s().undo()
    expect(s().project!.walls).toHaveLength(0)
    s().redo()
    expect(s().project!.walls).toHaveLength(1)
  })

  it("ignores invalid walls without a history entry", () => {
    s().addWall({ x: 5, y: 5 }, { x: 5, y: 5 })
    expect(s().project!.walls).toHaveLength(0)
    s().undo()
    expect(s().project!.walls).toHaveLength(0)
  })

  it("removing a wall cascades its openings", () => {
    const id = s().addWall({ x: 0, y: 0 }, { x: 300, y: 0 })!
    for (const offset of [50, 150]) {
      s().addOpening({
        id: crypto.randomUUID(),
        wallId: id,
        offset,
        width: 80,
        kind: "door",
        color: "#fff",
      })
    }
    expect(s().project!.openings).toHaveLength(2)
    s().remove([id])
    expect(s().project!.walls).toHaveLength(0)
    expect(s().project!.openings).toHaveLength(0)
    s().undo()
    expect(s().project!.openings).toHaveLength(2)
  })

  it("selection is not history and load resets history", () => {
    s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })
    s().select(["a"])
    s().undo()
    expect(s().project!.walls).toHaveLength(0)
    s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })
    s().load(empty())
    s().undo()
    expect(s().project!.walls).toHaveLength(0)
    expect(s().selection).toEqual([])
  })

  it("caps history at 200", () => {
    for (let i = 0; i < 205; i++) s().rename(`n${i}`)
    for (let i = 0; i < 300; i++) s().undo()
    expect(s().project!.name).toBe("n4")
  })

  it("edit after undo clears redo", () => {
    s().rename("a")
    s().undo()
    s().rename("b")
    s().redo()
    expect(s().project!.name).toBe("b")
  })

  it("autosave flags persistence failure instead of throwing", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("indexedDB", undefined)
    s().rename("z")
    await vi.advanceTimersByTimeAsync(600)
    expect(s().persistenceOk).toBe(false)
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
})
