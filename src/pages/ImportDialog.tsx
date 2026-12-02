import { useState } from "react"
import { ResponsiveDialog } from "@/components/ResponsiveDialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ImportError, decodeFile, decodeString } from "@/model/codec"
import type { Project } from "@/model/types"
import { navigate } from "@/router"
import { saveProject } from "@/store/library"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const MAX_FILE_BYTES = 30 * 1024 * 1024

export function ImportDialog({ open, onOpenChange }: Props) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Import project"
      description="Paste a project string or choose a .openint.json file."
    >
      <ImportForm onOpenChange={onOpenChange} />
    </ResponsiveDialog>
  )
}

// Rendered inside the dialog so its state resets whenever the dialog closes.
function ImportForm({ onOpenChange }: Pick<Props, "onOpenChange">) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(decode: () => Project | Promise<Project>) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const decoded = await decode()
      const project = { ...decoded, id: crypto.randomUUID() }
      await saveProject(project)
      onOpenChange(false)
      navigate(`/p/${project.id}/edit`)
    } catch (e) {
      setError(e instanceof ImportError ? e.message : "Couldn't import that project.")
    } finally {
      setBusy(false)
    }
  }

  async function readFile(file: File): Promise<string> {
    if (file.size > MAX_FILE_BYTES) throw new ImportError("That file is larger than 30 MB.")
    try {
      return await file.text()
    } catch {
      throw new ImportError("Couldn't read that file.")
    }
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(() => decodeString(text))
        }}
        className="flex flex-col gap-3"
      >
        <Label htmlFor="import-string">Project string</Label>
        <textarea
          id="import-string"
          className="min-h-24 w-full rounded-lg border border-input bg-transparent p-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" className="h-11" disabled={busy || text.trim() === ""}>
          Import string
        </Button>
        <Label htmlFor="import-file">Or choose a file</Label>
        <Input
          id="import-file"
          type="file"
          accept=".json,.openint.json,application/json"
          className="h-11 py-2"
          disabled={busy}
          onChange={(e) => {
            const input = e.target
            const file = input.files?.[0]
            if (file) void run(async () => decodeFile(await readFile(file)))
            input.value = ""
          }}
        />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </>
  )
}
