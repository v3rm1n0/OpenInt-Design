import type { Project } from "@/model/types"
import { getDb, type ProjectRecord } from "./db"

export interface ProjectSummary {
  id: string
  name: string
  updatedAt: number
}

export function persistenceAvailable(): boolean {
  return typeof indexedDB !== "undefined"
}

export async function saveProject(p: Project): Promise<void> {
  if (!persistenceAvailable()) return
  const db = await getDb()
  await db.put("projects", { ...p, updatedAt: Date.now() })
}

export async function loadProject(id: string): Promise<Project | undefined> {
  if (!persistenceAvailable()) return undefined
  const rec = (await (await getDb()).get("projects", id)) as ProjectRecord | undefined
  if (!rec) return undefined
  const { updatedAt: _updatedAt, ...project } = rec
  return project
}

export async function deleteProject(id: string): Promise<void> {
  if (!persistenceAvailable()) return
  await (await getDb()).delete("projects", id)
}

export async function listProjects(): Promise<ProjectSummary[]> {
  if (!persistenceAvailable()) return []
  const all = await (await getDb()).getAll("projects")
  return all
    .map(({ id, name, updatedAt }) => ({ id, name, updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}
