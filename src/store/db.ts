import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import type { Project } from "@/model/types"

export type ProjectRecord = Project & { updatedAt: number }

interface Schema extends DBSchema {
  projects: { key: string; value: ProjectRecord }
}

let dbPromise: Promise<IDBPDatabase<Schema>> | undefined

export function getDb(): Promise<IDBPDatabase<Schema>> {
  dbPromise ??= openDB<Schema>("openint-design", 1, {
    upgrade(db) {
      db.createObjectStore("projects", { keyPath: "id" })
    },
  }).catch((e) => {
    dbPromise = undefined
    throw e
  })
  return dbPromise
}
