import { lazy, Suspense } from "react"
import type { Project } from "@/model/types"

const Scene3D = lazy(() => import("./Scene3D"))

export function LazyScene3D({ project }: { project: Project }) {
  return (
    <Suspense fallback={<p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Loading 3D…</p>}>
      <Scene3D project={project} />
    </Suspense>
  )
}

export default LazyScene3D
