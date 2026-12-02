import { useState } from "react"
import { ResponsiveDialog } from "@/components/ResponsiveDialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Unit } from "@/model/types"
import { parseLength } from "@/model/units"

const MAX_CM = 1_000_000
const EXAMPLE: Record<Unit, string> = { cm: "250", m: "2.5", "ft-in": "8'2\"" }

export function CalibrateDialog({
  open,
  unit,
  hasDrawing = false,
  scaleDrawingDefault = true,
  onConfirm,
  onCancel,
}: {
  open: boolean
  unit: Unit
  hasDrawing?: boolean
  /** Whether "Also scale the drawing" starts ticked; off when a plan was just added or replaced under an existing drawing. */
  scaleDrawingDefault?: boolean
  onConfirm: (cm: number, scaleDrawing: boolean) => void
  onCancel: () => void
}) {
  return (
    <ResponsiveDialog open={open} onOpenChange={(o) => !o && onCancel()} title="Set the scale" description="What is the real distance between these points?">
      {open && <Form unit={unit} hasDrawing={hasDrawing} scaleDrawingDefault={scaleDrawingDefault} onConfirm={onConfirm} onCancel={onCancel} />}
    </ResponsiveDialog>
  )
}

// Mounted only while open so the typed value and error reset each time.
function Form({ unit, hasDrawing, scaleDrawingDefault, onConfirm, onCancel }: { unit: Unit; hasDrawing: boolean; scaleDrawingDefault: boolean; onConfirm: (cm: number, scaleDrawing: boolean) => void; onCancel: () => void }) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [scaleDrawing, setScaleDrawing] = useState(scaleDrawingDefault)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const cm = parseLength(text, unit)
    if (cm === null || !Number.isFinite(cm) || cm <= 0) return setError(`Enter a positive length, e.g. ${EXAMPLE[unit]}`)
    if (cm > MAX_CM) return setError("Value is too large")
    onConfirm(cm, hasDrawing && scaleDrawing)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Label htmlFor="calibrate-length">Real distance ({unit})</Label>
      <Input
        id="calibrate-length"
        className="h-11"
        inputMode="text"
        autoFocus
        autoComplete="off"
        placeholder={EXAMPLE[unit]}
        value={text}
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          setText(e.target.value)
          setError(null)
        }}
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {hasDrawing && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5" checked={scaleDrawing} onChange={(e) => setScaleDrawing(e.target.checked)} />
          Also scale the drawing
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="h-11">
          Set scale
        </Button>
      </div>
    </form>
  )
}
