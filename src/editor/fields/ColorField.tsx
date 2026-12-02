import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export const PALETTE: { name: string; value: string }[] = [
  { name: "White", value: "#ffffff" },
  { name: "Light grey", value: "#e5e7eb" },
  { name: "Wall grey", value: "#9ca3af" },
  { name: "Dark grey", value: "#4b5563" },
  { name: "Oak", value: "#d2b48c" },
  { name: "Walnut", value: "#a0724a" },
  { name: "Dark wood", value: "#5b3a29" },
  { name: "Blue", value: "#2563eb" },
  { name: "Green", value: "#16a34a" },
  { name: "Red", value: "#dc2626" },
]

/** Swatches commit immediately; the native picker commits once when the pick ends (change/blur), not on every drag tick. */
export function ColorField({ value, onCommit }: { value: string; onCommit: (color: string) => void }) {
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLInputElement>(null)
  const latest = useRef({ value, onCommit })
  latest.current = { value, onCommit }

  useEffect(() => setDraft(value), [value])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const done = () => {
      if (el.value !== latest.current.value) latest.current.onCommit(el.value)
    }
    el.addEventListener("change", done)
    return () => el.removeEventListener("change", done)
  }, [])

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-xs font-medium text-muted-foreground">Color</legend>
      <div className="flex flex-wrap gap-1">
        {PALETTE.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-label={`Color ${c.value}`}
            title={c.name}
            aria-pressed={value.toLowerCase() === c.value}
            onClick={() => value.toLowerCase() !== c.value && onCommit(c.value)}
            className="flex size-11 items-center justify-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span
              className={cn("size-7 rounded-full border border-black/20", value.toLowerCase() === c.value && "ring-2 ring-primary ring-offset-2 ring-offset-background")}
              style={{ background: c.value }}
            />
          </button>
        ))}
        <input
          ref={ref}
          type="color"
          aria-label="Custom color"
          value={/^#[0-9a-f]{6}$/i.test(draft) ? draft : "#000000"}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => draft && draft !== value && onCommit(draft)}
          className="size-11 cursor-pointer rounded-lg border bg-transparent p-1"
        />
      </div>
    </fieldset>
  )
}
