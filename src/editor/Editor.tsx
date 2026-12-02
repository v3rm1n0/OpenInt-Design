import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react"
import { ArrowLeft, Check, Play, Ruler } from "lucide-react"
import { DimensionLabel } from "@/canvas/DimensionLabel"
import { ObjectView } from "@/canvas/ObjectView"
import { OpeningView } from "@/canvas/OpeningView"
import { SelectionHandles } from "@/canvas/SelectionHandles"
import { WallHandles } from "@/canvas/WallHandles"
import { WallView } from "@/canvas/WallView"
import { Viewport, type ViewportPointerEvent } from "@/canvas/Viewport"
import { recenterOnResize, type Camera } from "@/canvas/camera"
import { NotFound } from "@/pages/ProjectPlaceholder"
import { cn } from "@/lib/utils"
import type { Obj, Opening, Unit, Wall } from "@/model/types"
import { loadProject } from "@/store/library"
import { useProject } from "@/store/projectStore"
import { Inspector } from "./Inspector"
import { Toolbar } from "./Toolbar"
import { labelTool } from "./tools/labelTool"
import { objectTool } from "./tools/objectTool"
import { openingTool } from "./tools/openingTool"
import { selectTool } from "./tools/selectTool"
import { wallTool } from "./tools/wallTool"
import { type Tool, type ToolCtx, type ToolHandler } from "./useTool"

const UNITS: Unit[] = ["cm", "m", "ft-in"]
const VISIBLE_CM = 1000

type Load = "loading" | "missing" | "ready"

const FALLBACK_THICKNESS = 15

const Layers = memo(function Layers({
  walls,
  openings,
  objects,
  overrides,
  selection,
  unit,
  zoom,
  showDims,
}: {
  walls: Wall[]
  openings: Opening[]
  objects: Obj[]
  overrides?: Record<string, Partial<Obj>>
  selection: string[]
  unit: Unit
  zoom: number
  showDims: boolean
}) {
  return (
    <>
      <WallView walls={walls} openings={openings} selection={selection} zoom={zoom} />
      <OpeningView openings={openings} walls={walls} unit={unit} zoom={zoom} showDims={showDims} selection={selection} />
      <ObjectView objects={objects} zoom={zoom} overrides={overrides} />
      {showDims &&
        walls.map((w) => (
          <DimensionLabel
            key={w.id}
            a={w.a}
            b={w.b}
            unit={unit}
            zoom={zoom}
            offsetCm={(w.thickness || FALLBACK_THICKNESS) / 2}
          />
        ))}
    </>
  )
})

function initialCamera(w: number, h: number): Camera {
  const zoom = Math.min(w, h) / VISIBLE_CM
  return { zoom, x: -w / 2 / zoom, y: -h / 2 / zoom }
}

export function Editor({ id }: { id: string }) {
  const [status, setStatus] = useState<Load>("loading")

  useEffect(() => {
    let cancelled = false
    setStatus("loading")
    loadProject(id)
      .then((p) => {
        if (cancelled) return
        if (p) useProject.getState().load(p)
        setStatus(p ? "ready" : "missing")
      })
      .catch(() => !cancelled && setStatus("missing"))
    return () => {
      cancelled = true
    }
  }, [id])

  if (status === "loading") return <main className="p-4">Loading…</main>
  if (status === "missing") return <NotFound />
  return <EditorBody id={id} />
}

