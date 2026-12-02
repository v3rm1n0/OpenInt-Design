import type { Project } from "@/model/types"
import { getDb, type ProjectRecord } from "./db"

export interface ProjectSummary {
  id: string
  name: string
  updatedAt: number
}

// Session-only fallback used when IndexedDB is missing or fails, so create/import still work.
const memory = new Map<string, ProjectRecord>()
let degraded = false

export function persistenceAvailable(): boolean {
  return typeof indexedDB !== "undefined" && !degraded
}

type Db = Awaited<ReturnType<typeof getDb>>

async function withStore<T>(useDb: (db: Db) => Promise<T>, useMemory: () => T): Promise<T> {
  if (typeof indexedDB === "undefined") return useMemory()
  try {
    const result = await useDb(await getDb())
    degraded = false
    return result
  } catch {
    degraded = true
    return useMemory()
  }
}

export function saveProject(p: Project): Promise<void> {
  const rec: ProjectRecord = { ...p, updatedAt: Date.now() }
  return withStore(
    async (db) => {
      await db.put("projects", rec)
    },
    () => {
      memory.set(p.id, rec)
    },
  )
}

function strip(rec: ProjectRecord | undefined): Project | undefined {
  if (!rec) return undefined
  const { updatedAt: _updatedAt, ...project } = rec
  return project
}

export function loadProject(id: string): Promise<Project | undefined> {
  return withStore(
    async (db) => strip(await db.get("projects", id)),
    () => strip(memory.get(id)),
  )
}

export function deleteProject(id: string): Promise<void> {
  return withStore(
    async (db) => {
      await db.delete("projects", id)
    },
    () => {
      memory.delete(id)
    },
  )
}

function summarize(all: ProjectRecord[]): ProjectSummary[] {
  return all
    .map(({ id, name, updatedAt }) => ({ id, name, updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export function listProjects(): Promise<ProjectSummary[]> {
  return withStore(
    async (db) => summarize(await db.getAll("projects")),
    () => summarize([...memory.values()]),
  )
}
