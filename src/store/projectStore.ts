import { create } from "zustand"
import { isValidWall } from "@/model/geometry"
import type { Background, Obj, Opening, Project, Unit, Vec2, Wall } from "@/model/types"
import { pushCapped } from "./history"
import { persistenceAvailable, saveProject } from "./library"

interface State {
  project: Project | null
  selection: string[]
  past: Project[]
  future: Project[]
  persistenceOk: boolean
}

interface Actions {
  load: (p: Project) => void
  addWall: (a: Vec2, b: Vec2) => string | undefined
  updateWall: (id: string, patch: Partial<Omit<Wall, "id">>) => void
  addOpening: (o: Opening) => void
  updateOpening: (id: string, patch: Partial<Omit<Opening, "id">>) => void
  addObject: (o: Obj) => void
  updateObject: (id: string, patch: Partial<Omit<Obj, "id">>) => void
  remove: (ids: string[]) => void
  setBackground: (bg: Background | undefined) => void
  rename: (name: string) => void
  setUnit: (unit: Unit) => void
  undo: () => void
  redo: () => void
  select: (ids: string[]) => void
}

const DEFAULT_WALL = { thickness: 10, color: "#9ca3af" }

export const useProject = create<State & Actions>()((set, get) => {
  // Every mutation goes through here so it is exactly one undo step.
  const commit = (fn: (p: Project) => Project) => {
    const { project, past } = get()
    if (!project) return
    set({ project: fn(project), past: pushCapped(past, project), future: [] })
  }

  const patchIn = <T extends { id: string }>(list: T[], id: string, patch: Partial<Omit<NoInfer<T>, "id">>) =>
    list.map((x) => (x.id === id ? { ...x, ...patch } : x))

  return {
    project: null,
    selection: [],
    past: [],
    future: [],
    persistenceOk: true,

    load: (p) => set({ project: p, selection: [], past: [], future: [] }),

    addWall: (a, b) => {
      if (!get().project || !isValidWall(a, b)) return undefined
      const id = crypto.randomUUID()
      commit((p) => ({ ...p, walls: [...p.walls, { id, a, b, ...DEFAULT_WALL }] }))
      return id
    },
    updateWall: (id, patch) =>
      commit((p) => ({ ...p, walls: patchIn(p.walls, id, patch) })),
    addOpening: (o) => commit((p) => ({ ...p, openings: [...p.openings, o] })),
    updateOpening: (id, patch) =>
      commit((p) => ({ ...p, openings: patchIn(p.openings, id, patch) })),
    addObject: (o) => commit((p) => ({ ...p, objects: [...p.objects, o] })),
    updateObject: (id, patch) =>
      commit((p) => ({ ...p, objects: patchIn(p.objects, id, patch) })),
    remove: (ids) => {
      if (ids.length === 0) return
      const gone = new Set(ids)
      commit((p) => ({
        ...p,
        walls: p.walls.filter((w) => !gone.has(w.id)),
        openings: p.openings.filter((o) => !gone.has(o.id) && !gone.has(o.wallId)),
        objects: p.objects.filter((o) => !gone.has(o.id)),
      }))
      set((s) => ({ selection: s.selection.filter((id) => !gone.has(id)) }))
    },
    setBackground: (background) => commit((p) => ({ ...p, background })),
    rename: (name) => commit((p) => ({ ...p, name })),
    setUnit: (unit) => commit((p) => ({ ...p, unit })),

    undo: () => {
      const { project, past, future } = get()
      if (!project || past.length === 0) return
      set({
        project: past[past.length - 1],
        past: past.slice(0, -1),
        future: [project, ...future],
      })
    },
    redo: () => {
      const { project, past, future } = get()
      if (!project || future.length === 0) return
      set({ project: future[0], past: pushCapped(past, project), future: future.slice(1) })
    },
    select: (selection) => set({ selection }),
  }
})

const AUTOSAVE_MS = 500
let timer: ReturnType<typeof setTimeout> | undefined

useProject.subscribe((state, prev) => {
  if (!state.project || state.project === prev.project) return
  clearTimeout(timer)
  timer = setTimeout(async () => {
    const project = useProject.getState().project
    if (!project) return
    let ok = persistenceAvailable()
    if (ok) {
      try {
        await saveProject(project)
      } catch {
        ok = false
      }
    }
    if (useProject.getState().persistenceOk !== ok) useProject.setState({ persistenceOk: ok })
  }, AUTOSAVE_MS)
})
