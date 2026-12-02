import { useEffect, useState } from "react"
import { ResponsiveDialog } from "@/components/ResponsiveDialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { encodeFile, encodeString } from "@/model/codec"
import type { Project } from "@/model/types"
import { deleteProject, loadProject, saveProject, type ProjectSummary } from "@/store/library"

interface DialogProps {
  project: ProjectSummary
  onClose: () => void
  onChanged: () => void
}

export function RenameDialog({ project, onClose, onChanged }: DialogProps) {
  const [name, setName] = useState(project.name)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const p = await loadProject(project.id)
      if (p) await saveProject({ ...p, name: name.trim() })
      onChanged()
      onClose()
    } catch {
      setError("Couldn't rename the project.")
    }
  }

  return (
    <ResponsiveDialog open onOpenChange={(o) => !o && onClose()} title="Rename project">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Label htmlFor="rename-input">Name</Label>
        <Input
          id="rename-input"
          maxLength={200}
          className="h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-11" disabled={name.trim() === ""}>
          Save
        </Button>
      </form>
    </ResponsiveDialog>
  )
}

export function DeleteDialog({ project, onClose, onChanged }: DialogProps) {
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    try {
      await deleteProject(project.id)
      onChanged()
      onClose()
    } catch {
      setError("Couldn't delete the project.")
    }
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Delete project"
      description={`"${project.name}" will be permanently deleted.`}
    >
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" className="h-11" onClick={confirm}>
          Delete
        </Button>
      </div>
    </ResponsiveDialog>
  )
}

export function ExportDialog({ project, onClose }: Omit<DialogProps, "onChanged">) {
  const [full, setFull] = useState<Project | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    loadProject(project.id)
      .then((p) => (p ? setFull(p) : setError("Project not found.")))
      .catch(() => setError("Couldn't load the project."))
  }, [project.id])

  async function exportFile() {
    if (!full) return
    const blob = encodeFile(full)
    const filename = `${full.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")}.openint.json`
    // Installed iOS apps ignore download links, so touch devices try the share sheet first.
    if (navigator.maxTouchPoints > 0 && navigator.canShare && navigator.share) {
      const file = new File([blob], filename, { type: blob.type })
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] })
          return
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return
        }
      }
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function copyString() {
    if (!full) return
    try {
      await navigator.clipboard.writeText(encodeString(full))
      setCopied(true)
    } catch {
      setError("Couldn't copy to the clipboard.")
    }
  }

  const hasBackground = !!full?.background

  return (
    <ResponsiveDialog open onOpenChange={(o) => !o && onClose()} title={`Export ${project.name}`}>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="h-11" disabled={!full} onClick={() => void exportFile()}>
        Export file
      </Button>
      <Button variant="outline" className="h-11" disabled={!full} onClick={copyString}>
        {copied ? "Copied" : "Copy string"}
      </Button>
      {hasBackground && (
        <p className="text-sm text-muted-foreground">
          The plan image is not included in the string — use Export file to keep it.
        </p>
      )}
    </ResponsiveDialog>
  )
}
