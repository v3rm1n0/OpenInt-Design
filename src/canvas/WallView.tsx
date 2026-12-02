import { memo, useMemo } from "react"
import { safeColor } from "@/lib/safeColor"
import type { Opening, Wall } from "@/model/types"

const FALLBACK_THICKNESS = 15
const EMPTY: Opening[] = []
const NO_IDS: string[] = []

export const wallMaskId = (wallId: string) => `wallmask-${wallId}`

export const SELECTION_COLOR = "var(--selection)"

const endKey = (p: { x: number; y: number }) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`

const sameList = <T,>(a: T[], b: T[]) => a.length === b.length && a.every((x, i) => x === b[i])

const WallItem = memo(function WallItem({
  wall: w,
  openings,
  selected,
  zoom,
  joinA,
  joinB,
}: {
  wall: Wall
  openings: Opening[]
  selected: boolean
  zoom: number
  joinA: boolean
  joinB: boolean
}) {
  const t = w.thickness || FALLBACK_THICKNESS
  const color = safeColor(w.color)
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
      strokeLinecap="butt"
      pointerEvents="none"
      data-testid="wall-selected"
    />
  )
  // Butt caps keep a free end exactly at the measured length; discs close the corner where walls meet.
  const line = (
    <>
      <line x1={w.a.x} y1={w.a.y} x2={w.b.x} y2={w.b.y} stroke={color} strokeWidth={t} strokeLinecap="butt" data-testid="wall" />
      {joinA && <circle cx={w.a.x} cy={w.a.y} r={t / 2} fill={color} data-testid="wall-join" />}
      {joinB && <circle cx={w.b.x} cy={w.b.y} r={t / 2} fill={color} data-testid="wall-join" />}
    </>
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
            <rect key={o.id} data-testid="wall-cut" x={o.offset} y={-t / 2 - 1 - 2 / zoom} width={o.width} height={t + 2 + 4 / zoom} fill="black" />
          ))}
        </g>
      </mask>
      <g mask={`url(#${id})`}>{line}</g>
    </g>
  )
}, (p, n) => p.wall === n.wall && p.selected === n.selected && p.zoom === n.zoom && p.joinA === n.joinA && p.joinB === n.joinB && sameList(p.openings, n.openings))

/**
 * A 1px rim in --wall-outline drawn under every wall, so a stored wall colour close to the canvas
 * background (a near-black wall in dark mode, a white one in light mode) still reads. All rims go
 * beneath all walls so a rim never draws over a neighbour at a shared corner.
 */
const WallOutline = memo(function WallOutline({ wall: w, cut, zoom, joinA, joinB }: { wall: Wall; cut: boolean; zoom: number; joinA: boolean; joinB: boolean }) {
  const t = w.thickness || FALLBACK_THICKNESS
  const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)
  if (len === 0) return null
  const px = 1 / zoom
  const ux = ((w.b.x - w.a.x) / len) * px
  const uy = ((w.b.y - w.a.y) / len) * px
  return (
    <g mask={cut ? `url(#${wallMaskId(w.id)})` : undefined} pointerEvents="none" data-testid="wall-outline">
      <line x1={w.a.x - ux} y1={w.a.y - uy} x2={w.b.x + ux} y2={w.b.y + uy} stroke="var(--wall-outline)" strokeWidth={t + 2 * px} strokeLinecap="butt" />
      {joinA && <circle cx={w.a.x} cy={w.a.y} r={t / 2 + px} fill="var(--wall-outline)" />}
      {joinB && <circle cx={w.b.x} cy={w.b.y} r={t / 2 + px} fill="var(--wall-outline)" />}
    </g>
  )
})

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
  const ends = useMemo(() => {
    const m = new Map<string, number>()
    for (const w of walls) for (const p of [w.a, w.b]) m.set(endKey(p), (m.get(endKey(p)) ?? 0) + 1)
    return m
  }, [walls])
  return (
    <g>
      {walls.map((w) => (
        <WallOutline
          key={`rim-${w.id}`}
          wall={w}
          cut={byWall.has(w.id)}
          zoom={zoom}
          joinA={(ends.get(endKey(w.a)) ?? 0) > 1}
          joinB={(ends.get(endKey(w.b)) ?? 0) > 1}
        />
      ))}
      {walls.map((w) => (
        <WallItem
          key={w.id}
          wall={w}
          openings={byWall.get(w.id) ?? EMPTY}
          selected={selection.includes(w.id)}
          zoom={zoom}
          joinA={(ends.get(endKey(w.a)) ?? 0) > 1}
          joinB={(ends.get(endKey(w.b)) ?? 0) > 1}
        />
      ))}
    </g>
  )
}
