import type { Wall } from "@/model/types"

const FALLBACK_THICKNESS = 15

export function WallView({ walls }: { walls: Wall[] }) {
  return (
    <g>
      {walls.map((w) => {
        const t = w.thickness || FALLBACK_THICKNESS
        const color = w.color || "var(--foreground)"
        return (
          <line
            key={w.id}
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
      })}
    </g>
  )
}
