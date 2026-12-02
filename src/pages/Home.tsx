import { CopyIcon, DownloadIcon, PencilIcon, PlusIcon, Trash2Icon, UploadIcon } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Hint } from "@/components/Hint"
import { StorageWarning } from "@/components/StorageWarning"
import { ThemeToggle } from "@/theme/ThemeToggle"
import {
  listProjects,
  loadProject,
  persistenceAvailable,
  saveProject,
  type ProjectSummary,
} from "@/store/library"
import { useProject } from "@/store/projectStore"
import { ImportDialog } from "./ImportDialog"
import { NewProjectDialog } from "./NewProjectDialog"
import { DeleteDialog, ExportDialog, RenameDialog } from "./ProjectDialogs"

type Dialog =
  | { kind: "new" }
  | { kind: "import" }
  | { kind: "rename" | "delete" | "export"; project: ProjectSummary }
  | null

export function Home() {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [storageProblem, setStorageProblem] = useState(!persistenceAvailable())
  const [dialog, setDialog] = useState<Dialog>(null)

  const refreshSeq = useRef(0)
  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current
    try {
      const list = await listProjects()
      if (seq !== refreshSeq.current) return
      setProjects(list)
      setStorageProblem(!persistenceAvailable())
    } catch {
      if (seq === refreshSeq.current) setStorageProblem(true)
    }
  }, [])

  useEffect(() => {
    // Rename/delete/duplicate work on stored copies, so a project still held by the editor must not outlive this page.
    useProject.getState().unload()
    void refresh()
  }, [refresh])

  async function duplicate(p: ProjectSummary) {
    try {
      const full = await loadProject(p.id)
      if (full) await saveProject({ ...full, id: crypto.randomUUID(), name: `${full.name} copy`.slice(0, 200) })
      await refresh()
    } catch {
      setStorageProblem(true)
    }
  }

  const close = () => setDialog(null)

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <header className="flex min-h-11 items-center justify-between gap-2">
        <h1 className="text-lg font-semibold tracking-tight">OpenInt Design</h1>
        <ThemeToggle />
      </header>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Projects</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="touch" onClick={() => setDialog({ kind: "import" })}>
            <UploadIcon /> Import
          </Button>
          <Button size="touch" onClick={() => setDialog({ kind: "new" })}>
            <PlusIcon /> New project
          </Button>
        </div>
      </div>

      {storageProblem && <StorageWarning />}

      {projects.length === 0 ? (
        <p className="text-muted-foreground">No projects yet. Create one or import a file.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {projects.map((p) => (
            <li key={p.id} className="flex items-center gap-1 rounded-xl border bg-card p-1 pl-2">
              <a
                href={`#/p/${p.id}/edit`}
                className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-2 py-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate font-medium">{p.name}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(p.updatedAt).toLocaleString()}
                </span>
              </a>
              <Hint label="Rename">
                <Button variant="ghost" size="icon-touch" aria-label={`Rename ${p.name}`} onClick={() => setDialog({ kind: "rename", project: p })}>
                  <PencilIcon />
                </Button>
              </Hint>
              <Hint label="Duplicate">
                <Button variant="ghost" size="icon-touch" aria-label={`Duplicate ${p.name}`} onClick={() => void duplicate(p)}>
                  <CopyIcon />
                </Button>
              </Hint>
              <Hint label="Export">
                <Button variant="ghost" size="icon-touch" aria-label={`Export ${p.name}`} onClick={() => setDialog({ kind: "export", project: p })}>
                  <DownloadIcon />
                </Button>
              </Hint>
              <Hint label="Delete">
                <Button variant="ghost" size="icon-touch" aria-label={`Delete ${p.name}`} onClick={() => setDialog({ kind: "delete", project: p })}>
                  <Trash2Icon />
                </Button>
              </Hint>
            </li>
          ))}
        </ul>
      )}

      <NewProjectDialog
        open={dialog?.kind === "new"}
        onOpenChange={(o) => !o && close()}
      />
      <ImportDialog
        open={dialog?.kind === "import"}
        onOpenChange={(o) => !o && close()}
      />
      {dialog?.kind === "rename" && (
        <RenameDialog project={dialog.project} onClose={close} onChanged={refresh} />
      )}
      {dialog?.kind === "delete" && (
        <DeleteDialog project={dialog.project} onClose={close} onChanged={refresh} />
      )}
      {dialog?.kind === "export" && <ExportDialog project={dialog.project} onClose={close} />}
    </main>
  )
}

