import { useState } from "react"
import { ResponsiveDialog } from "@/components/ResponsiveDialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ImageError, prepareImage } from "@/lib/image"
import { navigate } from "@/router"
import { saveProject } from "@/store/library"
import { checkImageFile, createProject, readAsDataUrl } from "./createProject"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NewProjectDialog({ open, onOpenChange }: Props) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="New project">
      <NewProjectForm onOpenChange={onOpenChange} />
    </ResponsiveDialog>
  )
}

// Rendered inside the dialog so its state resets whenever the dialog closes.
function NewProjectForm({ onOpenChange }: Pick<Props, "onOpenChange">) {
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
      let image: string | undefined
      if (mode === "plan" && file) {
        // Not yet calibrated (pxPerCm 1), so the downscale factor needs no compensation.
        image = (await prepareImage(await readAsDataUrl(file), file.type)).dataUrl
      }
      const project = createProject(name.trim(), mode, image)
      try {
        await saveProject(project)
      } catch {
        // Still open the editor; the persistence banner explains the project may not be kept.
      }
      onOpenChange(false)
      navigate(`/p/${project.id}/edit`)
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't read that image. Try another file.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Label htmlFor="project-name">Name</Label>
        <Input
          id="project-name"
          maxLength={200}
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
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null
                const problem = f ? checkImageFile(f) : null
                setError(problem)
                setFile(problem ? null : f)
              }}
            />
          </>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-11" disabled={!canSubmit}>
          Create
        </Button>
      </form>
    </>
  )
}
