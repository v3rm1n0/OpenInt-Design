import { memo, useMemo } from "react"
import type { Opening, Wall } from "@/model/types"

const FALLBACK_THICKNESS = 15
const EMPTY: Opening[] = []
const NO_IDS: string[] = []

export const wallMaskId = (wallId: string) => `wallmask-${wallId}`

export const SELECTION_COLOR = "#2563eb"

const sameList = <T,>(a: T[], b: T[]) => a.length === b.length && a.every((x, i) => x === b[i])

const WallItem = memo(function WallItem({
  wall: w,
  openings,
  selected,
  zoom,
}: {
  wall: Wall
  openings: Opening[]
  selected: boolean
  zoom: number
}) {
  const t = w.thickness || FALLBACK_THICKNESS
  const color = w.color || "var(--foreground)"
  const cuts = openings
  const highlight = selected && (
    <line
      x1={w.a.x}
      y1={w.a.y}
      x2={w.b.x}
      y2={w.b.y}
      stroke={SELECTION_COLOR}
      strokeOpacity={0.6}
      strokeWidth={t + 6 / zoom}
      strokeLinecap="round"
      pointerEvents="none"
      data-testid="wall-selected"
    />
  )
  const line = (
    <line
      x1={w.a.x}
      y1={w.a.y}
      x2={w.b.x}
      y2={w.b.y}
      stroke={color}
      strokeWidth={t}
      strokeLinecap="round"
      data-testid="wall"
    />
  )
  if (cuts.length === 0) return <g>{highlight}{line}</g>
  const angle = (Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180) / Math.PI
  const id = wallMaskId(w.id)
  return (
    <g>
      {highlight}
      <mask
        id={id}
        maskUnits="userSpaceOnUse"
        x={Math.min(w.a.x, w.b.x) - t}
        y={Math.min(w.a.y, w.b.y) - t}
        width={Math.abs(w.b.x - w.a.x) + 2 * t}
        height={Math.abs(w.b.y - w.a.y) + 2 * t}
      >
        <rect
          x={Math.min(w.a.x, w.b.x) - t}
          y={Math.min(w.a.y, w.b.y) - t}
          width={Math.abs(w.b.x - w.a.x) + 2 * t}
          height={Math.abs(w.b.y - w.a.y) + 2 * t}
          fill="white"
        />
        <g transform={`translate(${w.a.x} ${w.a.y}) rotate(${angle})`}>
          {cuts.map((o) => (
            <rect key={o.id} data-testid="wall-cut" x={o.offset} y={-t / 2 - 1} width={o.width} height={t + 2} fill="black" />
          ))}
        </g>
      </mask>
      <g mask={`url(#${id})`}>{line}</g>
    </g>
  )
}, (p, n) => p.wall === n.wall && p.selected === n.selected && p.zoom === n.zoom && sameList(p.openings, n.openings))

/** Each wall is cut only by its own openings, via a mask in the wall's local frame. */
export function WallView({
  walls,
  openings = EMPTY,
  selection = NO_IDS,
  zoom = 1,
}: {
  walls: Wall[]
  openings?: Opening[]
  selection?: string[]
  zoom?: number
}) {
  const byWall = useMemo(() => {
    const m = new Map<string, Opening[]>()
    for (const o of openings) m.set(o.wallId, [...(m.get(o.wallId) ?? []), o])
    return m
  }, [openings])
  return (
    <g>
      {walls.map((w) => (
        <WallItem key={w.id} wall={w} openings={byWall.get(w.id) ?? EMPTY} selected={selection.includes(w.id)} zoom={zoom} />
      ))}
    </g>
  )
}
