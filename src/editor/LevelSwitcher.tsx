import { Layers, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Hint } from "@/components/Hint"
import { cn } from "@/lib/utils"
import { MAX_LEVELS, levelCount, levelName } from "@/model/levels"
import { useProject } from "@/store/projectStore"
import { useEditorUi } from "./editorUi"

/** Storey stack for the bottom-right corner of the canvas: highest storey on top, like the building itself. */
export function LevelSwitcher({ level, className }: { level: number; className?: string }) {
  const project = useProject((s) => s.project)
  const setLevel = useEditorUi((s) => s.setLevel)
  if (!project) return null
  const count = levelCount(project)
  const levels = Array.from({ length: count }, (_, i) => count - 1 - i)
  const switchTo = (n: number) => {
    if (n === level) return
    useProject.getState().select([])
    setLevel(n)
  }
  return (
    <div role="group" aria-label="Levels" className={cn("flex flex-col items-end gap-1", className)}>
      <Hint label="Add level">
        <Button variant="outline" size="icon-touch" aria-label="Add level" disabled={count >= MAX_LEVELS} onClick={() => useProject.getState().addLevel()} className="bg-background/95 shadow-sm">
          <Plus />
        </Button>
      </Hint>
      {levels.map((n) => (
        <Button
          key={n}
          variant={n === level ? "default" : "outline"}
          size="touch"
          aria-label={levelName(n)}
          aria-pressed={n === level}
          onClick={() => switchTo(n)}
          className={cn("min-w-11 px-3 shadow-sm", n !== level && "bg-background/95")}
        >
          {n === 0 && <Layers />}
          {levelName(n)}
        </Button>
      ))}
      {count > 1 && (
        <Hint label={`Remove ${levelName(level)}`}>
          <Button variant="outline" size="icon-touch" aria-label={`Remove ${levelName(level)}`} onClick={() => useProject.getState().removeLevel(level)} className="bg-background/95 shadow-sm">
            <Minus />
          </Button>
        </Hint>
      )}
    </div>
  )
}
