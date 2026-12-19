import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Box, Maximize2, Minimize2, Scan, SlidersHorizontal } from "lucide-react"
import { useImageSize } from "@/canvas/BackgroundView"
import { SceneView } from "@/canvas/SceneView"
import { fitCamera, recenterOnResize, type Camera } from "@/canvas/camera"
import { Hint } from "@/components/Hint"
import { Button, buttonVariants } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { ThemeToggle } from "@/theme/ThemeToggle"
import { LazyScene3D } from "@/view3d/LazyScene3D"
import { useEditorUi } from "@/editor/editorUi"
import { levelCount, projectAtLevel } from "@/model/levels"
import type { Project } from "@/model/types"
import { loadProject } from "@/store/library"
import { useProject } from "@/store/projectStore"
import { NotFound } from "./ProjectPlaceholder"

type Load = { status: "loading" } | { status: "missing" } | { status: "ready"; project: Project }

interface Options {
  dimensions: boolean
  labels: boolean
  plan: boolean
  heights: boolean
  rooms: boolean
  view3d: boolean
}

const DEFAULTS: Options = { dimensions: true, labels: true, plan: true, heights: false, rooms: true, view3d: false }
const STORAGE_KEY = "presenter.options"
const TAP_SLOP_PX = 6

function readOptions(): Options {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const saved = raw ? JSON.parse(raw) : null
    if (!saved || typeof saved !== "object") return DEFAULTS
    const out = { ...DEFAULTS }
    for (const k of Object.keys(DEFAULTS) as (keyof Options)[]) if (typeof saved[k] === "boolean") out[k] = saved[k]
    return out
  } catch {
    return DEFAULTS
  }
}

function writeOptions(o: Options) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(o))
  } catch {
    // storage unavailable: the choice just won't persist
  }
}

const canFullscreen = () => typeof document !== "undefined" && !!document.fullscreenEnabled && !!document.documentElement.requestFullscreen

export function Presenter({ id }: { id: string }) {
  const [state, setState] = useState<Load>({ status: "loading" })

  useEffect(() => {
    let cancelled = false
    const live = useProject.getState().project
    if (live?.id === id) {
      setState({ status: "ready", project: live })
      return
    }
    setState({ status: "loading" })
    loadProject(id)
      .then((p) => !cancelled && setState(p ? { status: "ready", project: p } : { status: "missing" }))
      .catch(() => !cancelled && setState({ status: "missing" }))
    return () => {
      cancelled = true
    }
  }, [id])

  if (state.status === "loading") return <main className="p-4">Loading…</main>
  if (state.status === "missing") return <NotFound />
  return <PresenterBody project={state.project} />
}

