import { useEffect, useRef, type RefObject } from "react"
import type { Vec2 } from "@/model/types"
import { panBy, screenToWorld, zoomAt, type Camera } from "./camera"

export interface ViewportPointerEvent {
  type: "down" | "move" | "up"
  world: Vec2
  screen: Vec2
  pointerId: number
  /** Set on an "up" that aborts the gesture (pinch started or pointercancel). */
  cancelled?: boolean
}

export interface GestureOptions {
  camera: Camera
  onCamera: (c: Camera) => void
  onPointer?: (e: ViewportPointerEvent) => boolean | void
  readOnly?: boolean
}

type Mode = "tool" | "pan"
interface Tracked extends Vec2 {
  mode: Mode
}

export function useGestures(ref: RefObject<SVGSVGElement | null>, opts: GestureOptions) {
  const optsRef = useRef(opts)
  optsRef.current = opts
  // Camera is updated synchronously so several events per frame compose correctly.
  const camRef = useRef(opts.camera)
  camRef.current = opts.camera
  const pointers = useRef(new Map<number, Tracked>())

  const setCamera = (c: Camera) => {
    camRef.current = c
    optsRef.current.onCamera(c)
  }

  const local = (e: { clientX: number; clientY: number }): Vec2 => {
    const r = ref.current?.getBoundingClientRect()
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
  }

  const emit = (type: ViewportPointerEvent["type"], id: number, screen: Vec2, cancelled?: boolean) => {
    const { onPointer, readOnly } = optsRef.current
    if (readOnly || !onPointer) return false
    const ev: ViewportPointerEvent = { type, world: screenToWorld(camRef.current, screen), screen, pointerId: id }
    if (cancelled) ev.cancelled = true
    return onPointer(ev) === true
  }

  const pair = () => {
    const [a, b] = [...pointers.current.values()]
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(a.x - b.x, a.y - b.y) }
  }

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = local(e)
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // pointer may already be gone
    }
    const map = pointers.current
    if (map.size >= 1) {
      for (const [id, t] of map) {
        if (t.mode === "tool") emit("up", id, { x: t.x, y: t.y }, true)
        t.mode = "pan"
      }
      map.set(e.pointerId, { ...p, mode: "pan" })
      return
    }
    const panButton = e.pointerType === "mouse" && e.button !== 0
    const consumed = !panButton && emit("down", e.pointerId, p)
    map.set(e.pointerId, { ...p, mode: consumed ? "tool" : "pan" })
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = local(e)
    const map = pointers.current
    const t = map.get(e.pointerId)
    if (!t) {
      if (map.size === 0) emit("move", e.pointerId, p)
      return
    }
    if (map.size >= 2) {
      const before = pair()
      t.x = p.x
      t.y = p.y
      const after = pair()
      let c = panBy(camRef.current, after.mid.x - before.mid.x, after.mid.y - before.mid.y)
      if (before.dist > 0 && after.dist > 0) c = zoomAt(c, after.mid, after.dist / before.dist)
      setCamera(c)
      return
    }
    if (t.mode === "tool") {
      emit("move", e.pointerId, p)
    } else {
      setCamera(panBy(camRef.current, p.x - t.x, p.y - t.y))
    }
    t.x = p.x
    t.y = p.y
  }

  const end = (e: React.PointerEvent<SVGSVGElement>, cancelled: boolean) => {
    const map = pointers.current
    const t = map.get(e.pointerId)
    if (!t) return
    map.delete(e.pointerId)
    if (t.mode === "tool") emit("up", e.pointerId, local(e), cancelled)
  }

  const cancelAll = () => {
    for (const [id, t] of pointers.current) {
      if (t.mode === "tool") emit("up", id, { x: t.x, y: t.y }, true)
    }
    pointers.current.clear()
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1
      const k = (e.ctrlKey ? 0.01 : 0.002) * unit
      const r = el.getBoundingClientRect()
      const pt = { x: e.clientX - r.left, y: e.clientY - r.top }
      setCamera(zoomAt(camRef.current, pt, Math.exp(-e.deltaY * k)))
    }
    const onContext = (e: Event) => e.preventDefault()
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("contextmenu", onContext)
    window.addEventListener("blur", cancelAll)
    return () => {
      cancelAll()
      window.removeEventListener("blur", cancelAll)
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("contextmenu", onContext)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref])

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => end(e, false),
    onPointerCancel: (e: React.PointerEvent<SVGSVGElement>) => end(e, true),
    onLostPointerCapture: (e: React.PointerEvent<SVGSVGElement>) => end(e, true),
  }
}
