import { useId } from "react"
import type { Camera } from "./camera"

const MINOR_CM = 10
const MAJOR_CM = 100
const MIN_PX = 8

function Lines({ id, camera, cm, stroke, opacity }: { id: string; camera: Camera; cm: number; stroke: string; opacity: number }) {
  const s = cm * camera.zoom
  if (s < MIN_PX) return null
  const mod = (v: number) => ((v % s) + s) % s
  return (
    <>
      <pattern id={id} width={s} height={s} x={mod(-camera.x * camera.zoom)} y={mod(-camera.y * camera.zoom)} patternUnits="userSpaceOnUse">
        <path
          d={`M 0 0.5 H ${s} M 0.5 0 V ${s}`}
          fill="none"
          stroke={stroke}
          strokeOpacity={opacity}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </>
  )
}

/** Screen-space grid: drawn in pixels from the camera so it never needs the viewport size. */
export function Grid({ camera }: { camera: Camera }) {
  const uid = useId().replace(/:/g, "")
  return (
    <svg width="100%" height="100%" className="pointer-events-none" aria-hidden>
      <Lines id={`${uid}-minor`} camera={camera} cm={MINOR_CM} stroke="var(--border)" opacity={0.6} />
      <Lines id={`${uid}-major`} camera={camera} cm={MAJOR_CM} stroke="var(--muted-foreground)" opacity={0.3} />
    </svg>
  )
}
