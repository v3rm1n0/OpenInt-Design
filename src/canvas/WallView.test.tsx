import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { Wall } from "@/model/types"
import { WallView } from "./WallView"

const wall = (id: string, a: [number, number], b: [number, number]): Wall => ({
  id,
  a: { x: a[0], y: a[1] },
  b: { x: b[0], y: b[1] },
  thickness: 10,
  color: "#999999",
})

describe("WallView", () => {
  it("uses butt caps so a free end stays at the measured length", () => {
    const { getByTestId, queryAllByTestId } = render(<svg><WallView walls={[wall("a", [0, 0], [300, 0])]} /></svg>)
    expect(getByTestId("wall").getAttribute("stroke-linecap")).toBe("butt")
    expect(queryAllByTestId("wall-join")).toHaveLength(0)
  })

  it("fills the corner only where two walls share an endpoint", () => {
    const walls = [wall("a", [0, 0], [300, 0]), wall("b", [300, 0], [300, 200])]
    const { queryAllByTestId } = render(<svg><WallView walls={walls} /></svg>)
    const joins = queryAllByTestId("wall-join")
    expect(joins).toHaveLength(2)
    expect(joins.every((j) => j.getAttribute("cx") === "300" && j.getAttribute("cy") === "0" && j.getAttribute("r") === "5")).toBe(true)
  })

  it("never writes an unsafe color into the stroke", () => {
    const w = { ...wall("a", [0, 0], [300, 0]), color: "url(#evil)" }
    const { getByTestId } = render(<svg><WallView walls={[w]} /></svg>)
    expect(getByTestId("wall").getAttribute("stroke")).toBe("#9ca3af")
  })
})
