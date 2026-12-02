import { imagePoint } from "@/model/calibration"
import type { Vec2 } from "@/model/types"
import type { ToolHandler } from "../useTool"
import { tapGesture } from "./tapGesture"

export { computePxPerCm } from "@/model/calibration"

const MARKER_PX = 12
const MIN_SEPARATION_PX = 4
const BOUNDS_TOLERANCE_PX = 12

export interface CalibrationRequest {
  p1: Vec2
  p2: Vec2
  /** Distance between the points in image pixels at the current scale. */
  pxDistance: number
}

/** Two taps on the plan; the host app shows the length prompt via onPrompt and applies the result. */
export function calibrateTool({
  onPrompt,
  getSize,
}: {
  onPrompt: (req: CalibrationRequest) => void
  /** Natural image size in pixels, once known; taps are then limited to the image. */
  getSize?: () => { width: number; height: number } | null
}): ToolHandler {
  let p1: Vec2 | null = null
  let p2: Vec2 | null = null
  let hover: Vec2 | null = null
  let zoom = 1
  let px = 1

  const taps = tapGesture((world, ctx) => {
    const bg = ctx.project.background
    if (!bg || bg.locked || p2) return
    const size = getSize?.()
    if (size) {
      const tol = BOUNDS_TOLERANCE_PX / ctx.camera.zoom
      const w = size.width / bg.pxPerCm
      const h = size.height / bg.pxPerCm
      if (world.x < bg.x - tol || world.y < bg.y - tol || world.x > bg.x + w + tol || world.y > bg.y + h + tol) return
    }
    if (!p1) {
      p1 = world
      return
    }
    if (Math.hypot(world.x - p1.x, world.y - p1.y) * ctx.camera.zoom < MIN_SEPARATION_PX) return
    p2 = world
    const a = imagePoint(bg, p1)
    const b = imagePoint(bg, p2)
    onPrompt({ p1, p2, pxDistance: Math.hypot(b.x - a.x, b.y - a.y) })
  })

  return {
    reset() {
      taps.reset?.()
      p1 = p2 = hover = null
    },
    isActive: () => p1 !== null,
    showsDone: () => p1 !== null,
    onPointer(e, ctx) {
      zoom = ctx.camera.zoom
      px = ctx.project.background?.pxPerCm ?? 1
      if (e.type === "move" && !p2) hover = e.world
      return taps.onPointer(e, ctx)
    },
    preview() {
      if (!p1) return null
      const end = p2 ?? hover
      const k = 1 / zoom
      const mark = (p: Vec2) => (
        <g key={`${p.x},${p.y}`}>
          <circle cx={p.x} cy={p.y} r={(MARKER_PX / 2) * k} fill="var(--primary)" stroke="var(--background)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </g>
      )
      const dist = end ? Math.hypot(end.x - p1.x, end.y - p1.y) * px : 0
      return (
        <g pointerEvents="none" data-testid="calibrate-preview">
          {end && (
            <>
              <line x1={p1.x} y1={p1.y} x2={end.x} y2={end.y} stroke="var(--primary)" strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
              <text
                x={(p1.x + end.x) / 2}
                y={(p1.y + end.y) / 2 - 10 * k}
                fontSize={13 * k}
                textAnchor="middle"
                fill="var(--dimension-text)"
                stroke="var(--dimension-halo)"
                strokeWidth={3 * k}
                paintOrder="stroke"
              >
                {Math.round(dist)} px
              </text>
            </>
          )}
          {mark(p1)}
          {p2 && mark(p2)}
        </g>
      )
    },
  }
}
