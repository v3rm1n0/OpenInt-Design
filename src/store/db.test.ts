import { afterEach, describe, expect, it, vi } from "vitest"
import type { Project } from "@/model/types"
import {
  deleteProject,
  listProjects,
  loadProject,
  persistenceAvailable,
  saveProject,
} from "./library"

const mk = (id: string, name: string): Project => ({
  version: 1,
  id,
  name,
  unit: "cm",
  walls: [],
  openings: [],
  objects: [],
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe("library", () => {
  it("round trips save/list/load/delete", async () => {
    const a = mk("a", "A")
    await saveProject(a)
    expect(await loadProject("a")).toEqual(a)
    expect((await listProjects()).map((p) => p.id)).toContain("a")
    await deleteProject("a")
    expect(await loadProject("a")).toBeUndefined()
    expect((await listProjects()).map((p) => p.id)).not.toContain("a")
  })

  it("lists newest first", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(1000)
    await saveProject(mk("old", "Old"))
    vi.setSystemTime(2000)
    await saveProject(mk("new", "New"))
    const ids = (await listProjects()).map((p) => p.id)
    expect(ids.indexOf("new")).toBeLessThan(ids.indexOf("old"))
    const entry = (await listProjects()).find((p) => p.id === "new")
    expect(entry).toEqual({ id: "new", name: "New", updatedAt: 2000 })
  })

  it("degrades gracefully without indexedDB", async () => {
    vi.stubGlobal("indexedDB", undefined)
    expect(persistenceAvailable()).toBe(false)
    await expect(saveProject(mk("x", "X"))).resolves.toBeUndefined()
  })

  it("keeps projects in memory for the session without indexedDB", async () => {
    vi.stubGlobal("indexedDB", undefined)
    await saveProject(mk("mem1", "Mem"))
    expect((await loadProject("mem1"))?.name).toBe("Mem")
    expect((await listProjects()).map((p) => p.id)).toContain("mem1")
    await deleteProject("mem1")
    expect(await loadProject("mem1")).toBeUndefined()
  })
})
