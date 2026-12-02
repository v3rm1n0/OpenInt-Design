import { AppWindow, Circle, Image as ImageIcon, DoorOpen, MousePointer2, MoveHorizontal, PenLine, Redo2, Square, Tag, Trash2, Undo2, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Tool } from "./useTool"

export const TOOL_BUTTONS: { tool: Tool; label: string; icon: LucideIcon }[] = [
  { tool: "select", label: "Select", icon: MousePointer2 },
  { tool: "wall", label: "Wall", icon: PenLine },
  { tool: "door", label: "Door", icon: DoorOpen },
  { tool: "window", label: "Window", icon: AppWindow },
  { tool: "walkway", label: "Walkway", icon: MoveHorizontal },
  { tool: "block", label: "Furniture", icon: Square },
  { tool: "circle", label: "Circle", icon: Circle },
  { tool: "label", label: "Label", icon: Tag },
]

const btn =
  "flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"

export function Toolbar({
  tool,
  onTool,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  canDelete,
  onDelete,
  planOpen = false,
  onPlan = () => {},
}: {
  tool: Tool
  onTool: (t: Tool) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  canDelete: boolean
  onDelete: () => void
  planOpen?: boolean
  onPlan?: () => void
}) {
  return (
    <nav
      aria-label="Tools"
      className="flex shrink-0 items-center md:order-first gap-1 border-t bg-background px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:w-16 md:flex-col md:overflow-y-auto md:border-t-0 md:border-r md:px-1 md:pt-2 md:pb-2"
    >
      <div data-testid="tool-scroll" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto md:contents">
        {TOOL_BUTTONS.map(({ tool: t, label, icon: Icon }) => (
          <button
            key={t}
            type="button"
            aria-label={label}
            aria-pressed={tool === t}
            onClick={() => onTool(t)}
            className={cn(btn, tool === t && "bg-primary text-primary-foreground hover:bg-primary/90")}
          >
            <Icon className="size-5" />
            {label}
          </button>
        ))}
        <button type="button" aria-label="Plan" aria-pressed={planOpen} onClick={onPlan} className={cn(btn, "md:hidden", planOpen && "bg-muted")}>
          <ImageIcon className="size-5" />
          Plan
        </button>
      </div>
      <div className="h-6 w-px shrink-0 bg-border md:my-1 md:h-px md:w-6" aria-hidden />
      <div role="group" aria-label="Actions" className="flex shrink-0 items-center gap-1 md:flex-col">
        <button type="button" aria-label="Undo" disabled={!canUndo} onClick={onUndo} className={btn}>
          <Undo2 className="size-5" />
          Undo
        </button>
        <button type="button" aria-label="Redo" disabled={!canRedo} onClick={onRedo} className={btn}>
          <Redo2 className="size-5" />
          Redo
        </button>
        <button type="button" aria-label="Delete" disabled={!canDelete} onClick={onDelete} className={btn}>
          <Trash2 className="size-5" />
          Delete
        </button>
      </div>
    </nav>
  )
}
