import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronUp, Copy, Trash2 } from "lucide-react"
import { MIN_SIZE } from "@/canvas/objectGeometry"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { DEFAULTS, openingHeight, openingSill } from "@/model/defaults"
import { clampOpening, findRooms, wallLength } from "@/model/geometry"
import { levelCount, projectAtLevel } from "@/model/levels"
import type { Obj, Opening, Project, Wall } from "@/model/types"
import { formatArea, formatLength } from "@/model/units"
import { useProject } from "@/store/projectStore"
import { useEditorUi } from "./editorUi"
import { AddPlanButton, BackgroundPanel } from "./BackgroundPanel"
import { ColorField } from "./fields/ColorField"
import { LengthField } from "./fields/LengthField"
import { NumberField } from "./fields/NumberField"
import { TextField } from "./fields/TextField"
import type { Tool } from "./useTool"

const OVERLAP_CM = 1
const OPENING_KINDS: Opening["kind"][] = ["door", "window", "walkway"]
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

const overlaps = (project: Project, o: Opening) =>
  project.openings.some(
    (x) => x.id !== o.id && x.wallId === o.wallId && Math.min(x.offset + x.width, o.offset + o.width) - Math.max(x.offset, o.offset) > OVERLAP_CM,
  )

function Actions({ duplicate = true }: { duplicate?: boolean }) {
  const { remove, duplicateSelection } = useProject.getState()
  return (
    <div className="flex gap-2 pt-2">
      {duplicate && (
        <Button type="button" variant="outline" size="touch" className="flex-1" onClick={() => duplicateSelection()}>
          <Copy /> Duplicate
        </Button>
      )}
      <Button type="button" variant="destructive" aria-label="Delete selection" size="touch" className="flex-1" onClick={() => remove(useProject.getState().selection)}>
        <Trash2 /> Delete
      </Button>
    </div>
  )
}

function WallPanel({ wall: w, project, labelRef }: { wall: Wall; project: Project; labelRef: React.Ref<HTMLInputElement> }) {
  const { updateWall, setWallLength, setColor } = useProject.getState()
  const rooms = useMemo(() => findRooms(project.walls).filter((r) => r.wallIds.includes(w.id)), [project.walls, w.id])
  const unit = project.unit
  const len = wallLength(w)
  return (
    <>
      <LengthField
        label="Length"
        unit={unit}
        min={1}
        value={len}
        onCommit={(cm) => {
          const result = setWallLength(w.id, cm)
          if (result === "overlap") return "Move or remove openings first"
          if (result === "zero-length") return "Would collapse a connected wall"
        }}
      />
      <LengthField label="Thickness" unit={unit} value={w.thickness} onCommit={(cm) => updateWall(w.id, { thickness: cm })} />
      <LengthField label="Height" unit={unit} optional placeholder={formatLength(DEFAULTS.wall, unit)} value={w.height} onCommit={(cm) => updateWall(w.id, { height: cm })} />
      <ColorField value={w.color} onCommit={(c) => setColor([w.id], c)} />
      <TextField label="Label" value={w.label} inputRef={labelRef} onCommit={(label) => updateWall(w.id, { label })} />
      {rooms.length > 0 && (
        <p className="text-sm text-muted-foreground">Room area (centreline): {rooms.map((r) => formatArea(r.area, unit)).join(", ")}</p>
      )}
      <Actions />
    </>
  )
}

