import { memo, useMemo, type ReactNode } from "react"
import type { Background, Obj, Opening, Project, Unit, Wall } from "@/model/types"
import { formatArea, formatLength } from "@/model/units"
import { BackgroundView } from "./BackgroundView"
import { DimensionLabel } from "./DimensionLabel"
import { ObjectView } from "./ObjectView"
import { OpeningView } from "./OpeningView"
import { ScreenText } from "./ScreenText"
import { Viewport, type ViewportPointerEvent } from "./Viewport"
import { WallView } from "./WallView"
import type { Camera } from "./camera"
import { roomLabels } from "./roomLabels"

const FALLBACK_THICKNESS = 15
const NO_IDS: string[] = []
const TAG_OFFSET_PX = 14
const LABEL_STACK_PX = 16

const Layers = memo(function Layers({
  walls,
  openings,
  objects,
  overrides,
  selection,
  unit,
  zoom,
  showDims,
  showLabels,
  showHeights,
  showRooms,
}: {
  walls: Wall[]
  openings: Opening[]
  objects: Obj[]
  overrides?: Record<string, Partial<Obj>>
  selection: string[]
  unit: Unit
  zoom: number
  showDims: boolean
  showLabels: boolean
  showHeights: boolean
  showRooms: boolean
}) {
  const panes = useMemo(() => objects.filter((o) => o.kind === "pane"), [objects])
  const furniture = useMemo(() => objects.filter((o) => o.kind !== "pane"), [objects])
  const rooms = useMemo(() => (showRooms ? roomLabels(walls) : []), [showRooms, walls])
  return (
    <>
      <ObjectView objects={panes} zoom={zoom} overrides={overrides} showLabels={showLabels} />
      <WallView walls={walls} openings={openings} selection={selection} zoom={zoom} />
      <OpeningView openings={openings} walls={walls} unit={unit} zoom={zoom} showDims={showDims} selection={selection} />
      <ObjectView objects={furniture} zoom={zoom} overrides={overrides} showLabels={showLabels} />
      {showDims &&
        walls.map((w) => (
          <DimensionLabel key={w.id} a={w.a} b={w.b} unit={unit} zoom={zoom} offsetCm={(w.thickness || FALLBACK_THICKNESS) / 2} />
        ))}
      {showLabels &&
        walls.map(
          (w) =>
            w.label && (
              <DimensionLabel
                key={`l-${w.id}`}
                a={w.a}
                b={w.b}
                unit={unit}
                zoom={zoom}
                side={-1}
                offsetCm={(w.thickness || FALLBACK_THICKNESS) / 2}
                text={w.label}
                testId="wall-label"
              />
            ),
        )}
      {showHeights &&
        walls.map(
          (w) =>
            w.height !== undefined && (
              <DimensionLabel
                key={`h-${w.id}`}
                a={w.a}
                b={w.b}
                unit={unit}
                zoom={zoom}
                side={-1}
                offsetCm={(w.thickness || FALLBACK_THICKNESS) / 2 + (showLabels && w.label ? LABEL_STACK_PX / zoom : 0)}
                text={`h ${formatLength(w.height, unit)}`}
                testId="height-tag"
              />
            ),
        )}
      {showHeights &&
        objects.map((o) => {
          const shown = overrides?.[o.id] ? { ...o, ...overrides[o.id] } : o
          if (shown.height === undefined) return null
          return (
            <ScreenText key={`h-${o.id}`} x={shown.x} y={shown.y + (o.label && showLabels ? 2 * TAG_OFFSET_PX : TAG_OFFSET_PX) / zoom} zoom={zoom} fontPx={11} testId="height-tag">
              {`h ${formatLength(shown.height, unit)}`}
            </ScreenText>
          )
        })}
      {rooms.map((r) => (
        <ScreenText key={r.key} x={r.at.x} y={r.at.y} zoom={zoom} fontPx={13} testId="room-area">
          {formatArea(r.area, unit)}
        </ScreenText>
      ))}
    </>
  )
})

export interface SceneViewProps {
  project: Project
  camera: Camera
  onCamera: (c: Camera) => void
  showDimensions?: boolean
  showLabels?: boolean
  showBackground?: boolean
  showHeights?: boolean
  showRooms?: boolean
  readOnly?: boolean
  onPointer?: (e: ViewportPointerEvent) => boolean | void
  getCursor?: () => string | undefined
  /** Live per-object patches while an object is being dragged. */
  overrides?: Record<string, Partial<Obj>>
  selection?: string[]
  /** Replaces the stored walls/openings while a tool previews a change. */
  scene?: { walls?: Wall[]; openings?: Opening[] }
  /** A storey drawn faintly beneath the scene for reference; never interactive. */
  ghost?: Project
  /** Replaces the stored background while it is being moved. */
  background?: Background
  onImageError?: () => void
  /** Editor-only overlays drawn above the scene. */
  children?: ReactNode
}

/** The read-only scene shared by the editor and the presenter. */
export function SceneView({
  project,
  camera,
  onCamera,
  showDimensions = true,
  showLabels = true,
  showBackground = true,
  showHeights = false,
  showRooms = false,
  readOnly,
  onPointer,
  getCursor,
  overrides,
  selection = NO_IDS,
  scene,
  ghost,
  background,
  onImageError,
  children,
}: SceneViewProps) {
  const bg = background ?? project.background
  return (
    <Viewport
      camera={camera}
      onCamera={onCamera}
      onPointer={onPointer}
      getCursor={getCursor}
      readOnly={readOnly}
      underlay={showBackground && bg && <BackgroundView background={bg} onImageError={onImageError} />}
    >
      {ghost && (
        <g opacity={0.25} pointerEvents="none" data-testid="level-ghost">
          <Layers
            walls={ghost.walls}
            openings={ghost.openings}
            objects={ghost.objects}
            selection={NO_IDS}
            unit={ghost.unit}
            zoom={camera.zoom}
            showDims={false}
            showLabels={false}
            showHeights={false}
            showRooms={false}
          />
        </g>
      )}
      <Layers
        walls={scene?.walls ?? project.walls}
        openings={scene?.openings ?? project.openings}
        objects={project.objects}
        overrides={overrides}
        selection={selection}
        unit={project.unit}
        zoom={camera.zoom}
        showDims={showDimensions}
        showLabels={showLabels}
        showHeights={showHeights}
        showRooms={showRooms}
      />
      {children}
    </Viewport>
  )
}
