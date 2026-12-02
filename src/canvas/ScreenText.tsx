import type { ReactNode } from "react"

const FONT_PX = 12

/** Text anchored at a world point that keeps a constant on-screen size at any zoom. */
export function ScreenText({
  x,
  y,
  zoom,
  deg = 0,
  fontPx = FONT_PX,
  testId,
  children,
}: {
  x: number
  y: number
  zoom: number
  deg?: number
  fontPx?: number
  testId?: string
  children: ReactNode
}) {
  return (
    <text
      x={x}
      y={y}
      transform={deg ? `rotate(${deg} ${x} ${y})` : undefined}
      fontSize={fontPx / zoom}
      textAnchor="middle"
      dominantBaseline="central"
      fill="var(--dimension-text)"
      stroke="var(--dimension-halo)"
      strokeWidth={3 / zoom}
      strokeLinejoin="round"
      paintOrder="stroke"
      pointerEvents="none"
      style={{ pointerEvents: "none", userSelect: "none" }}
      data-testid={testId}
    >
      {children}
    </text>
  )
}
