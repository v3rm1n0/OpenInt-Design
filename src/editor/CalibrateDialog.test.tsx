import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { CalibrateDialog } from "./CalibrateDialog"

describe("CalibrateDialog", () => {
  it("hides the scale-drawing option when nothing is drawn", async () => {
    const onConfirm = vi.fn()
    render(<CalibrateDialog open unit="cm" onConfirm={onConfirm} onCancel={() => {}} />)
    expect(screen.queryByRole("checkbox")).toBeNull()
    await userEvent.type(screen.getByLabelText(/Real distance/), "250")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    expect(onConfirm).toHaveBeenCalledWith(250, false)
  })

  it("defaults the option on when there is a drawing and reports the choice", async () => {
    const onConfirm = vi.fn()
    render(<CalibrateDialog open unit="cm" hasDrawing onConfirm={onConfirm} onCancel={() => {}} />)
    expect(screen.getByRole("checkbox", { name: "Also scale the drawing" })).toBeChecked()
    await userEvent.type(screen.getByLabelText(/Real distance/), "100")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    expect(onConfirm).toHaveBeenCalledWith(100, true)
  })

  it("starts unticked when a plan was just added or replaced under an existing drawing", async () => {
    const onConfirm = vi.fn()
    render(<CalibrateDialog open unit="cm" hasDrawing scaleDrawingDefault={false} onConfirm={onConfirm} onCancel={() => {}} />)
    expect(screen.getByRole("checkbox", { name: "Also scale the drawing" })).not.toBeChecked()
    await userEvent.type(screen.getByLabelText(/Real distance/), "100")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    expect(onConfirm).toHaveBeenCalledWith(100, false)
  })
})
