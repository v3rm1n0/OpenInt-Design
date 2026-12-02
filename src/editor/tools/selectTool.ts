import { panBy } from "@/canvas/camera"
import { HANDLE_HIT_PX, ROTATE_STEP, hitHandle, moveObjectSnapped, resizeCursor, resizeObjectSnapped, rotateObject } from "@/canvas/objectGeometry"
import { clampOpening, planEndpointMove, projectOnWall, snapPoint } from "@/model/geometry"
import type { Obj, Opening, Vec2, Wall } from "@/model/types"
import type { ToolHandler } from "../useTool"
import { hitScene, type Hit } from "./hitTest"
import { TAP_SLOP_PX } from "./tapGesture"

const GRID = 10
const SNAP_PX = 12
const OVERLAP_CM = 1
const CONNECT_CM = 1

type Scene = { walls?: Wall[]; openings?: Opening[] }
type Mode = "move" | "resize" | "rotate" | "pan" | "endpoint" | "slide"
interface Down {
  id: number
  mode: Mode
  start: Vec2
  startWorld: Vec2
  prev: Vec2
  target?: Obj
  /** Tap target for "pan" mode: a tap selects it, a drag pans the view. */
  hit?: Hit
  wall?: Wall
  which?: "a" | "b"
  opening?: Opening
  grab?: number
  to?: Vec2
  /** Vector from the pointer to the grabbed endpoint, so the endpoint does not jump on the first move. */
  grabVec?: Vec2
  moved: boolean
  patch?: Partial<Obj>
  scene?: Scene
}

