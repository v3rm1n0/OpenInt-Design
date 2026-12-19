import * as THREE from "three"
import { safeColor } from "../lib/safeColor"
import { clampOpening } from "../model/geometry"
import { DEFAULTS, openingHeight, openingSill } from "../model/defaults"
import type { Obj, Project, Vec2, Wall } from "../model/types"

const M = 0.01

interface Cut {
  from: number
  to: number
  sill: number
  top: number
}

function addBox(parent: THREE.Object3D, mat: THREE.Material, from: number, to: number, y0: number, y1: number, thickness: number) {
  if (to - from <= 1e-6 || y1 - y0 <= 1e-6) return
  const mesh = new THREE.Mesh(new THREE.BoxGeometry((to - from) * M, (y1 - y0) * M, thickness * M), mat)
  mesh.position.set(((from + to) / 2) * M, ((y0 + y1) / 2) * M, 0)
  parent.add(mesh)
}

function buildWall(project: Project, w: Wall): THREE.Group | null {
  const dx = w.b.x - w.a.x
  const dy = w.b.y - w.a.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return null
  const height = w.height ?? DEFAULTS.wall
  const thickness = w.thickness || 15
  const mat = new THREE.MeshStandardMaterial({ color: safeColor(w.color) })

  const cuts: Cut[] = project.openings
    .filter((o) => o.wallId === w.id)
    .map((o) => clampOpening(o, w))
    .sort((p, q) => p.offset - q.offset)
    .map((o) => {
      const sill = Math.min(openingSill(o), height)
      return { from: o.offset, to: o.offset + o.width, sill, top: Math.min(sill + openingHeight(o), height) }
    })

  const g = new THREE.Group()
  g.name = `wall:${w.id}`
  g.position.set(w.a.x * M, 0, w.a.y * M)
  g.rotation.y = -Math.atan2(dy, dx)

  let cursor = 0
  for (const c of cuts) {
    addBox(g, mat, cursor, c.from, 0, height, thickness)
    addBox(g, mat, c.from, c.to, 0, c.sill, thickness)
    addBox(g, mat, c.from, c.to, c.top, height, thickness)
    cursor = Math.max(cursor, c.to)
  }
  addBox(g, mat, cursor, len, 0, height, thickness)
  return g
}

function buildObject(o: Obj): THREE.Mesh {
  const height = (o.height ?? DEFAULTS.object) * M
  const mat = new THREE.MeshStandardMaterial({ color: safeColor(o.color) })
  let mesh: THREE.Mesh
  if (o.kind === "circle") {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, height, 32), mat)
    mesh.scale.set(o.w * M, 1, o.h * M)
  } else {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w * M, height, o.h * M), mat)
  }
  mesh.name = `obj:${o.id}`
  mesh.position.set(o.x * M, height / 2, o.y * M)
  mesh.rotation.y = (-o.rotation * Math.PI) / 180
  return mesh
}

export function buildScene(project: Project): { group: THREE.Group; bounds: { min: Vec2; max: Vec2 } | null } {
  const group = new THREE.Group()
  for (const w of project.walls) {
    const g = buildWall(project, w)
    if (g) group.add(g)
  }
  for (const o of project.objects) group.add(buildObject(o))

  if (group.children.length === 0) return { group, bounds: null }
  const box = new THREE.Box3().setFromObject(group)
  return { group, bounds: { min: { x: box.min.x / M, y: box.min.z / M }, max: { x: box.max.x / M, y: box.max.z / M } } }
}

export function disposeGroup(group: THREE.Group): void {
  group.traverse((c) => {
    const m = c as THREE.Mesh
    if (!m.isMesh) return
    m.geometry.dispose()
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose()
  })
}
