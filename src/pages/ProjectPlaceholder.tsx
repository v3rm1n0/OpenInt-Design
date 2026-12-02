import { useEffect, useState } from "react"
import { loadProject } from "@/store/library"
import type { Project } from "@/model/types"
import { buttonVariants } from "@/components/ui/button"

type State = { status: "loading" } | { status: "missing" } | { status: "ready"; project: Project }

export function ProjectPlaceholder({ id, label }: { id: string; label: string }) {
  const [state, setState] = useState<State>({ status: "loading" })

  useEffect(() => {
    let cancelled = false
    loadProject(id)
      .then((project) => !cancelled && setState(project ? { status: "ready", project } : { status: "missing" }))
      .catch(() => !cancelled && setState({ status: "missing" }))
    return () => {
      cancelled = true
    }
  }, [id])

  if (state.status === "loading") return <main className="p-4">Loading…</main>
  if (state.status === "missing") return <NotFound />
  return (
    <main className="p-4">
      {label} placeholder: {state.project.name}
    </main>
  )
}

export function NotFound() {
  return (
    <main className="p-4">
      <p>Project not found.</p>
      <a href="#/" className={buttonVariants({ variant: "link", size: "touch", className: "px-0" })}>
        Back to projects
      </a>
    </main>
  )
}
