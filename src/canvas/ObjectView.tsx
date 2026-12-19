import { memo } from "react"
import { labelColorFor } from "@/lib/contrast"
import { safeColor } from "@/lib/safeColor"
import type { Obj } from "@/model/types"

const LABEL_PX = 13
const STROKE = { stroke: "var(--object-stroke)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" as const }

const ObjectItem = memo(function ObjectItem({ obj: o, zoom, showLabel }: { obj: Obj; zoom: number; showLabel: boolean }) {
  return (
    <g data-testid={`object-${o.kind}`}>
      <g transform={`translate(${o.x} ${o.y}) rotate(${o.rotation})`}>
        {o.kind === "circle" ? (
          <ellipse rx={o.w / 2} ry={o.h / 2} fill={safeColor(o.color)} {...STROKE} />
        ) : o.kind === "pane" ? (
          <rect x={-o.w / 2} y={-o.h / 2} width={o.w} height={o.h} fill={safeColor(o.color)} fillOpacity={0.55} {...STROKE} strokeDasharray="4 3" />
        ) : (
          <rect x={-o.w / 2} y={-o.h / 2} width={o.w} height={o.h} fill={safeColor(o.color)} {...STROKE} />
        )}
      </g>
      {showLabel && o.label && (
        <text
          transform={`translate(${o.x} ${o.y}) scale(${1 / zoom})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={LABEL_PX}
          fill={labelColorFor(o.color)}
          pointerEvents="none"
        >
          {o.label}
        </text>
      )}
    </g>
  )
})

export function ObjectView({
  objects,
  zoom,
  overrides,
  showLabels = true,
}: {
  objects: Obj[]
  zoom: number
  showLabels?: boolean
  overrides?: Record<string, Partial<Obj>>
}) {
  return (
    <>
      {objects.map((o) => {
        const patch = overrides?.[o.id]
        return <ObjectItem key={o.id} obj={patch ? { ...o, ...patch } : o} zoom={zoom} showLabel={showLabels} />
      })}
    </>
  )
}
