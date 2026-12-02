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

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024

export function verifyImage(dataUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => reject(new Error("undecodable"))
    img.src = dataUrl
  })
}

export function checkImageFile(file: File): string | null {
  if (!file.type.startsWith("image/")) return "That file isn't an image. Choose a PNG, JPG or similar."
  if (file.size > MAX_IMAGE_BYTES) return "That image is larger than 25 MB. Choose a smaller one."
  return null
}
