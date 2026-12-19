import { useEffect, useId, useState, type Ref } from "react"
import { Input } from "@/components/ui/input"

export interface CommitFieldProps<T> {
  label: string
  value: T
  format: (v: T) => string
  /** Returns the parsed value or an error message. */
  parse: (text: string) => { value: T } | { error: string }
  /** Returning a string rejects the edit and shows it as the hint. */
  onCommit: (v: T) => string | void
  inputRef?: Ref<HTMLInputElement>
  inputMode?: "text" | "decimal"
  placeholder?: string
}

/** Text input that commits on blur/Enter; invalid or rejected text leaves the stored value untouched. */
export function CommitField<T>({ label, value, format, parse, onCommit, inputRef, inputMode = "text", placeholder }: CommitFieldProps<T>) {
  const id = useId()
  const shown = format(value)
  const [text, setText] = useState(shown)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setText(shown)
    setError(null)
  }, [shown])

  const commit = () => {
    if (text === shown) {
      setError(null)
      return
    }
    const parsed = parse(text)
    if ("error" in parsed) {
      setError(parsed.error)
      return
    }
    const rejected = onCommit(parsed.value)
    setError(typeof rejected === "string" ? rejected : null)
    if (typeof rejected !== "string") setText(shown)
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <Input
        id={id}
        ref={inputRef}
        value={text}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-hint` : undefined}
        className="h-11 text-base"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
          else if (e.key === "Escape") {
            setText(shown)
            setError(null)
          }
        }}
      />
      {error && (
        <p id={`${id}-hint`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
