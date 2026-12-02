import { useRef, type ReactNode } from "react"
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
  grid?: boolean
  children?: ReactNode
}

export function Viewport({ camera, onCamera, onPointer, readOnly, grid = true, children }: ViewportProps) {
  const ref = useRef<SVGSVGElement>(null)
  const handlers = useGestures(ref, { camera, onCamera, onPointer, readOnly })
  return (
    <svg
      ref={ref}
      className="block size-full select-none"
      style={{ touchAction: "none" }}
      {...handlers}
    >
      {grid && <Grid camera={camera} />}
      <g transform={`scale(${camera.zoom}) translate(${-camera.x} ${-camera.y})`}>{children}</g>
    </svg>
  )
}
