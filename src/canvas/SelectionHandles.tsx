import type { Obj } from "@/model/types"
import { HANDLE_HIT_PX, HANDLE_VISUAL_PX, localHandles } from "./objectGeometry"

/** Hit areas are transparent circles of HANDLE_HIT_PX; the visible knobs are HANDLE_VISUAL_PX. Pointer routing is done by the tool. */
export function SelectionHandles({ obj: o, zoom }: { obj: Obj; zoom: number }) {
  const h = localHandles(o, zoom)
  const px = 1 / zoom
  const knob = { fill: "var(--handle-fill)", stroke: "var(--selection)", strokeWidth: 2, vectorEffect: "non-scaling-stroke" as const }
  return (
    <g transform={`translate(${o.x} ${o.y}) rotate(${o.rotation})`} data-testid="selection-handles">
      {o.kind === "circle" ? (
        <ellipse rx={o.w / 2} ry={o.h / 2} fill="none" stroke="var(--selection)" strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      ) : (
        <rect x={-o.w / 2} y={-o.h / 2} width={o.w} height={o.h} fill="none" stroke="var(--selection)" strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      )}
      <line x1={0} y1={-o.h / 2} x2={h.rotate.x} y2={h.rotate.y} stroke="var(--selection)" strokeWidth={1} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      {[
        { id: "resize", p: h.resize },
        { id: "rotate", p: h.rotate },
      ].map(({ id, p }) => (
        <g key={id} transform={`translate(${p.x} ${p.y})`} data-testid={`handle-${id}`} pointerEvents="none">
          <circle r={(HANDLE_HIT_PX / 2) * px} fill="transparent" />
          <circle r={(HANDLE_VISUAL_PX / 2) * px} {...knob} />
        </g>
      ))}
    </g>
  )
}