function EditorBody({ id }: { id: string }) {
  const project = useProject((s) => s.project)
  const canUndo = useProject((s) => s.past.length > 0)
  const canRedo = useProject((s) => s.future.length > 0)
  const selection = useProject((s) => s.selection)
  const [tool, setTool] = useState<Tool>("select")
  const [showDims, setShowDims] = useState(true)
  const [camera, setCameraState] = useState<Camera | null>(null)
  const camRef = useRef<Camera | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const [, bump] = useReducer((n: number) => n + 1, 0)

  const handlers = useMemo<Partial<Record<Tool, ToolHandler>>>(
    () => ({
      select: selectTool(),
      wall: wallTool(),
      door: openingTool("door"),
      window: openingTool("window"),
      walkway: openingTool("walkway"),
      block: objectTool("block"),
      circle: objectTool("circle"),
      label: labelTool(),
    }),
    [],
  )
  const handler = handlers[tool] ?? handlers.select!

  const setCamera = useCallback((c: Camera) => {
    camRef.current = c
    setCameraState(c)
  }, [])

  useLayoutEffect(() => {
    const r = area.current?.getBoundingClientRect()
    setCamera(initialCamera(r?.width || 800, r?.height || 600))
  }, [setCamera])

  useEffect(() => {
    const el = area.current
    if (!el || typeof ResizeObserver === "undefined") return
    let size = { w: el.clientWidth, h: el.clientHeight }
    const ro = new ResizeObserver(() => {
      const next = { w: el.clientWidth, h: el.clientHeight }
      if (camRef.current && (next.w !== size.w || next.h !== size.h)) setCamera(recenterOnResize(camRef.current, size, next))
      size = next
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [setCamera])

  const changeTool = useCallback(
    (t: Tool) => {
      Object.values(handlers).forEach((h) => h?.reset?.())
      setTool(t)
    },
    [handlers],
  )

  const resetAll = useCallback(() => {
    Object.values(handlers).forEach((h) => h?.reset?.())
    bump()
  }, [handlers])
  const undo = useCallback(() => {
    resetAll()
    useProject.getState().undo()
  }, [resetAll])
  const redo = useCallback(() => {
    resetAll()
    useProject.getState().redo()
  }, [resetAll])

  const deleteSelection = useCallback(() => {
    const { selection: sel, remove } = useProject.getState()
    if (sel.length === 0) return
    resetAll()
    remove(sel)
  }, [resetAll])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handler.reset?.()
        bump()
        return
      }
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault()
        deleteSelection()
        return
      }
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === "z") {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (k === "y") {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [handler, undo, redo, deleteSelection])

  const makeCtx = (): ToolCtx => ({
    project: useProject.getState().project!,
    camera: camRef.current!,
    actions: useProject.getState(),
    setTool: changeTool,
    setCamera,
  })

  const onPointer = (e: ViewportPointerEvent) => {
    const was = handler.isActive?.() ?? false
    const res = handler.onPointer(e, makeCtx())
    if (was || handler.isActive?.()) bump()
    return res
  }

  if (!project || project.id !== id) return null

  const overrides = handler.overrides?.()
  const scene = handler.scene?.()
  const walls = scene?.walls ?? project.walls
  const openings = scene?.openings ?? project.openings
  const selected = tool === "select" && selection.length === 1 ? project.objects.find((o) => o.id === selection[0]) : undefined
  const selectedShown = selected && overrides?.[selected.id] ? { ...selected, ...overrides[selected.id] } : selected

  const selectedWall = tool === "select" && selection.length === 1 ? walls.find((w) => w.id === selection[0]) : undefined

  const { setUnit } = useProject.getState()

  return (
    <div className="fixed inset-0 flex flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center gap-0.5 border-b px-1 pt-[env(safe-area-inset-top)]">
        <a href="#/" aria-label="Back to projects" className="flex size-11 items-center justify-center rounded-lg hover:bg-muted">
          <ArrowLeft className="size-5" />
        </a>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{project.name}</h1>
        <div role="group" aria-label="Units" className="flex rounded-lg border">
          {UNITS.map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={project.unit === u}
              onClick={() => setUnit(u)}
              className={cn(
                "min-h-11 min-w-11 rounded-md px-1 text-xs font-medium",
                project.unit === u && "bg-primary text-primary-foreground",
              )}
            >
              {u}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Toggle dimensions"
          aria-pressed={showDims}
          onClick={() => setShowDims((v) => !v)}
          className={cn("flex size-11 items-center justify-center rounded-lg hover:bg-muted", showDims && "bg-muted")}
        >
          <Ruler className="size-5" />
        </button>
        <a
          href={`#/p/${encodeURIComponent(id)}/present`}
          aria-label="Present"
          className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
        >
          <Play className="size-4" />
          <span className="hidden sm:inline">Present</span>
        </a>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
        <div ref={area} className="relative min-h-0 min-w-0 flex-1">
          {camera && (
          <Viewport camera={camera} onCamera={setCamera} onPointer={onPointer}>
            <Layers walls={walls} openings={openings} objects={project.objects} overrides={overrides} selection={selection} unit={project.unit} zoom={camera.zoom} showDims={showDims} />
            {selectedShown && <SelectionHandles obj={selectedShown} zoom={camera.zoom} />}
            {selectedWall && <WallHandles wall={selectedWall} zoom={camera.zoom} />}
            {handler.preview?.(makeCtx())}
          </Viewport>
          )}
          {(handler.showsDone ?? handler.isActive)?.() && (
            <button
              type="button"
              onClick={() => {
                handler.reset?.()
                bump()
              }}
              className="absolute top-3 right-3 flex min-h-11 items-center gap-1 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow"
            >
              <Check className="size-4" />
              Done
            </button>
          )}
        </div>
        <Inspector />
        <Toolbar tool={tool} onTool={changeTool} canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} canDelete={selection.length > 0} onDelete={deleteSelection} />
      </div>
    </div>
  )
}
