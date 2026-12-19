import { create } from "zustand"
import { clampOpening, isValidWall, openingsOverlap, planEndpointMove } from "@/model/geometry"
import { scaleProjectAbout } from "@/model/calibration"
import { MAX_LEVELS, levelCount, levelOf, projectAtLevel, withoutLevel } from "@/model/levels"
import { useEditorUi } from "@/editor/editorUi"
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

export type MoveResult = "moved" | "unchanged" | "zero-length" | "overlap"

interface Actions {
  load: (p: Project) => void
  unload: () => void
  addWall: (a: Vec2, b: Vec2) => string | undefined
  updateWall: (id: string, patch: Partial<Omit<Wall, "id">>) => void
  moveWallEndpoint: (id: string, which: "a" | "b", to: Vec2) => MoveResult
  setWallLength: (id: string, lengthCm: number) => MoveResult
  duplicateSelection: () => void
  setColor: (ids: string[], color: string) => void
  addOpening: (o: Opening) => string | undefined
  updateOpening: (id: string, patch: Partial<Omit<Opening, "id">>) => void
  addObject: (o: Obj) => void
  updateObject: (id: string, patch: Partial<Omit<Obj, "id">>) => void
  remove: (ids: string[]) => void
  setBackground: (bg: Background | undefined) => void
  /** Sets the calibrated background and, when `scale` is given, rescales the drawing with it as one undo step. */
  applyCalibration: (bg: Background, scale?: { p1: Vec2; factor: number }) => void
  addLevel: () => void
  /** Removes a storey and everything on it; storeys above move down. */
  removeLevel: (n: number) => void
  rename: (name: string) => void
  setUnit: (unit: Unit) => void
  undo: () => void
  redo: () => void
  select: (ids: string[]) => void
}

const AUTOSAVE_MS = 500
let timer: ReturnType<typeof setTimeout> | undefined
let dirty = false
let suppressAutosave = false

const pruneSelection = (sel: string[], p: Project) => {
  const ids = new Set([
    ...p.walls.map((x) => x.id),
    ...p.openings.map((x) => x.id),
    ...p.objects.map((x) => x.id),
  ])
  return sel.filter((id) => ids.has(id))
}

let askedPersist = false
let lastSave: Promise<void> = Promise.resolve()

async function persist(project: Project) {
  await saveProject(project)
  const ok = persistenceAvailable()
  if (useProject.getState().persistenceOk !== ok) useProject.setState({ persistenceOk: ok })
  if (ok && !askedPersist) {
    askedPersist = true
    try {
      await navigator.storage?.persist?.()
    } catch {
      // best effort: the browser may refuse or not support it
    }
  }
}

/** Writes any pending edit now; resolves once it (and any earlier save) has settled. */
export function flushAutosave(): Promise<void> {
  clearTimeout(timer)
  timer = undefined
  const project = useProject.getState().project
  if (dirty && project) lastSave = persist(project).catch(() => {})
  dirty = false
  return lastSave
}

const DUPLICATE_OFFSET = 20

const unchanged = <T extends object>(entity: T, patch: Partial<T>) =>
  Object.entries(patch).every(([k, v]) => JSON.stringify(entity[k as keyof T]) === JSON.stringify(v))

const reclamp = (p: Project, wallIds: Set<string>): Project => ({
  ...p,
  openings: p.openings.map((o) => {
    const w = wallIds.has(o.wallId) ? p.walls.find((x) => x.id === o.wallId) : undefined
    return w ? clampOpening(o, w) : o
  }),
})

