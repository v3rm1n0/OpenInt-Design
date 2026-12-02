import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import type { Project } from "@/model/types"

export type ProjectRecord = Project & { updatedAt: number }

interface Schema extends DBSchema {
  projects: { key: string; value: ProjectRecord }
}

const OPEN_TIMEOUT_MS = 3000

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("IndexedDB open timed out")), ms)
    p.then(resolve, reject).finally(() => clearTimeout(t))
  })
}

let dbPromise: Promise<IDBPDatabase<Schema>> | undefined

export function getDb(): Promise<IDBPDatabase<Schema>> {
  if (dbPromise) return dbPromise
  const p = withTimeout(
    openDB<Schema>("openint-design", 1, {
      upgrade(db) {
        db.createObjectStore("projects", { keyPath: "id" })
      },
    }),
    OPEN_TIMEOUT_MS,
  )
  dbPromise = p
  p.catch(() => {
    if (dbPromise === p) dbPromise = undefined
  })
  return p
}