function PresenterBody({ project }: { project: Project }) {
  const [options, setOptions] = useState(readOptions)
  const [barVisible, setBarVisible] = useState(true)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [camera, setCameraState] = useState<Camera | null>(null)
  const camRef = useRef<Camera | null>(null)
  const area = useRef<HTMLDivElement>(null)
  // A tap is a gesture with exactly one pointer that ends in pointerup without travelling.
  const gesture = useRef({ pointers: new Set<number>(), start: { x: 0, y: 0 }, isTap: false })
  const fitted = useRef(false)
  const moved = useRef(false)
  const [fullscreen, setFullscreen] = useState(false)
  const fullscreenOk = canFullscreen()

  const [bgFailed, setBgFailed] = useState(false)
  const rawSize = useImageSize(project.background?.image, () => setBgFailed(true))
  const bgSize = options.plan && rawSize ? { w: rawSize.width, h: rawSize.height } : undefined
  const bgRef = useRef(bgSize)
  bgRef.current = bgSize

  const setCamera = useCallback((c: Camera) => {
    camRef.current = c
    setCameraState(c)
  }, [])

  const fit = useCallback(() => {
    const r = area.current?.getBoundingClientRect()
    setCamera(fitCamera(project, { width: r?.width || 800, height: r?.height || 600 }, 32, bgRef.current))
  }, [project, setCamera])

  useLayoutEffect(() => {
    fit()
  }, [fit])

  // The image may decode after the first fit; refit once, unless the viewer already moved the camera.
  useEffect(() => {
    if (bgFailed && !moved.current) fit()
  }, [bgFailed, fit])

  const hasBgSize = !!bgSize
  useEffect(() => {
    if (hasBgSize && !fitted.current && !moved.current) fit()
    if (hasBgSize) fitted.current = true
  }, [hasBgSize, fit])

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

  // A pointer lost to another window never sends its pointerup, which would leave the gesture stuck.
  useEffect(() => {
    const clear = () => {
      gesture.current.pointers.clear()
      gesture.current.isTap = false
    }
    window.addEventListener("blur", clear)
    return () => window.removeEventListener("blur", clear)
  }, [])

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", onChange)
    return () => document.removeEventListener("fullscreenchange", onChange)
  }, [])

  const toggleFullscreen = () => {
    const op = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    op?.catch(() => {})
  }

  const set = (key: keyof Options) =>
    setOptions((o) => {
      const next = { ...o, [key]: !o[key] }
      writeOptions(next)
      return next
    })

  const editedLevel = useEditorUi((s) => s.level)
  const shown = useMemo(() => projectAtLevel(project, Math.min(editedLevel, levelCount(project) - 1)), [project, editedLevel])

  const empty = project.walls.length === 0 && project.objects.length === 0 && (!project.background || bgFailed)

  const toggles: { key: keyof Options; label: string; hint?: string; hidden?: boolean }[] = [
    { key: "dimensions", label: "Dimensions" },
    { key: "labels", label: "Labels" },
    { key: "plan", label: "Plan", hidden: !project.background },
    { key: "heights", label: "Heights" },
    { key: "rooms", label: "Room areas", hint: "Areas are measured to wall centrelines" },
  ]

  return (
    <div className="fixed inset-0 bg-background text-foreground">
      <div
        ref={area}
        className="absolute inset-0"
        onPointerDown={(e) => {
          const g = gesture.current
          if (g.pointers.size === 0) {
            g.start = { x: e.clientX, y: e.clientY }
            g.isTap = e.pointerType !== "mouse" || e.button === 0
          } else g.isTap = false
          g.pointers.add(e.pointerId)
        }}
        onPointerUp={(e) => {
          const g = gesture.current
          if (!g.pointers.delete(e.pointerId)) return
          if (g.pointers.size === 0 && g.isTap && Math.hypot(e.clientX - g.start.x, e.clientY - g.start.y) < TAP_SLOP_PX) setBarVisible((v) => !v)
        }}
        onPointerCancel={(e) => {
          gesture.current.pointers.delete(e.pointerId)
          gesture.current.isTap = false
        }}
      >
        {options.view3d && <LazyScene3D project={project} />}
        {!options.view3d && camera && (
          <SceneView
            project={shown}
            camera={camera}
            onCamera={(c) => {
              moved.current = true
              setCamera(c)
            }}
            readOnly
            showDimensions={options.dimensions}
            showLabels={options.labels}
            showBackground={options.plan}
            showHeights={options.heights}
            showRooms={options.rooms}
          />
        )}
        {empty && (
          <p className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground">
            Nothing to present yet — open the editor
          </p>
        )}
      </div>
      {barVisible && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-stretch gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]">
          <header className="pointer-events-auto flex items-center gap-1 rounded-xl border bg-background/90 p-1 shadow-sm backdrop-blur">
            <Hint label="Back to editor">
              <a href={`#/p/${encodeURIComponent(project.id)}/edit`} aria-label="Back to editor" className={buttonVariants({ variant: "ghost", size: "icon-touch" })}>
                <ArrowLeft />
              </a>
            </Hint>
            <h1 className="min-w-0 flex-1 truncate px-1 text-sm font-medium">{project.name}</h1>
            <Hint label="3D view">
              <Toggle size="icon-touch" aria-label="3D view" pressed={options.view3d} onPressedChange={() => set("view3d")}>
                <Box />
              </Toggle>
            </Hint>
            <Hint label="Fit to screen">
              <Button variant="ghost" size="icon-touch" aria-label="Fit" disabled={options.view3d} onClick={fit}>
                <Scan />
              </Button>
            </Hint>
            {fullscreenOk && (
              <Hint label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
                <Toggle size="icon-touch" aria-label="Fullscreen" pressed={fullscreen} onPressedChange={toggleFullscreen}>
                  {fullscreen ? <Minimize2 /> : <Maximize2 />}
                </Toggle>
              </Hint>
            )}
            <ThemeToggle />
            <Hint label="View options">
              <Button variant="ghost" size="icon-touch" aria-label="View options" aria-expanded={optionsOpen && !options.view3d} disabled={options.view3d} onClick={() => setOptionsOpen((v) => !v)}>
                <SlidersHorizontal />
              </Button>
            </Hint>
          </header>
          {optionsOpen && !options.view3d && (
            <div role="group" aria-label="View options" className="pointer-events-auto flex flex-wrap justify-end gap-1 self-end rounded-xl border bg-background/95 p-1 shadow-sm backdrop-blur">
              {toggles
                .filter((t) => !t.hidden)
                .map((t) => (
                  <Toggle key={t.key} variant="outline" size="touch" pressed={options[t.key]} title={t.hint} onPressedChange={() => set(t.key)}>
                    {t.label}
                  </Toggle>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
