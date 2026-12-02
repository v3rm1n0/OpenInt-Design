import { useState } from "react"
import { ResponsiveDialog } from "@/components/ResponsiveDialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { navigate } from "@/router"
import { saveProject } from "@/store/library"
import { createProject, readAsDataUrl } from "./createProject"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NewProjectDialog({ open, onOpenChange }: Props) {
  const [name, setName] = useState("")
  const [mode, setMode] = useState<"scratch" | "plan">("scratch")
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const canSubmit = name.trim() !== "" && (mode === "scratch" || file !== null) && !busy

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    try {
      const image = mode === "plan" && file ? await readAsDataUrl(file) : undefined
      const project = createProject(name.trim(), mode, image)
      try {
        await saveProject(project)
      } catch {
        // Still open the editor; the persistence banner explains the project may not be kept.
      }
      onOpenChange(false)
      navigate(`/p/${project.id}/edit`)
    } catch {
      setError("Couldn't read that image. Try another file.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="New project">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Label htmlFor="project-name">Name</Label>
        <Input
          id="project-name"
          className="h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <div role="radiogroup" aria-label="Start from" className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            role="radio"
            aria-checked={mode === "scratch"}
            variant={mode === "scratch" ? "default" : "outline"}
            className="h-11"
            onClick={() => setMode("scratch")}
          >
            From scratch
          </Button>
          <Button
            type="button"
            role="radio"
            aria-checked={mode === "plan"}
            variant={mode === "plan" ? "default" : "outline"}
            className="h-11"
            onClick={() => setMode("plan")}
          >
            From floor plan
          </Button>
        </div>
        {mode === "plan" && (
          <>
            <Label htmlFor="plan-image">Floor plan image</Label>
            <Input
              id="plan-image"
              type="file"
              accept="image/*"
              className="h-11 py-2"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-11" disabled={!canSubmit}>
          Create
        </Button>
      </form>
    </ResponsiveDialog>
  )
}
