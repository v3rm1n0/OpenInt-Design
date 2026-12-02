import { CommitField } from "./CommitField"

export function NumberField({
  label,
  value,
  suffix = "",
  onCommit,
}: {
  label: string
  value: number
  suffix?: string
  onCommit: (n: number) => string | void
}) {
  return (
    <CommitField<number>
      label={label}
      value={value}
      inputMode="decimal"
      format={(v) => `${Number(v.toFixed(2))}${suffix}`}
      parse={(text) => {
        const n = Number(text.trim().replace(suffix, ""))
        return text.trim() && Number.isFinite(n) ? { value: n } : { error: "Enter a number" }
      }}
      onCommit={onCommit}
    />
  )
}
