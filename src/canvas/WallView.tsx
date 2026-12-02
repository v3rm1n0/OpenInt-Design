import type { Opening, Wall } from "@/model/types"

const FALLBACK_THICKNESS = 15
const EMPTY: Opening[] = []

export const wallMaskId = (wallId: string) => `wallmask-${wallId}`

/** Each wall is cut only by its own openings, via a mask in the wall's local frame. */
export function WallView({ walls, openings = EMPTY }: { walls: Wall[]; openings?: Opening[] }) {
  return (
    <g>
      {walls.map((w) => {
        const t = w.thickness || FALLBACK_THICKNESS
        const color = w.color || "var(--foreground)"
        const cuts = openings.filter((o) => o.wallId === w.id)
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
        if (cuts.length === 0) return <g key={w.id}>{line}</g>
        const angle = (Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180) / Math.PI
        const id = wallMaskId(w.id)
        return (
          <g key={w.id}>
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
      })}
    </g>
  )
}
