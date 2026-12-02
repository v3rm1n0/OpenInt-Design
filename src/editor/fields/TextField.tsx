import type { Ref } from "react"
import { CommitField } from "./CommitField"

/** Empty text means undefined. */
export function TextField({
  label,
  value,
  onCommit,
  inputRef,
}: {
  label: string
  value: string | undefined
  onCommit: (v: string | undefined) => void
  inputRef?: Ref<HTMLInputElement>
}) {
  return (
    <CommitField<string | undefined>
      label={label}
      value={value}
      inputRef={inputRef}
      format={(v) => v ?? ""}
      parse={(t) => ({ value: t.trim().slice(0, 200) || undefined })}
      onCommit={onCommit}
    />
  )
}
