import { useRef, useState } from "react"
import { Hand, ImagePlus, Lock, LockOpen, Ruler, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { ImageError, prepareImage } from "@/lib/image"
import { readAsDataUrl, checkImageFile } from "@/pages/createProject"
import type { Background } from "@/model/types"
import { useProject } from "@/store/projectStore"
import { useEditorUi } from "./editorUi"
import type { Tool } from "./useTool"

const MIN_OPACITY = 0.1

type Prepared = { dataUrl: string; factor: number } | { error: string }

async function preparePlanImage(file: File): Promise<Prepared> {
  const problem = checkImageFile(file)
  if (problem) return { error: problem }
  try {
    return await prepareImage(await readAsDataUrl(file), file.type)
  } catch (e) {
    return { error: e instanceof ImageError ? e.message : "Couldn't read that image. Try another file." }
  }
}

/** Adds a floor plan image to a project that has none, then lets the caller start calibration. */
export function AddPlanButton({ onAdded }: { onAdded?: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const add = async (file: File) => {
    const out = await preparePlanImage(file)
    if ("error" in out) return setError(out.error)
    setError(null)
    useProject.getState().setBackground({ image: out.dataUrl, pxPerCm: 1, x: 0, y: 0, opacity: 0.5, locked: false })
    onAdded?.()
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" size="touch" className="w-full justify-start" onClick={() => fileRef.current?.click()}>
        <ImagePlus /> Add floor plan image
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Floor plan image"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) void add(f)
        }}
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function BackgroundPanel({ background: bg, tool, onTool, onReplaced }: { background: Background; tool: Tool; onTool: (t: Tool) => void; onReplaced?: () => void }) {
  const { setBackground } = useProject.getState()
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [opacity, setOpacity] = useState<number | null>(null)
  const moving = tool === "moveBg"

  const replace = async (file: File) => {
    const out = await preparePlanImage(file)
    if ("error" in out) return setError(out.error)
    const current = useProject.getState().project?.background ?? bg
    // The stored image shrank by `factor`, so the same world size needs proportionally fewer cm per pixel.
    // A new image invalidates the old lock: unlock so the scale can be set again.
    setBackground({ ...current, image: out.dataUrl, pxPerCm: current.pxPerCm * out.factor, locked: false })
    setError(null)
    onReplaced?.()
  }

  const row = "w-full justify-start"
  const is3d = useEditorUi((s) => s.view === "3d")
  return (
    <section aria-label="Floor plan" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="plan-opacity">Opacity</Label>
        <Slider
          id="plan-opacity"
          disabled={is3d}
          aria-label="Plan opacity"
          min={MIN_OPACITY}
          max={1}
          step={0.05}
          value={[opacity ?? bg.opacity]}
          onValueChange={(v) => setOpacity(Array.isArray(v) ? v[0] : v)}
          onValueCommitted={(v) => {
            const next = Array.isArray(v) ? v[0] : v
            setOpacity(null)
            if (next !== bg.opacity) setBackground({ ...bg, opacity: next })
          }}
          className="min-h-11"
        />
      </div>
      <Button
        type="button"
        variant="outline"
        size="touch"
        aria-pressed={bg.locked}
        className={row}
        onClick={() => {
          if (!bg.locked && moving) onTool("select")
          setBackground({ ...bg, locked: !bg.locked })
        }}
      >
        {bg.locked ? <Lock /> : <LockOpen />}
        {bg.locked ? "Plan locked" : "Lock plan"}
      </Button>
      <Button
        type="button"
        variant={moving ? "default" : "outline"}
        size="touch"
        aria-pressed={moving}
        disabled={bg.locked}
        className={row}
        onClick={() => onTool(moving ? "select" : "moveBg")}
      >
        <Hand /> Move plan
      </Button>
      <Button type="button" variant="outline" size="touch" disabled={bg.locked} className={row} onClick={() => onTool("calibrate")}>
        <Ruler /> Calibrate scale
      </Button>
      {bg.locked && <p className="text-sm text-muted-foreground">Unlock the plan to calibrate</p>}
      <Button type="button" variant="outline" size="touch" className={row} onClick={() => fileRef.current?.click()}>
        <ImagePlus /> Replace image
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Replacement plan image"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) void replace(f)
        }}
      />
      <Button
        type="button"
        variant="destructive"
        size="touch"
        className={row}
        onClick={() => {
          if (tool === "moveBg" || tool === "calibrate") onTool("select")
          setBackground(undefined)
        }}
      >
        <Trash2 /> Remove image
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  )
}
