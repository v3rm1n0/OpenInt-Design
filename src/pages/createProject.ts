import type { Project } from "@/model/types"

export function createProject(
  name: string,
  mode: "scratch" | "plan",
  image?: string,
): Project {
  const project: Project = {
    version: 1,
    id: crypto.randomUUID(),
    name,
    unit: "m",
    walls: [],
    openings: [],
    objects: [],
  }
  if (mode === "plan" && image) {
    project.background = { image, pxPerCm: 1, x: 0, y: 0, opacity: 0.5, locked: false }
  }
  return project
}

export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}
