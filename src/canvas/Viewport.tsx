import { useEffect, useRef, type ReactNode } from "react"
import { Grid } from "./Grid"
import type { Camera } from "./camera"
import { useGestures, type ViewportPointerEvent } from "./useGestures"

export type { ViewportPointerEvent }

export interface ViewportProps {
  camera: Camera
  onCamera: (c: Camera) => void
  /** Return true on "down" to consume the gesture; otherwise the pointer pans. */
  onPointer?: (e: ViewportPointerEvent) => boolean | void
  readOnly?: boolean
  /** CSS cursor for the canvas, re-read after every pointer event so hover feedback needs no re-render. */
  getCursor?: () => string | undefined
  grid?: boolean
  /** World-space content drawn beneath the grid (e.g. a floor plan image). */
  underlay?: ReactNode
  children?: ReactNode
}

export function Viewport({ camera, onCamera, onPointer, readOnly, getCursor, grid = true, underlay, children }: ViewportProps) {
  const ref = useRef<SVGSVGElement>(null)
  const applyCursor = () => {
    if (ref.current) ref.current.style.cursor = getCursor?.() ?? ""
  }
  const handlers = useGestures(ref, {
    camera,
    onCamera,
    readOnly,
    onPointer: (e) => {
      const res = onPointer?.(e)
      applyCursor()
      return res
    },
  })
  useEffect(applyCursor)
  const t = `scale(${camera.zoom}) translate(${-camera.x} ${-camera.y})`
  return (
    <svg
      ref={ref}
      className="block size-full bg-(--canvas-bg) select-none"
      style={{ touchAction: "none" }}
      {...handlers}
    >
      {underlay && <g transform={t}>{underlay}</g>}
      {grid && <Grid camera={camera} />}
      <g transform={t}>{children}</g>
    </svg>
  )
}
