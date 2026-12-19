import { formatLength, parseLength } from "@/model/units"
import type { Unit } from "@/model/types"
import { CommitField } from "./CommitField"

const MAX_CM = 1_000_000

type Result = string | void
type Props = {
  label: string
  unit: Unit
  /** Smallest accepted value in cm. */
  min?: number
  allowZero?: boolean
  placeholder?: string
} & (
  | { optional?: false; value: number; onCommit: (cm: number) => Result }
  | { optional: true; value: number | undefined; onCommit: (cm: number | undefined) => Result }
)

export function LengthField({ label, unit, min = 0, allowZero, optional, placeholder, value, onCommit }: Props) {
  return (
    <CommitField<number | undefined>
      label={label}
      placeholder={placeholder}
      value={value}
      format={(v) => (v === undefined ? "" : formatLength(v, unit))}
      parse={(text) => {
        if (!text.trim()) return optional ? { value: undefined } : { error: "Enter a length" }
        const cm = parseLength(text, unit)
        if (cm !== null && (!Number.isFinite(cm) || cm > MAX_CM)) return { error: "Value is too large" }
        if (cm === null) return { error: "Enter a positive length, e.g. 2.5 m" }
        if (cm < min || (cm === 0 && !allowZero)) {
          return { error: min > 0 ? `Must be at least ${formatLength(min, unit)}` : "Must be greater than zero" }
        }
        return { value: cm }
      }}
      onCommit={(v) => (onCommit as (cm: number | undefined) => Result)(v)}
    />
  )
}
