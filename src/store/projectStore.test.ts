import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Project } from "@/model/types"
import { useProject } from "./projectStore"
import { loadProject } from "./library"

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

  it("flushes pending autosave when switching projects", async () => {
    s().load({ ...empty(), id: "flushA" })
    s().rename("edited")
    s().load({ ...empty(), id: "flushB" })
    await new Promise((r) => setTimeout(r, 50))
    expect((await loadProject("flushA"))?.name).toBe("edited")
  })

  it("does not save merely because load ran", async () => {
    s().load({ ...empty(), id: "untouched" })
    await new Promise((r) => setTimeout(r, 700))
    expect(await loadProject("untouched")).toBeUndefined()
  })

  it("prunes selection on undo and redo", () => {
    const id = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().select([id])
    s().undo()
    expect(s().selection).toEqual([])
    s().redo()
    s().select([id])
    s().redo()
    expect(s().selection).toEqual([id])
  })

  it("ignores openings on missing walls and unknown-id edits", () => {
    s().addOpening({ id: "o", wallId: "nope", offset: 0, width: 50, kind: "door", color: "#fff" })
    expect(s().project!.openings).toHaveLength(0)
    s().updateWall("nope", { color: "#000" })
    s().updateOpening("nope", { width: 1 })
    s().updateObject("nope", { w: 1 })
    s().remove(["nope"])
    s().undo()
    expect(s().past).toHaveLength(0)
  })

  it("rejects a wall patch that makes it invalid", () => {
    const id = s().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })!
    s().updateWall(id, { b: { x: 0, y: 0 } })
    expect(s().project!.walls[0].b).toEqual({ x: 100, y: 0 })
    expect(s().past).toHaveLength(1)
  })

  it("survives a runtime IndexedDB failure", async () => {
    vi.resetModules()
    vi.useFakeTimers()
    const spy = vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new Error("boom")
    })
    const mod = await import("./projectStore")
    mod.useProject.getState().load(empty())
    expect(mod.useProject.getState().persistenceOk).toBe(true)
    mod.useProject.getState().rename("still works")
    await vi.advanceTimersByTimeAsync(600)
    expect(mod.useProject.getState().persistenceOk).toBe(false)
    expect(mod.useProject.getState().project!.name).toBe("still works")
    spy.mockRestore()
    vi.useRealTimers()
  })

  it("flips persistenceOk when opening the db hangs", async () => {
    vi.resetModules()
    vi.useFakeTimers()
    const spy = vi.spyOn(indexedDB, "open").mockImplementation(() => new IDBOpenDBRequest())
    const mod = await import("./projectStore")
    mod.useProject.getState().load(empty())
    mod.useProject.getState().rename("x")
    await vi.advanceTimersByTimeAsync(4000)
    expect(spy).toHaveBeenCalled()
    expect(mod.useProject.getState().persistenceOk).toBe(false)
    spy.mockRestore()
    vi.useRealTimers()
  })
})
