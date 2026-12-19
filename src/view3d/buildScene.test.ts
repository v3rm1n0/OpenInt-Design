import { describe, expect, it } from "vitest"
import * as THREE from "three"
import { buildScene } from "./buildScene"
import type { Obj, Opening, Project, Wall } from "../model/types"

const wall = (p: Partial<Wall> = {}): Wall => ({ id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 20, color: "#cccccc", ...p })
const opening = (p: Partial<Opening> = {}): Opening => ({ id: "o1", wallId: "w1", offset: 100, width: 90, kind: "door", color: "#8b5a2b", ...p })
const obj = (p: Partial<Obj> = {}): Obj => ({ id: "b1", kind: "block", x: 500, y: 500, w: 100, h: 50, rotation: 0, color: "#3366ff", ...p })
const project = (p: Partial<Project> = {}): Project => ({ version: 1, id: "p", name: "p", unit: "cm", walls: [], openings: [], objects: [], ...p })

const boxes = (g: THREE.Object3D) => {
  g.updateMatrixWorld(true)
  const out: THREE.Box3[] = []
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) out.push(new THREE.Box3().setFromObject(c))
  })
  return out
}
const wallBoxes = (p: Project) => boxes(buildScene(p).group.getObjectByName("wall:w1")!)
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 5)

describe("buildScene", () => {
  it("returns empty group and null bounds for empty project", () => {
    const { group, bounds } = buildScene(project())
    expect(group.children).toHaveLength(0)
    expect(bounds).toBeNull()
  })

  it("uses default wall height 2.5 and explicit height 3.0", () => {
    const [b] = wallBoxes(project({ walls: [wall()] }))
    near(b.min.y, 0)
    near(b.max.y, 2.5)
    near(b.max.x - b.min.x, 4)
    const [c] = wallBoxes(project({ walls: [wall({ height: 300 })] }))
    near(c.max.y, 3)
  })

  it("cuts a door into side segments and a lintel", () => {
    const bs = wallBoxes(project({ walls: [wall()], openings: [opening()] }))
    expect(bs).toHaveLength(3)
    const lintel = bs.find((b) => b.min.y > 0)!
    near(lintel.min.y, 2.01)
    near(lintel.max.y, 2.5)
    near(lintel.min.x, 1)
    near(lintel.max.x, 1.9)
    const sides = bs.filter((b) => Math.abs(b.min.y) < 1e-6)
    expect(sides).toHaveLength(2)
    for (const s of sides) {
      near(s.max.y, 2.5)
      expect(s.max.x - s.min.x).toBeGreaterThan(0)
    }
  })

  it("cuts a window into below-sill and above segments", () => {
    const bs = wallBoxes(project({ walls: [wall()], openings: [opening({ kind: "window" })] }))
    const below = bs.find((b) => Math.abs(b.min.y) < 1e-6 && b.max.y < 1)!
    near(below.max.y, 0.9)
    const above = bs.find((b) => b.min.y > 1)!
    near(above.min.y, 2.25)
    near(above.max.y, 2.5)
  })

  it("clamps an opening wider than the wall", () => {
    const bs = wallBoxes(project({ walls: [wall()], openings: [opening({ offset: 50, width: 900, kind: "window" })] }))
    for (const b of bs) {
      expect(b.min.x).toBeGreaterThanOrEqual(-0.1 - 1e-9)
      expect(b.max.x).toBeLessThanOrEqual(4.1 + 1e-9)
    }
  })

  it("honours an explicit sill height on a door", () => {
    const bs = wallBoxes(project({ walls: [wall()], openings: [opening({ sillHeight: 30 })] }))
    const below = bs.find((b) => b.max.y < 1)!
    near(below.max.y, 0.3)
    const lintel = bs.find((b) => b.min.y > 1)!
    near(lintel.min.y, 2.31)
  })

  it("drops the lintel when sill + height exceeds wall height", () => {
    const bs = wallBoxes(project({ walls: [wall()], openings: [opening({ kind: "window", sillHeight: 120, height: 200 })] }))
    expect(bs.some((b) => b.min.y > 1.2)).toBe(false)
  })

  it("builds blocks with default height and rotation", () => {
    const g = buildScene(project({ objects: [obj({ rotation: 90 })] })).group
    const [b] = boxes(g.getObjectByName("obj:b1")!)
    near(b.max.y - b.min.y, 0.75)
    near(b.max.x - b.min.x, 0.5)
    near(b.max.z - b.min.z, 1)
    near((b.max.x + b.min.x) / 2, 5)
    near((b.max.z + b.min.z) / 2, 5)
  })

  it("builds circles as cylinders", () => {
    const g = buildScene(project({ objects: [obj({ kind: "circle", w: 100, h: 100, height: 50 })] })).group
    const mesh = g.getObjectByName("obj:b1") as THREE.Mesh
    expect(mesh.geometry).toBeInstanceOf(THREE.CylinderGeometry)
    const [b] = boxes(mesh)
    near(b.max.y - b.min.y, 0.5)
  })

  it("computes bounds in plan cm", () => {
    const { bounds } = buildScene(project({ walls: [wall()] }))
    near(bounds!.min.x, 0)
    near(bounds!.max.x, 400)
  })

  describe("corners", () => {
    const w2 = (p: Partial<Wall> = {}) => wall({ id: "w2", a: { x: 0, y: 0 }, b: { x: 0, y: 300 }, ...p })
    const group = (p: Project, id: string) => boxes(buildScene(p).group.getObjectByName(`wall:${id}`)!)
    const minX = (bs: THREE.Box3[]) => Math.min(...bs.map((b) => b.min.x))
    const maxX = (bs: THREE.Box3[]) => Math.max(...bs.map((b) => b.max.x))

    it("extends one wall by half its thickness at an L joint to fill the outer corner", () => {
      const p = project({ walls: [wall(), w2()] })
      near(minX(group(p, "w1")), -0.1)
      near(Math.min(...group(p, "w2").map((b) => b.min.z)), 0)
      near(maxX(group(p, "w1")), 4)
    })

    it("leaves free endpoints and collinear joins unchanged", () => {
      near(minX(wallBoxes(project({ walls: [wall()] }))), 0)
      const p = project({ walls: [wall(), wall({ id: "w2", a: { x: 400, y: 0 }, b: { x: 800, y: 0 } })] })
      near(maxX(group(p, "w1")), 4)
      near(minX(group(p, "w2")), 4)
    })

    it("keeps opening cuts measured from endpoint a on an extended wall", () => {
      const p = project({ walls: [wall(), w2()], openings: [opening()] })
      const lintel = group(p, "w1").find((b) => b.min.y > 0)!
      near(lintel.min.x, 1)
      near(lintel.max.x, 1.9)
    })
  })
})
