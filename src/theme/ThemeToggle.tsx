import { Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Hint } from "@/components/Hint"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Choice = "system" | "light" | "dark"

const ORDER: Choice[] = ["system", "light", "dark"]
const META: Record<Choice, { label: string; icon: typeof Sun }> = {
  system: { label: "System", icon: Monitor },
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
}

const asChoice = (t: string | undefined): Choice => (t === "light" || t === "dark" ? t : "system")

/** Cycles System → Light → Dark. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const current = asChoice(theme)
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]
  const { label, icon: Icon } = META[current]
  return (
    <Hint label={`Theme: ${label} (switch to ${META[next].label.toLowerCase()})`}>
      <Button variant="ghost" size="icon-touch" aria-label={`Theme: ${label}`} onClick={() => setTheme(next)} className={cn(className)}>
        <Icon />
      </Button>
    </Hint>
  )
}
