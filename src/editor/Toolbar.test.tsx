import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Toolbar } from "./Toolbar"

const noop = () => {}

describe("Toolbar", () => {
  it("keeps Undo, Redo and Delete outside the scrolling tools row", () => {
    render(<Toolbar tool="select" onTool={noop} canUndo canRedo onUndo={noop} onRedo={noop} canDelete onDelete={noop} planOpen={false} onPlan={noop} />)
    const scroller = screen.getByTestId("tool-scroll")
    expect(scroller.className).toContain("overflow-x-auto")
    for (const name of ["Undo", "Redo", "Delete"]) expect(scroller.contains(screen.getByRole("button", { name }))).toBe(false)
    for (const name of ["Select", "Wall", "Label", "Plan"]) expect(scroller.contains(screen.getByRole("button", { name }))).toBe(true)
    const actions = screen.getByRole("group", { name: "Actions" })
    expect(actions.className).toContain("shrink-0")
    expect(actions.contains(screen.getByRole("button", { name: "Undo" }))).toBe(true)
    expect(actions.contains(scroller)).toBe(false)
  })

  it("keeps every button at least 44px", () => {
    render(<Toolbar tool="select" onTool={noop} canUndo canRedo onUndo={noop} onRedo={noop} canDelete onDelete={noop} planOpen={false} onPlan={noop} />)
    for (const b of screen.getAllByRole("button")) expect(b.className).toMatch(/min-h-11/)
  })
})
