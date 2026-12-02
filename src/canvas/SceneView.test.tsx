import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { Project } from "@/model/types"
import { SceneView } from "./SceneView"

vi.mock("./BackgroundView", async (orig) => {
  const m = await orig<typeof import("./BackgroundView")>()
  return { ...m, BackgroundView: () => <image data-testid="background" /> }
})

const project = (): Project => ({
  version: 1,
  id: "p",
  name: "P",
  unit: "cm",
  background: { image: "x", pxPerCm: 1, x: 0, y: 0, opacity: 1, locked: false },
  walls: [{ id: "w", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" }],
  openings: [{ id: "d", wallId: "w", offset: 100, width: 90, kind: "door", color: "#444" }],
  objects: [{ id: "o", kind: "block", x: 50, y: 50, w: 40, h: 40, rotation: 0, color: "#c80" }],
})

const camera = { x: 0, y: 0, zoom: 1 }

describe("SceneView", () => {
  it("draws background, then walls, openings and objects", () => {
    const { container, getByTestId } = render(<SceneView project={project()} camera={camera} onCamera={() => {}} />)
    const all = [...container.querySelectorAll("*")]
    const idx = (el: Element) => all.indexOf(el)
    const bg = idx(getByTestId("background"))
    const wall = idx(getByTestId("wall"))
    const door = idx(container.querySelector("[data-testid^='opening']") ?? getByTestId("wall-cut"))
    const obj = idx(getByTestId("object-block"))
    expect(bg).toBeLessThan(wall)
    expect(wall).toBeLessThan(obj)
    expect(door).toBeGreaterThan(wall)
    expect(door).toBeLessThan(obj)
  })

  it("omits the background when showBackground is false", () => {
    const { queryByTestId } = render(<SceneView project={project()} camera={camera} onCamera={() => {}} showBackground={false} />)
    expect(queryByTestId("background")).toBeNull()
  })

  it("applies object overrides", () => {
    const { getByTestId } = render(<SceneView project={project()} camera={camera} onCamera={() => {}} overrides={{ o: { x: 500, y: 600 } }} />)
    expect(getByTestId("object-block").querySelector("g")!.getAttribute("transform")).toContain("translate(500 600)")
  })

  it("draws wall labels opposite the length label, only when labels are shown", () => {
    const p = project()
    p.walls[0].label = "North wall"
    const { getByTestId, getByText, queryByTestId, rerender } = render(<SceneView project={p} camera={camera} onCamera={() => {}} />)
    const label = getByTestId("wall-label")
    expect(label.textContent).toBe("North wall")
    expect(Number(label.getAttribute("y"))).toBeGreaterThan(0)
    expect(Number(getByText("300 cm").getAttribute("y"))).toBeLessThan(0)
    rerender(<SceneView project={p} camera={camera} onCamera={() => {}} showLabels={false} />)
    expect(queryByTestId("wall-label")).toBeNull()
  })

  it("draws object labels in white on a dark fill", () => {
    const p = project()
    p.objects[0] = { ...p.objects[0], color: "#1e3a8a", label: "Sofa" }
    const { getByText } = render(<SceneView project={p} camera={camera} onCamera={() => {}} />)
    expect(getByText("Sofa").getAttribute("fill")).toBe("#fff")
  })
})
