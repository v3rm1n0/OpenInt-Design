import { memo } from "react"
import { DimensionLabel } from "@/canvas/DimensionLabel"
import { SELECTION_COLOR } from "@/canvas/WallView"
import { safeColor } from "@/lib/safeColor"
import type { Opening, Unit, Wall } from "@/model/types"

const FALLBACK_THICKNESS = 15

export function OpeningShape({ opening: o, wall: w, selected = false }: { opening: Opening; wall: Wall; selected?: boolean }) {
  const t = w.thickness || FALLBACK_THICKNESS
  const angle = (Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180) / Math.PI
  const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)
  if (len === 0) return null
  const x = w.a.x + ((w.b.x - w.a.x) / len) * o.offset
  const y = w.a.y + ((w.b.y - w.a.y) / len) * o.offset
  const W = o.width
  const color = safeColor(o.color)
  const line = { stroke: color, strokeWidth: 2, vectorEffect: "non-scaling-stroke" as const, fill: "none" }
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} data-testid={`opening-${o.kind}`}>
      {selected && (
        <rect
          x={0}
          y={-t / 2}
          width={W}
          height={t}
          fill={SELECTION_COLOR}
          fillOpacity={0.15}
          stroke={SELECTION_COLOR}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
          data-testid="opening-selected"
        />
      )}
      {o.kind === "door" && (
        <>
          <line x1={0} y1={0} x2={0} y2={-W} {...line} />
          <path d={`M ${W} 0 A ${W} ${W} 0 0 0 0 ${-W}`} {...line} strokeWidth={1} strokeDasharray="4 3" />
        </>
      )}
      {o.kind === "window" && (
        <>
          <rect x={0} y={-t / 6} width={W} height={t / 3} fill={color} fillOpacity={0.5} />
          <line x1={0} y1={-t / 6} x2={W} y2={-t / 6} {...line} strokeWidth={1} />
          <line x1={0} y1={t / 6} x2={W} y2={t / 6} {...line} strokeWidth={1} />
        </>
      )}
      {o.kind === "walkway" && (
        <>
          <line x1={0} y1={-t / 2} x2={0} y2={t / 2} {...line} strokeDasharray="4 3" />
          <line x1={W} y1={-t / 2} x2={W} y2={t / 2} {...line} strokeDasharray="4 3" />
        </>
      )}
    </g>
  )
}

const OpeningItem = memo(function OpeningItem({
  opening: o,
  wall: w,
  selected,
  unit,
  zoom,
  showDims,
}: {
  opening: Opening
  wall: Wall
  selected: boolean
  unit: Unit
  zoom: number
  showDims: boolean
}) {
  const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)
  if (len === 0) return null
  const ux = (w.b.x - w.a.x) / len
  const uy = (w.b.y - w.a.y) / len
  const s = { x: w.a.x + ux * o.offset, y: w.a.y + uy * o.offset }
  const e = { x: s.x + ux * o.width, y: s.y + uy * o.width }
  const t = w.thickness || FALLBACK_THICKNESS
  const deg = (Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180) / Math.PI
  const flipped = deg > 90 || deg <= -90
  // The door swings to local -y, so the label goes to local +y; DimensionLabel's own side flips with text direction.
  const labelOffset = flipped ? t / 2 : -t / 2 - 24 / zoom
  return (
    <g>
      <OpeningShape opening={o} wall={w} selected={selected} />
      {showDims && <DimensionLabel a={s} b={e} unit={unit} zoom={zoom} offsetCm={labelOffset} />}
    </g>
  )
})

const NO_IDS: string[] = []

export function OpeningView({
  openings,
  walls,
  unit,
  zoom,
  showDims,
  selection = NO_IDS,
}: {
  openings: Opening[]
  walls: Wall[]
  unit: Unit
  zoom: number
  showDims: boolean
  selection?: string[]
}) {
  return (
    <g>
      {openings.map((o) => {
        const w = walls.find((x) => x.id === o.wallId)
        if (!w) return null
        return (
          <OpeningItem key={o.id} opening={o} wall={w} selected={selection.includes(o.id)} unit={unit} zoom={zoom} showDims={showDims} />
        )
      })}
    </g>
  )
}
