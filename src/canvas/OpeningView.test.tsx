import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { Opening, Wall } from "@/model/types"
import { OpeningShape, OpeningView } from "./OpeningView"
import { WallView, wallMaskId } from "./WallView"

const wall = (id: string, a: [number, number], b: [number, number]): Wall => ({
  id,
  a: { x: a[0], y: a[1] },
  b: { x: b[0], y: b[1] },
  thickness: 20,
  color: "",
})
const door: Opening = { id: "o", wallId: "w1", offset: 50, width: 90, kind: "door", color: "#a0724a" }

describe("OpeningView", () => {
  it("places the shape with a wall-local transform and draws the swing arc", () => {
    const w = wall("w1", [0, 0], [0, 400])
    const { container } = render(
      <svg>
        <OpeningShape opening={door} wall={w} />
      </svg>,
    )
    const g = container.querySelector('[data-testid="opening-door"]')!
    expect(g.getAttribute("transform")).toBe("translate(0 50) rotate(90)")
    expect(container.querySelector("path")!.getAttribute("d")).toBe("M 90 0 A 90 90 0 0 0 0 -90")
    expect(container.querySelector("rect")).toBeNull()
  })

  it("renders nothing for a zero-length wall", () => {
    const { container } = render(
      <svg>
        <OpeningShape opening={door} wall={wall("w1", [5, 5], [5, 5])} />
      </svg>,
    )
    expect(container.querySelector("g")).toBeNull()
  })

  it("renders no labels or shapes for openings without a wall", () => {
    const { container } = render(
      <svg>
        <OpeningView openings={[door]} walls={[]} unit="cm" zoom={1} showDims />
      </svg>,
    )
    expect(container.querySelector("text")).toBeNull()
  })
})

describe("WallView masking", () => {
  const w1 = wall("w1", [0, 0], [400, 0])
  const w2 = wall("w2", [0, 0], [0, 300])

  it("cuts the host wall with a mask and leaves the perpendicular neighbour alone", () => {
    const { container } = render(
      <svg>
        <WallView walls={[w1, w2]} openings={[door]} />
      </svg>,
    )
    const mask = container.querySelector(`mask#${wallMaskId("w1")}`)!
    const cut = mask.querySelector('[data-testid="wall-cut"]')!
    expect(cut.getAttribute("x")).toBe("50")
    expect(cut.getAttribute("width")).toBe("90")
    expect(container.querySelectorAll("mask")).toHaveLength(1)
    const walls = container.querySelectorAll('[data-testid="wall"]')
    expect(walls[0].parentElement!.getAttribute("mask")).toBe(`url(#${wallMaskId("w1")})`)
    expect(walls[1].parentElement!.getAttribute("mask")).toBeNull()
    expect(container.innerHTML).not.toContain("var(--background)")
  })
})
