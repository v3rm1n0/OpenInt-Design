import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Project } from "@/model/types"
import { flushAutosave, useProject } from "./projectStore"
import { loadProject, saveProject } from "./library"
import { getDb } from "./db"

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

  it("flushAutosave writes a pending edit without waiting for the debounce", async () => {
    s().load({ ...empty(), id: "flushNow" })
    s().rename("quick")
    await flushAutosave()
    expect((await (await getDb()).get("projects", "flushNow"))?.name).toBe("quick")
  })

  it("flushes on pagehide and when the page becomes hidden", async () => {
    s().load({ ...empty(), id: "hide" })
    s().rename("one")
    window.dispatchEvent(new Event("pagehide"))
    await vi.waitFor(async () => expect((await (await getDb()).get("projects", "hide"))?.name).toBe("one"), { timeout: 300 })
    s().rename("two")
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true })
    document.dispatchEvent(new Event("visibilitychange"))
    Reflect.deleteProperty(document, "visibilityState")
    await vi.waitFor(async () => expect((await (await getDb()).get("projects", "hide"))?.name).toBe("two"), { timeout: 300 })
  })

  it("loadProject waits for a save that is still in flight", async () => {
    const db = await getDb()
    const put = db.put.bind(db)
    const spy = vi.spyOn(db, "put").mockImplementation(async (...a: Parameters<typeof put>) => {
      await new Promise((r) => setTimeout(r, 80))
      return put(...a)
    })
    void saveProject({ ...empty(), id: "slowSave", name: "new" })
    expect((await loadProject("slowSave"))?.name).toBe("new")
    spy.mockRestore()
  })

  it("persists once after the first successful save", async () => {
    const persist = vi.fn().mockResolvedValue(true)
    vi.stubGlobal("navigator", { ...navigator, storage: { persist } })
    vi.resetModules()
    const mod = await import("./projectStore")
    mod.useProject.getState().load({ ...empty(), id: "persisted" })
    mod.useProject.getState().rename("a")
    await mod.flushAutosave()
    mod.useProject.getState().rename("b")
    await mod.flushAutosave()
    expect(persist).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it("applyCalibration rescales background and drawing in one undo step", () => {
    const before = {
      ...empty(),
      id: "cal",
      background: { image: "data:image/png;base64,AAAA", pxPerCm: 2, x: -20, y: 10, opacity: 0.5, locked: false },
      walls: [{ id: "w", a: { x: 140, y: 50 }, b: { x: 300, y: 130 }, thickness: 10, color: "#999" }],
      openings: [{ id: "o", wallId: "w", offset: 20, width: 30, kind: "door" as const, color: "#444" }],
      objects: [{ id: "b", kind: "block" as const, x: 220, y: 90, w: 40, h: 20, rotation: 0, color: "#c80" }],
    }
    s().load(before)
    const bg = { ...before.background, pxPerCm: 0.8, x: -200, y: -50 }
    s().applyCalibration(bg, { p1: { x: 100, y: 50 }, factor: 2.5 })
    const p = s().project!
    expect(p.background).toEqual(bg)
    expect(p.walls[0].b).toEqual({ x: 600, y: 250 })
    expect(p.openings[0]).toMatchObject({ offset: 50, width: 75 })
    expect(p.objects[0]).toMatchObject({ x: 400, y: 150, w: 100, h: 50 })
    expect(s().past).toHaveLength(1)
    s().undo()
    expect(s().project).toEqual(before)
    s().redo()
    expect(s().project!.walls[0].b).toEqual({ x: 600, y: 250 })
  })

  it("applyCalibration without a scale only changes the background", () => {
    s().load({ ...empty(), id: "cal2", walls: [{ id: "w", a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, thickness: 10, color: "#999" }] })
    s().applyCalibration({ image: "data:image/png;base64,AAAA", pxPerCm: 3, x: 0, y: 0, opacity: 1, locked: false })
    expect(s().project!.walls[0].b).toEqual({ x: 100, y: 0 })
    expect(s().project!.background!.pxPerCm).toBe(3)
  })
})