function OpeningPanel({ opening: o, project }: { opening: Opening; project: Project }) {
  const { updateOpening, setColor } = useProject.getState()
  const wall = project.walls.find((w) => w.id === o.wallId)
  const unit = project.unit
  const place = (patch: Partial<Opening>) => {
    const next = wall ? clampOpening({ ...o, ...patch }, wall) : { ...o, ...patch }
    if (overlaps(project, next)) return "Overlaps another opening"
    updateOpening(o.id, { offset: next.offset, width: next.width })
  }
  return (
    <>
      <ToggleGroup
        aria-label="Kind"
        value={[o.kind]}
        onValueChange={(v) => {
          const kind = v[0] as Opening["kind"] | undefined
          if (!kind || kind === o.kind) return
          updateOpening(o.id, kind === "window" && o.sillHeight === undefined ? { kind, sillHeight: DEFAULTS.windowSill } : { kind })
        }}
        variant="outline"
        size="touch"
        className="w-full"
      >
        {OPENING_KINDS.map((k) => (
          <ToggleGroupItem key={k} value={k} className="flex-1">
            {cap(k)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <LengthField label="Width" unit={unit} min={MIN_SIZE} value={o.width} onCommit={(width) => place({ width })} />
      <LengthField label="Offset from start" unit={unit} allowZero value={o.offset} onCommit={(offset) => place({ offset })} />
      <LengthField label="Sill height" unit={unit} allowZero optional placeholder={formatLength(openingSill(o), unit)} value={o.sillHeight} onCommit={(sillHeight) => updateOpening(o.id, { sillHeight })} />
      <LengthField label="Height" unit={unit} optional placeholder={formatLength(openingHeight(o), unit)} value={o.height} onCommit={(height) => updateOpening(o.id, { height })} />
      <ColorField value={o.color} onCommit={(c) => setColor([o.id], c)} />
      <Actions duplicate={false} />
    </>
  )
}

function ObjectPanel({ obj: o, project, labelRef }: { obj: Obj; project: Project; labelRef: React.Ref<HTMLInputElement> }) {
  const { updateObject, setColor } = useProject.getState()
  const unit = project.unit
  return (
    <>
      {o.kind === "circle" ? (
        <LengthField label="Diameter" unit={unit} min={MIN_SIZE} value={o.w} onCommit={(d) => updateObject(o.id, { w: d, h: d })} />
      ) : (
        <>
          <LengthField label="Width" unit={unit} min={MIN_SIZE} value={o.w} onCommit={(w) => updateObject(o.id, { w })} />
          <LengthField label="Length" unit={unit} min={MIN_SIZE} value={o.h} onCommit={(h) => updateObject(o.id, { h })} />
        </>
      )}
      <NumberField label="Rotation" suffix="°" value={o.rotation} onCommit={(deg) => updateObject(o.id, { rotation: ((deg % 360) + 360) % 360 })} />
      {o.kind !== "pane" && (
        <LengthField label="Height" unit={unit} optional placeholder={formatLength(DEFAULTS.object, unit)} value={o.height} onCommit={(height) => updateObject(o.id, { height })} />
      )}
      <ColorField value={o.color} onCommit={(c) => setColor([o.id], c)} />
      <TextField label="Label" value={o.label} inputRef={labelRef} onCommit={(label) => updateObject(o.id, { label })} />
      <Actions />
    </>
  )
}

function Summary({ project }: { project: Project }) {
  const area = useMemo(() => findRooms(project.walls).reduce((n, r) => n + r.area, 0), [project.walls])
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p>
        {plural(project.walls.length, "wall")}, {plural(project.openings.length, "opening")}, {plural(project.objects.length, "object")}
      </p>
      <p className="text-muted-foreground">{area > 0 ? `Total room area (centreline): ${formatArea(area, project.unit)}` : "No closed rooms yet"}</p>
    </div>
  )
}

export function Inspector({
  tool = "select",
  onTool = () => {},
  onReplaced,
  onAdded,
}: { tool?: Tool; onTool?: (t: Tool) => void; onReplaced?: () => void; onAdded?: () => void } = {}) {
  const fullProject = useProject((s) => s.project)
  const level = useEditorUi((s) => s.level)
  const project = useMemo(() => (fullProject ? projectAtLevel(fullProject, Math.min(level, levelCount(fullProject) - 1)) : null), [fullProject, level])
  const selection = useProject((s) => s.selection)
  const focusToken = useEditorUi((s) => s.focusLabel)
  const planOpen = useEditorUi((s) => s.planOpen)
  const is3d = useEditorUi((s) => s.view === "3d")
  const [expanded, setExpanded] = useState(false)
  const [wantFocus, setWantFocus] = useState(false)
  const labelRef = useRef<HTMLInputElement>(null)
  const seenToken = useRef(focusToken)

  useEffect(() => {
    if (focusToken === seenToken.current) return
    seenToken.current = focusToken
    setExpanded(true)
    setWantFocus(true)
  }, [focusToken])

  useEffect(() => {
    if (!wantFocus) return
    labelRef.current?.focus()
    setWantFocus(false)
  }, [wantFocus])

  if (!project) return null
  const id = selection.length === 1 ? selection[0] : undefined
  const wall = project.walls.find((x) => x.id === id)
  const opening = project.openings.find((x) => x.id === id)
  const obj = project.objects.find((x) => x.id === id)

  let title = "Project"
  if (selection.length > 1) title = `${selection.length} selected`
  else if (wall) title = `Wall · ${formatLength(wallLength(wall), project.unit)}`
  else if (opening) title = `${cap(opening.kind)} · ${formatLength(opening.width, project.unit)}`
  else if (obj) title = `${obj.label || (obj.kind === "block" ? "Furniture" : obj.kind === "pane" ? "Floor" : cap(obj.kind))} · ${obj.kind === "circle" ? "⌀" : ""}${formatLength(obj.w, project.unit)}`

  let body: React.ReactNode = <Summary project={project} />
  if (selection.length > 1) {
    body = (
      <>
        <ColorField value="" onCommit={(c) => useProject.getState().setColor(selection, c)} />
        <Actions />
      </>
    )
  } else if (wall) body = <WallPanel key={wall.id} wall={wall} project={project} labelRef={labelRef} />
  else if (opening) body = <OpeningPanel key={opening.id} opening={opening} project={project} />
  else if (obj) body = <ObjectPanel key={obj.id} obj={obj} project={project} labelRef={labelRef} />

  const hasSelection = selection.length > 0 && (selection.length > 1 || !!(wall || opening || obj))
  const plan = !hasSelection && project.background ? project.background : undefined
  if (plan) {
    title = "Floor plan"
    body = (
      <>
        <BackgroundPanel background={plan} tool={tool} onTool={onTool} onReplaced={onReplaced} />
        <Summary project={project} />
      </>
    )
  }
  if (!hasSelection && !project.background) {
    body = (
      <>
        <Summary project={project} />
        <AddPlanButton onAdded={onAdded} />
      </>
    )
  }
  const showPlanMobile = !hasSelection && planOpen
  return (
    <aside
      aria-label="Inspector"
      className={cn(
        "shrink-0 flex-col border-t bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:w-80 md:border-t-0 md:border-l md:pr-0 md:pl-0",
        hasSelection || showPlanMobile ? "flex" : "hidden md:flex",
      )}
    >
      <Button
        variant="ghost"
        size="touch"
        aria-expanded={expanded}
        aria-label={expanded ? "Collapse inspector" : "Expand inspector"}
        onClick={() => setExpanded((v) => !v)}
        className="w-full shrink-0 justify-start rounded-none px-3 text-left aria-expanded:bg-transparent md:pointer-events-none"
      >
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <ChevronUp className={cn("transition-transform md:hidden", expanded && "rotate-180")} />
      </Button>
      <div
        className={cn(
          "flex-col gap-3 overflow-y-auto px-3 pb-3",
          expanded || showPlanMobile ? "flex max-h-[55dvh] [@media(max-width:767px)_and_(orientation:landscape)_and_(max-height:500px)]:max-h-[45dvh]" : "hidden",
          "md:flex md:max-h-none md:min-h-0 md:flex-1",
        )}
      >
        <fieldset disabled={is3d} className="contents">
          {body}
        </fieldset>
      </div>
    </aside>
  )
}
