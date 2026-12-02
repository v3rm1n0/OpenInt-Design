import type { Wall } from "@/model/types"
import { HANDLE_VISUAL_PX } from "./objectGeometry"

/** Visual knobs only; the select tool does the 44px hit-testing. */
export function WallHandles({ wall: w, zoom }: { wall: Wall; zoom: number }) {
  const px = 1 / zoom
  return (
    <g data-testid="wall-handles" pointerEvents="none">
      {[w.a, w.b].map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`} data-testid="wall-handle">
          <circle r={(HANDLE_VISUAL_PX / 2) * px} fill="var(--handle-fill)" stroke="var(--selection)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </g>
  )
}
