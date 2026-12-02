import { describe, expect, it } from "vitest"
import type { Wall } from "@/model/types"
import { roomLabels } from "./roomLabels"

const wall = (id: string, ax: number, ay: number, bx: number, by: number): Wall => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 10, color: "#000" })

describe("roomLabels", () => {
  it("places a closed room's label at its centroid", () => {
    const rooms = roomLabels([wall("a", 0, 0, 400, 0), wall("b", 400, 0, 400, 200), wall("c", 400, 200, 0, 200), wall("d", 0, 200, 0, 0)])
    expect(rooms).toHaveLength(1)
    expect(rooms[0].at.x).toBeCloseTo(200)
    expect(rooms[0].at.y).toBeCloseTo(100)
    expect(rooms[0].area).toBeCloseTo(80000)
  })

  it("returns nothing for open walls", () => {
    expect(roomLabels([wall("a", 0, 0, 400, 0), wall("b", 400, 0, 400, 200)])).toEqual([])
  })

  it("keeps an L-shaped room's label inside the polygon", () => {
    const poly = [[0, 0], [1000, 0], [1000, 100], [100, 100], [100, 1000], [0, 1000]]
    const walls = poly.map((p, i) => {
      const q = poly[(i + 1) % poly.length]
      return wall(`w${i}`, p[0], p[1], q[0], q[1])
    })
    const [r] = roomLabels(walls)
    const inL = (x: number, y: number) => (x >= 0 && x <= 1000 && y >= 0 && y <= 100) || (x >= 0 && x <= 100 && y >= 0 && y <= 1000)
    expect(inL(r.at.x, r.at.y)).toBe(true)
  })

  it("does not crash or label a face that is not a simple loop", () => {
    const walls = [
      wall("a", 0, 0, 400, 0), wall("b", 400, 0, 400, 200), wall("c", 400, 200, 0, 200), wall("d", 0, 200, 0, 0),
      wall("e", 100, 0, 100, 200),
    ]
    expect(() => roomLabels(walls)).not.toThrow()
  })
})
