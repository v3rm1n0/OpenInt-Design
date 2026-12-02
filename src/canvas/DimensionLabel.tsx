import { formatLength } from "@/model/units"
import type { Unit, Vec2 } from "@/model/types"

const FONT_PX = 12
const OFFSET_PX = 12

export function DimensionLabel({ a, b, unit, zoom, offsetCm = 0 }: { a: Vec2; b: Vec2; unit: Unit; zoom: number; offsetCm?: number }) {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  let deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  if (deg > 90 || deg <= -90) deg += 180
  const rad = (deg * Math.PI) / 180
  // Offset along the normal of the (never upside-down) text direction: always above the line.
  const off = offsetCm + OFFSET_PX / zoom
  const x = (a.x + b.x) / 2 + Math.sin(rad) * off
  const y = (a.y + b.y) / 2 - Math.cos(rad) * off
  return (
    <text
      x={x}
      y={y}
      transform={`rotate(${deg} ${x} ${y})`}
      fontSize={FONT_PX / zoom}
      textAnchor="middle"
      dominantBaseline="central"
      fill="var(--foreground)"
      stroke="var(--background)"
      strokeWidth={3 / zoom}
      strokeLinejoin="round"
      paintOrder="stroke"
      pointerEvents="none"
      style={{ pointerEvents: "none", userSelect: "none" }}
      data-testid="dimension-label"
    >
      {formatLength(len, unit)}
    </text>
  )
}