/** New elements land on the storey being edited; ground-floor elements stay unmarked. */
const onLevel = () => {
  const level = useEditorUi.getState().level
  return level > 0 ? { level } : {}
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
    persistenceOk: persistenceAvailable(),

    load: (p) => {
      flushAutosave()
      suppressAutosave = true
      set({ project: p, selection: [], past: [], future: [] })
      suppressAutosave = false
    },

    unload: () => {
      flushAutosave()
      suppressAutosave = true
      set({ project: null, selection: [], past: [], future: [] })
      suppressAutosave = false
    },

    addWall: (a, b) => {
      if (!get().project || !isValidWall(a, b)) return undefined
      const id = crypto.randomUUID()
      commit((p) => ({ ...p, walls: [...p.walls, { id, a, b, ...DEFAULT_WALL, ...onLevel() }] }))
      return id
    },
    updateWall: (id, patch) => {
      const w = get().project?.walls.find((x) => x.id === id)
      if (!w || !isValidWall(patch.a ?? w.a, patch.b ?? w.b) || unchanged(w, patch)) return
      const moves = !!(patch.a || patch.b)
      if (moves) {
        const next = { ...w, ...patch }
        const clamped = get().project!.openings.filter((o) => o.wallId === id).map((o) => clampOpening(o, next))
        if (openingsOverlap(clamped)) return
      }
      commit((p) => {
        const next = { ...p, walls: patchIn(p.walls, id, patch) }
        return moves ? reclamp(next, new Set([id])) : next
      })
    },
    moveWallEndpoint: (id, which, to) => {
      const p0 = get().project
      const wall = p0?.walls.find((w) => w.id === id)
      const plan = p0 && wall && planEndpointMove(projectAtLevel(p0, levelOf(wall)), id, which, to)
      if (!plan) return "unchanged"
      if ("error" in plan) return plan.error
      const walls = new Map(plan.walls.map((w) => [w.id, w]))
      const openings = new Map(plan.openings.map((o) => [o.id, o]))
      commit((p) => ({
        ...p,
        walls: p.walls.map((w) => walls.get(w.id) ?? w),
        openings: p.openings.map((o) => openings.get(o.id) ?? o),
      }))
      return "moved"
    },
    setWallLength: (id, lengthCm) => {
      const w = get().project?.walls.find((x) => x.id === id)
      if (!w || !Number.isFinite(lengthCm) || lengthCm < 1) return "unchanged"
      const dx = w.b.x - w.a.x
      const dy = w.b.y - w.a.y
      const len = Math.hypot(dx, dy)
      if (len === 0 || Math.abs(len - lengthCm) < 1e-9) return "unchanged"
      return get().moveWallEndpoint(id, "b", { x: w.a.x + (dx / len) * lengthCm, y: w.a.y + (dy / len) * lengthCm })
    },
    setColor: (ids, color) => {
      const p0 = get().project
      if (!p0) return
      const set = new Set(ids)
      const changes = [...p0.walls, ...p0.openings, ...p0.objects].some((x) => set.has(x.id) && x.color !== color)
      if (!changes) return
      const paint = <T extends { id: string; color: string }>(list: T[]) => list.map((x) => (set.has(x.id) ? { ...x, color } : x))
      commit((p) => ({ ...p, walls: paint(p.walls), openings: paint(p.openings), objects: paint(p.objects) }))
    },
    duplicateSelection: () => {
      const { project: p0, selection } = get()
      if (!p0) return
      const sel = new Set(selection)
      const walls = p0.walls.filter((w) => sel.has(w.id))
      const objects = p0.objects.filter((o) => sel.has(o.id))
      if (walls.length === 0 && objects.length === 0) return
      const d = DUPLICATE_OFFSET
      const newWalls = walls.map((w) => ({ ...w, id: crypto.randomUUID(), a: { x: w.a.x + d, y: w.a.y + d }, b: { x: w.b.x + d, y: w.b.y + d } }))
      const newObjects = objects.map((o) => ({ ...o, id: crypto.randomUUID(), x: o.x + d, y: o.y + d }))
      commit((p) => ({ ...p, walls: [...p.walls, ...newWalls], objects: [...p.objects, ...newObjects] }))
      set({ selection: [...newWalls, ...newObjects].map((x) => x.id) })
    },
    addOpening: (o) => {
      if (!get().project?.walls.some((w) => w.id === o.wallId)) return undefined
      commit((p) => ({ ...p, openings: [...p.openings, o] }))
      return o.id
    },
    updateOpening: (id, patch) => {
      const x = get().project?.openings.find((o) => o.id === id)
      if (!x || unchanged(x, patch)) return
      commit((p) => ({ ...p, openings: patchIn(p.openings, id, patch) }))
    },
    addObject: (o) => commit((p) => ({ ...p, objects: [...p.objects, { ...o, ...onLevel() }] })),
    updateObject: (id, patch) => {
      const x = get().project?.objects.find((o) => o.id === id)
      if (!x || unchanged(x, patch)) return
      commit((p) => ({ ...p, objects: patchIn(p.objects, id, patch) }))
    },
    remove: (ids) => {
      const p0 = get().project
      if (!p0) return
      const gone = new Set(ids)
      const exists =
        p0.walls.some((x) => gone.has(x.id)) ||
        p0.openings.some((x) => gone.has(x.id)) ||
        p0.objects.some((x) => gone.has(x.id))
      if (!exists) return
      commit((p) => ({
        ...p,
        walls: p.walls.filter((w) => !gone.has(w.id)),
        openings: p.openings.filter((o) => !gone.has(o.id) && !gone.has(o.wallId)),
        objects: p.objects.filter((o) => !gone.has(o.id)),
      }))
      set((s) => ({ selection: s.selection.filter((id) => !gone.has(id)) }))
    },
    setBackground: (background) => commit((p) => ({ ...p, background })),
    applyCalibration: (background, scale) =>
      commit((p) => ({ ...(scale && scale.factor !== 1 ? scaleProjectAbout(p, scale.p1, scale.factor) : p), background })),
    addLevel: () => {
      const p = get().project
      if (!p || levelCount(p) >= MAX_LEVELS) return
      commit((q) => ({ ...q, levels: levelCount(q) + 1 }))
      useEditorUi.getState().setLevel(levelCount(get().project!) - 1)
      set({ selection: [] })
    },
    removeLevel: (n) => {
      const p = get().project
      if (!p || levelCount(p) === 1 || n < 0 || n >= levelCount(p)) return
      commit((q) => withoutLevel(q, n))
      const ui = useEditorUi.getState()
      ui.setLevel(Math.min(ui.level > n ? ui.level - 1 : ui.level, levelCount(get().project!) - 1))
      set({ selection: [] })
    },
    rename: (name) => commit((p) => ({ ...p, name })),
    setUnit: (unit) => commit((p) => ({ ...p, unit })),

    undo: () => {
      const { project, past, future } = get()
      if (!project || past.length === 0) return
      set({
        project: past[past.length - 1],
        selection: pruneSelection(get().selection, past[past.length - 1]),
        past: past.slice(0, -1),
        future: [project, ...future],
      })
    },
    redo: () => {
      const { project, past, future } = get()
      if (!project || future.length === 0) return
      set({
        project: future[0],
        selection: pruneSelection(get().selection, future[0]),
        past: pushCapped(past, project), future: future.slice(1),
      })
    },
    select: (selection) => set({ selection }),
  }
})

useProject.subscribe((state, prev) => {
  if (suppressAutosave || !state.project || state.project === prev.project) return
  dirty = true
  clearTimeout(timer)
  timer = setTimeout(flushAutosave, AUTOSAVE_MS)
})

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => void flushAutosave())
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushAutosave()
  })
}
