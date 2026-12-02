import { useEffect, useRef, useState } from "react"
import { buttonVariants } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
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

// A swatch shows its pressed state as a primary ring around the dot: a primary fill would hide light swatches in dark mode.
const SELECTED_DOT = "group-aria-pressed/toggle:ring-2 group-aria-pressed/toggle:ring-primary group-aria-pressed/toggle:ring-offset-2 group-aria-pressed/toggle:ring-offset-background"
const SELECTED_CUSTOM =
  "[&::-moz-color-swatch]:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--primary)] [&::-webkit-color-swatch]:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--primary)]"

/** Swatches commit immediately; the native picker commits once when the pick ends (change/blur), not on every drag tick. */
export function ColorField({ value, onCommit }: { value: string; onCommit: (color: string) => void }) {
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLInputElement>(null)
  const latest = useRef({ value, onCommit })
  latest.current = { value, onCommit }

  useEffect(() => setDraft(value), [value])

  const current = value.toLowerCase()
  const custom = current !== "" && !PALETTE.some((c) => c.value === current)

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
        <input
          ref={ref}
          type="color"
          aria-label="Custom color"
          value={/^#[0-9a-f]{6}$/i.test(draft) ? draft : "#000000"}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => draft && draft !== value && onCommit(draft)}
          className={cn(
            buttonVariants({ variant: "outline", size: "icon-touch" }),
            "cursor-pointer p-[7px] [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-foreground/20 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-foreground/20 [&::-webkit-color-swatch-wrapper]:p-0",
            custom && SELECTED_CUSTOM,
          )}
        />
        {PALETTE.map((c) => (
          <Toggle
            key={c.value}
            size="icon-touch"
            aria-label={`Color ${c.value}`}
            title={c.name}
            pressed={current === c.value}
            onPressedChange={() => current !== c.value && onCommit(c.value)}
            className="aria-pressed:bg-transparent aria-pressed:hover:bg-muted"
          >
            <span className={cn("size-7 rounded-full border border-foreground/20", SELECTED_DOT)} style={{ background: c.value }} />
          </Toggle>
        ))}
      </div>
    </fieldset>
  )
}
