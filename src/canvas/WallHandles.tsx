import type { Wall } from "@/model/types"
import { HANDLE_HIT_PX, HANDLE_VISUAL_PX } from "./objectGeometry"

/** Pointer routing is done by the select tool; the transparent circle only documents the hit area. */
export function WallHandles({ wall: w, zoom }: { wall: Wall; zoom: number }) {
  const px = 1 / zoom
  return (
    <g data-testid="wall-handles" pointerEvents="none">
      {[w.a, w.b].map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`} data-testid="wall-handle">
          <circle r={(HANDLE_HIT_PX / 2) * px} fill="transparent" />
          <circle r={(HANDLE_VISUAL_PX / 2) * px} fill="#fff" stroke="#2563eb" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </g>
  )
}
