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

export function ImportDialog({ open, onOpenChange }: Props) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)

  async function run(decode: () => Project | Promise<Project>) {
    setError(null)
    try {
      const decoded = await decode()
      const project = { ...decoded, id: crypto.randomUUID() }
      await saveProject(project)
      onOpenChange(false)
      navigate(`/p/${project.id}/edit`)
    } catch (e) {
      setError(
        e instanceof ImportError
          ? e.message
          : "Couldn't save the imported project in this browser.",
      )
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Import project"
      description="Paste a project string or choose a .openint.json file."
    >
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
        <Button type="submit" className="h-11" disabled={text.trim() === ""}>
          Import string
        </Button>
        <Label htmlFor="import-file">Or choose a file</Label>
        <Input
          id="import-file"
          type="file"
          accept=".json,.openint.json,application/json"
          className="h-11 py-2"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void run(async () => decodeFile(await file.text()))
          }}
        />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </ResponsiveDialog>
  )
}
