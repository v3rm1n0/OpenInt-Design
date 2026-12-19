import { AppWindow, Box, Circle, Image as ImageIcon, SquareDashed, DoorOpen, MousePointer2, MoveHorizontal, PenLine, Redo2, Square, Tag, Trash2, Undo2, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Toggle } from "@/components/ui/toggle"
import { useEditorUi } from "./editorUi"
import type { Tool } from "./useTool"

export const TOOL_BUTTONS: { tool: Tool; label: string; icon: LucideIcon }[] = [
  { tool: "select", label: "Select", icon: MousePointer2 },
  { tool: "wall", label: "Wall", icon: PenLine },
  { tool: "door", label: "Door", icon: DoorOpen },
  { tool: "window", label: "Window", icon: AppWindow },
  { tool: "walkway", label: "Walkway", icon: MoveHorizontal },
  { tool: "block", label: "Furniture", icon: Square },
  { tool: "circle", label: "Circle", icon: Circle },
  { tool: "pane", label: "Floor", icon: SquareDashed },
  { tool: "label", label: "Label", icon: Tag },
]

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
  const view = useEditorUi((s) => s.view)
  const setView = useEditorUi((s) => s.setView)
  const is3d = view === "3d"
  return (
    <nav
      aria-label="Tools"
      className="flex shrink-0 items-center md:order-first gap-1 border-t bg-background px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:w-16 md:flex-col md:overflow-y-auto md:border-t-0 md:border-r md:px-1 md:pt-2 md:pb-2"
    >
      <div data-testid="tool-scroll" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto md:contents">
        {TOOL_BUTTONS.map(({ tool: t, label, icon: Icon }) => (
          <Toggle key={t} size="tool" aria-label={label} pressed={tool === t} disabled={is3d} onPressedChange={() => onTool(t)} className="shrink-0">
            <Icon />
            {label}
          </Toggle>
        ))}
        <Toggle size="tool" aria-label="Plan" pressed={planOpen} disabled={is3d} onPressedChange={onPlan} className="shrink-0 md:hidden">
          <ImageIcon />
          Plan
        </Toggle>
        <Toggle size="tool" aria-label="3D view" pressed={is3d} onPressedChange={(on) => setView(on ? "3d" : "2d")} className="shrink-0">
          <Box />
          3D
        </Toggle>
      </div>
      <Separator orientation="vertical" className="h-8 data-vertical:self-center md:my-1 md:data-vertical:h-px md:data-vertical:w-6" />
      <div role="group" aria-label="Actions" className="flex shrink-0 items-center gap-1 md:flex-col">
        <Button variant="ghost" size="tool" aria-label="Undo" disabled={!canUndo} onClick={onUndo}>
          <Undo2 />
          Undo
        </Button>
        <Button variant="ghost" size="tool" aria-label="Redo" disabled={!canRedo} onClick={onRedo}>
          <Redo2 />
          Redo
        </Button>
        <Button variant="ghost" size="tool" aria-label="Delete" disabled={!canDelete || is3d} onClick={onDelete}>
          <Trash2 />
          Delete
        </Button>
      </div>
    </nav>
  )
}