export function selectTool(): ToolHandler {
  let down: Down | null = null
  let hover: Vec2 | null = null
  const NONE: Record<string, Partial<Obj>> = {}

  let cached: { d: Down; patch: Partial<Obj>; value: Record<string, Partial<Obj>> } | null = null

  const compute = (d: Down, world: Vec2, snap: boolean, walls: Wall[], threshold: number): Partial<Obj> | undefined => {
    const o = d.target
    if (!o) return undefined
    const grid = snap ? GRID : 0
    const flushTo = snap ? walls : []
    if (d.mode === "move") return moveObjectSnapped(o, { x: world.x - d.startWorld.x, y: world.y - d.startWorld.y }, flushTo, threshold, grid)
    if (d.mode === "resize") return resizeObjectSnapped(o, world, flushTo, threshold, grid)
    return { rotation: rotateObject(o, world, snap ? ROTATE_STEP : 1) }
  }

  return {
    reset() {
      down = null
    },
    cursor(ctx) {
      if (down) {
        if (down.mode === "resize") return resizeCursor(down.target?.rotation ?? 0)
        if (down.mode === "pan") return down.moved ? "grabbing" : undefined
        if (down.mode === "move") return down.moved ? "grabbing" : "move"
        return down.moved ? "grabbing" : "grab"
      }
      if (!hover) return undefined
      const { project, camera } = ctx
      const only = ctx.actions.selection.length === 1 ? ctx.actions.selection[0] : undefined
      const selectedObj = project.objects.find((o) => o.id === only)
      const handle = selectedObj && hitHandle(selectedObj, hover, camera.zoom)
      if (selectedObj && handle) return handle === "resize" ? resizeCursor(selectedObj.rotation) : "grab"
      const selectedWall = project.walls.find((w) => w.id === only)
      if (selectedWall) {
        const r = HANDLE_HIT_PX / 2 / camera.zoom
        if (Math.min(Math.hypot(selectedWall.a.x - hover.x, selectedWall.a.y - hover.y), Math.hypot(selectedWall.b.x - hover.x, selectedWall.b.y - hover.y)) <= r) return "grab"
      }
      const hit = hitScene(project, hover, camera.zoom)
      if (hit?.kind === "object") return "move"
      if (hit?.kind === "opening" && hit.id === only) return "grab"
      return hit ? "pointer" : undefined
    },
    isActive: () => !!down?.moved && down.mode !== "pan",
    showsDone: () => false,
    overrides: () => {
      if (!down?.moved || !down.target || !down.patch) return NONE
      if (cached?.d !== down || cached.patch !== down.patch) cached = { d: down, patch: down.patch, value: { [down.target.id]: down.patch } }
      return cached.value
    },
    scene: () => (down?.moved ? down.scene : undefined),
    onPointer(e, ctx) {
      const { project } = ctx
      const zoom = ctx.camera.zoom
      if (e.type === "move" && !down) {
        hover = e.world
        return
      }
      if (e.type === "down") {
        const base = { id: e.pointerId, start: e.screen, startWorld: e.world, prev: e.screen, moved: false }
        const sel = ctx.actions.selection
        const only = sel.length === 1 ? sel[0] : undefined
        const selectedObj = project.objects.find((o) => o.id === only)
        const handle = selectedObj && hitHandle(selectedObj, e.world, zoom)
        if (selectedObj && handle) {
          down = { ...base, mode: handle, target: selectedObj }
          return true
        }
        const selectedWall = project.walls.find((w) => w.id === only)
        if (selectedWall) {
          const r = HANDLE_HIT_PX / 2 / zoom
          const da = Math.hypot(selectedWall.a.x - e.world.x, selectedWall.a.y - e.world.y)
          const db = Math.hypot(selectedWall.b.x - e.world.x, selectedWall.b.y - e.world.y)
          if (Math.min(da, db) <= r) {
            const which = da <= db ? "a" : "b"
            const end = selectedWall[which]
            down = { ...base, mode: "endpoint", wall: selectedWall, which, grabVec: { x: end.x - e.world.x, y: end.y - e.world.y } }
            return true
          }
        }
        const hit = hitScene(project, e.world, zoom)
        if (hit?.kind === "object") {
          down = { ...base, mode: "move", target: project.objects.find((o) => o.id === hit.id) }
        } else if (hit?.kind === "opening" && hit.id === only) {
          const opening = project.openings.find((o) => o.id === hit.id)!
          const wall = project.walls.find((w) => w.id === opening.wallId)!
          down = { ...base, mode: "slide", opening, wall, grab: projectOnWall(e.world, wall).offset - opening.offset }
        } else {
          down = { ...base, mode: "pan", hit }
        }
        return true
      }
      if (!down || down.id !== e.pointerId) return
      const d = down
      if (e.type === "move") {
        if (!d.moved && Math.hypot(e.screen.x - d.start.x, e.screen.y - d.start.y) >= TAP_SLOP_PX) d.moved = true
        if (!d.moved) return
        if (d.mode === "pan") ctx.setCamera(panBy(ctx.camera, e.screen.x - d.prev.x, e.screen.y - d.prev.y))
        else if (d.mode === "endpoint") {
          const wall = d.wall!
          const old = wall[d.which!]
          const moving = new Set([wall.id])
          for (const w of project.walls) {
            if (Math.hypot(w.a.x - old.x, w.a.y - old.y) <= CONNECT_CM || Math.hypot(w.b.x - old.x, w.b.y - old.y) <= CONNECT_CM) moving.add(w.id)
          }
          const pointer = { x: e.world.x + d.grabVec!.x, y: e.world.y + d.grabVec!.y }
          const snapOn = ctx.snap !== false
          const to = snapPoint(pointer, {
            grid: snapOn ? GRID : 0,
            angleSnap: 0,
            edgeSnap: snapOn,
            walls: project.walls.filter((w) => !moving.has(w.id)),
            threshold: SNAP_PX / zoom,
          })
          const plan = planEndpointMove(project, wall.id, d.which!, to)
          if (plan && !("error" in plan)) {
            d.to = to
            const w = new Map(plan.walls.map((x) => [x.id, x]))
            const o = new Map(plan.openings.map((x) => [x.id, x]))
            d.scene = {
              walls: project.walls.map((x) => w.get(x.id) ?? x),
              openings: project.openings.map((x) => o.get(x.id) ?? x),
            }
          } else {
            d.to = undefined
            d.scene = undefined
          }
        } else if (d.mode === "slide") {
          const o = d.opening!
          const w = d.wall!
          const offset = clampOpening({ ...o, offset: projectOnWall(e.world, w).offset - d.grab! }, w).offset
          const clash = project.openings.some(
            (x) => x.id !== o.id && x.wallId === o.wallId && Math.min(x.offset + x.width, offset + o.width) - Math.max(x.offset, offset) > OVERLAP_CM,
          )
          if (!clash && offset !== (d.scene?.openings?.find((x) => x.id === o.id)?.offset ?? o.offset)) {
            d.scene = { openings: project.openings.map((x) => (x.id === o.id ? { ...x, offset } : x)) }
          }
        } else d.patch = compute(d, e.world, ctx.snap !== false, project.walls, SNAP_PX / zoom)
        d.prev = e.screen
        return
      }
      down = null
      if (e.cancelled) return
      if (!d.moved) {
        if (d.mode === "move" && d.target) ctx.actions.select([d.target.id])
        else if (d.mode === "pan") ctx.actions.select(d.hit ? [d.hit.id] : [])
        else if (d.mode === "endpoint" && d.wall) ctx.actions.select([d.wall.id])
        else if (d.mode === "slide" && d.opening) ctx.actions.select([d.opening.id])
        return
      }
      if (d.mode === "endpoint") {
        if (d.to) ctx.actions.moveWallEndpoint(d.wall!.id, d.which!, d.to)
      } else if (d.mode === "slide") {
        const next = d.scene?.openings?.find((x) => x.id === d.opening!.id)
        if (next && next.offset !== d.opening!.offset) ctx.actions.updateOpening(next.id, { offset: next.offset })
      } else if (d.target && d.patch) {
        const o = d.target
        const changed = (Object.keys(d.patch) as (keyof Obj)[]).some((k) => o[k] !== d.patch![k])
        if (changed) ctx.actions.updateObject(d.target.id, d.patch)
        ctx.actions.select([d.target.id])
      }
    },
  }
}
