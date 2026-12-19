import { Component, lazy, Suspense, type ReactNode } from "react"
import type { Project } from "@/model/types"

const Scene3D = lazy(() => import("./Scene3D"))

// A failed chunk load (offline, stale deploy) must not take the whole editor down with it.
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
        3D view unavailable
      </p>
    )
  }
}

export function LazyScene3D({ project }: { project: Project }) {
  return (
    <SceneBoundary>
      <Suspense fallback={<p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Loading 3D…</p>}>
        <Scene3D project={project} />
      </Suspense>
    </SceneBoundary>
  )
}

export default LazyScene3D
