import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react"
import { toast } from "sonner"
import { ArrowLeft, Check, Magnet, Play, Ruler, X } from "lucide-react"
import { SelectionHandles } from "@/canvas/SelectionHandles"
import { WallHandles } from "@/canvas/WallHandles"
import { backgroundBounds, useImageSize } from "@/canvas/BackgroundView"
import { SceneView } from "@/canvas/SceneView"
import type { ViewportPointerEvent } from "@/canvas/Viewport"
import { fitBounds, recenterOnResize, type Camera } from "@/canvas/camera"
import { NotFound } from "@/pages/ProjectPlaceholder"
import { cn } from "@/lib/utils"
import type { Unit } from "@/model/types"
import { applyCalibration, calibrationFactor } from "@/model/calibration"
import { StorageWarning } from "@/components/StorageWarning"
import { loadProject, persistenceAvailable } from "@/store/library"
import { flushAutosave, useProject } from "@/store/projectStore"
import { useEditorUi } from "./editorUi"
import { isCalibrationSkipped, skipCalibration } from "./calibrationSkip"
import { CalibrateDialog } from "./CalibrateDialog"
import { Inspector } from "./Inspector"
import { Toolbar } from "./Toolbar"
import { backgroundMoveTool } from "./tools/backgroundMoveTool"
import { calibrateTool, type CalibrationRequest } from "./tools/calibrateTool"
import { labelTool } from "./tools/labelTool"
import { objectTool } from "./tools/objectTool"
import { openingTool } from "./tools/openingTool"
import { selectTool } from "./tools/selectTool"
import { wallTool } from "./tools/wallTool"
import { type Tool, type ToolCtx, type ToolHandler } from "./useTool"

const TOOL_CURSOR: Partial<Record<Tool, string>> = {
  wall: "crosshair",
  door: "crosshair",
  window: "crosshair",
  walkway: "crosshair",
  block: "crosshair",
  circle: "crosshair",
  calibrate: "crosshair",
  label: "pointer",
  moveBg: "move",
}

const UNITS: Unit[] = ["cm", "m", "ft-in"]
const VISIBLE_CM = 1000

type Load = "loading" | "missing" | "ready"

const SET_SCALE = "Set the scale: tap two points with a known distance"

function initialCamera(w: number, h: number): Camera {
  const zoom = Math.min(w, h) / VISIBLE_CM
  return { zoom, x: -w / 2 / zoom, y: -h / 2 / zoom }
}

