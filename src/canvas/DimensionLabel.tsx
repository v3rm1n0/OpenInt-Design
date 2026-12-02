import { formatLength } from "@/model/units"
import type { Unit, Vec2 } from "@/model/types"
import { ScreenText } from "./ScreenText"

const OFFSET_PX = 12

export function DimensionLabel({
  a,
  b,
  unit,
  zoom,
  offsetCm = 0,
  text,
  side = 1,
  testId = "dimension-label",
}: {
  a: Vec2
  b: Vec2
  unit: Unit
  zoom: number
  offsetCm?: number
  /** Replaces the formatted length. */
  text?: string
  /** 1 puts the label above the line, -1 below it. */
  side?: 1 | -1
  testId?: string
}) {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  let deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  if (deg > 90 || deg <= -90) deg += 180
  const rad = (deg * Math.PI) / 180
  // Offset along the normal of the (never upside-down) text direction: always above the line.
  const off = (offsetCm + OFFSET_PX / zoom) * side
  const x = (a.x + b.x) / 2 + Math.sin(rad) * off
  const y = (a.y + b.y) / 2 - Math.cos(rad) * off
  return (
    <ScreenText x={x} y={y} zoom={zoom} deg={deg} testId={testId}>
      {text ?? formatLength(len, unit)}
    </ScreenText>
  )
}