export function Editor({ id }: { id: string }) {
  const [status, setStatus] = useState<Load>("loading")

  useEffect(() => {
    let cancelled = false
    if (useProject.getState().project?.id === id) {
      setStatus("ready")
      return
    }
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
  useEffect(() => () => void flushAutosave(), [])
  const project = useProject((s) => s.project)
  const canUndo = useProject((s) => s.past.length > 0)
  const canRedo = useProject((s) => s.future.length > 0)
  const selection = useProject((s) => s.selection)
  const persistenceOk = useProject((s) => s.persistenceOk)
  // A freshly imported, never-calibrated plan: start in calibration and fit the image on screen.
  const [uncalibrated] = useState(() => {
    const p = useProject.getState().project
    return !!p?.background && p.background.pxPerCm === 1 && p.walls.length === 0 && !isCalibrationSkipped(id)
  })
  const [tool, setTool] = useState<Tool>(uncalibrated ? "calibrate" : "select")
  const [hint, setHint] = useState<string | null>(uncalibrated ? SET_SCALE : null)
  const [pending, setPending] = useState<CalibrationRequest | null>(null)
  // A drawing made to real measurements must not be rescaled by default when a plan is added or replaced under it.
  const [scaleDrawingDefault, setScaleDrawingDefault] = useState(true)
  const fitPending = useRef(uncalibrated)
  const planOpen = useEditorUi((s) => s.planOpen)
  const snap = useEditorUi((s) => s.snap)
  const imageSize = useImageSize(project?.background?.image)
  const sizeRef = useRef(imageSize)
  sizeRef.current = imageSize
  const bgRef = useRef(project?.background)
  bgRef.current = project?.background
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
      calibrate: calibrateTool({ onPrompt: setPending, getSize: () => sizeRef.current }),
      moveBg: backgroundMoveTool(),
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

  const tryFit = useCallback(() => {
    const bg = bgRef.current
    const size = sizeRef.current
    const r = area.current?.getBoundingClientRect()
    if (!fitPending.current || !bg || !size || !r?.width || !r.height) return
    fitPending.current = false
    setCamera(fitBounds(backgroundBounds(bg, size), { w: r.width, h: r.height }))
  }, [setCamera])

  useEffect(() => {
    tryFit()
  }, [project?.background, imageSize, tryFit])

  useEffect(() => {
    const el = area.current
    if (!el || typeof ResizeObserver === "undefined") return
    let size = { w: el.clientWidth, h: el.clientHeight }
    const ro = new ResizeObserver(() => {
      tryFit()
      const next = { w: el.clientWidth, h: el.clientHeight }
      if (camRef.current && (next.w !== size.w || next.h !== size.h)) setCamera(recenterOnResize(camRef.current, size, next))
      size = next
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [setCamera, tryFit])

  const changeTool = useCallback(
    (t: Tool) => {
      Object.values(handlers).forEach((h) => h?.reset?.())
      setTool(t)
    },
    [handlers],
  )

  // Leaving the plan panel or removing the image must not strand a plan-only tool.
  useEffect(() => {
    if ((tool === "moveBg" || tool === "calibrate") && !project?.background) changeTool("select")
  }, [tool, project?.background, changeTool])
  useEffect(() => {
    if (tool === "moveBg" && !planOpen && window.matchMedia?.("(max-width: 767px)").matches) changeTool("select")
  }, [tool, planOpen, changeTool])

  useEffect(() => {
    if (tool !== "calibrate") setScaleDrawingDefault(true)
  }, [tool])

  const confirmCalibration = (cm: number, scaleDrawing: boolean) => {
    const bg = useProject.getState().project?.background
    if (bg && pending) {
      const next = applyCalibration(bg, pending.p1, pending.p2, cm)
      useProject.getState().applyCalibration(next, scaleDrawing ? { p1: pending.p1, factor: calibrationFactor(bg, next) } : undefined)
    }
    handlers.calibrate?.reset?.()
    setPending(null)
    setHint(null)
    fitPending.current = true
    changeTool("select")
  }
  const cancelCalibration = () => {
    handlers.calibrate?.reset?.()
    setPending(null)
  }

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
        // Only when focus is on the page or the canvas: a focused button, link or dialog keeps its own keys.
        const onCanvas = !t || t === document.body || t === document.documentElement || (!!area.current?.contains(t) && !t.closest("button, a, [role=dialog], [role=slider]"))
        if (!onCanvas || t?.closest("[role=dialog]")) return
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
    snap: useEditorUi.getState().snap,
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
        <button
          type="button"
          aria-label="Toggle snapping"
          aria-pressed={snap}
          onClick={() => useEditorUi.getState().setSnap(!snap)}
          className={cn("flex size-11 items-center justify-center rounded-lg hover:bg-muted", snap && "bg-muted")}
        >
          <Magnet className="size-5" />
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
      {(!persistenceOk || !persistenceAvailable()) && <StorageWarning className="m-2 shrink-0" />}
      <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
        <div ref={area} className="relative min-h-0 min-w-0 flex-1">
          {camera && (
          <SceneView
            project={project}
            camera={camera}
            onCamera={setCamera}
            onPointer={onPointer}
            getCursor={() => handler.cursor?.(makeCtx()) ?? TOOL_CURSOR[tool]}
            showDimensions={showDims}
            overrides={overrides}
            selection={selection}
            scene={scene}
            background={handler.background?.()}
            onImageError={() => toast.error("Couldn't display the plan image")}
          >
            {selectedShown && <SelectionHandles obj={selectedShown} zoom={camera.zoom} />}
            {selectedWall && <WallHandles wall={selectedWall} zoom={camera.zoom} />}
            {handler.preview?.(makeCtx())}
          </SceneView>
          )}
          {hint && tool === "calibrate" && (
            <div role="status" className="absolute inset-x-3 top-3 flex items-center gap-1 rounded-lg border bg-background/95 pl-3 text-sm shadow">
              <p className="min-w-0 flex-1 py-2">{hint}</p>
              <button
                type="button"
                aria-label="Skip scale setup"
                onClick={() => {
                  setHint(null)
                  skipCalibration(id)
                  changeTool("select")
                }}
                className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted"
              >
                <X className="size-5" />
              </button>
            </div>
          )}
          {(handler.showsDone ?? handler.isActive)?.() && (
            <button
              type="button"
              onClick={() => {
                handler.reset?.()
                bump()
              }}
              className={cn("absolute right-3 flex min-h-11 items-center gap-1 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow", hint && tool === "calibrate" ? "top-18" : "top-3")}
            >
              <Check className="size-4" />
              Done
            </button>
          )}
        </div>
        <Inspector
          tool={tool}
          onTool={changeTool}
          onAdded={() => {
            setScaleDrawingDefault(false)
            fitPending.current = true
            setHint(SET_SCALE)
            changeTool("calibrate")
          }}
          onReplaced={() => {
            setScaleDrawingDefault(false)
            fitPending.current = true
            setHint("Image replaced — set the scale again")
            changeTool("calibrate")
          }}
        />
        <Toolbar tool={tool} onTool={changeTool} canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} canDelete={selection.length > 0} onDelete={deleteSelection} planOpen={planOpen} onPlan={() => useEditorUi.getState().setPlanOpen(!planOpen)} />
        <CalibrateDialog open={pending !== null} unit={project.unit} hasDrawing={project.walls.length + project.objects.length + project.openings.length > 0} scaleDrawingDefault={scaleDrawingDefault} onConfirm={confirmCalibration} onCancel={cancelCalibration} />
      </div>
    </div>
  )
}
