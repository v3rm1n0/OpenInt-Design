import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { createProject } from "@/pages/createProject"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { useProject } from "@/store/projectStore"
import { Editor } from "./Editor"

beforeEach(async () => {
  await (await getDb()).clear("projects")
})

const planProject = () => {
  const p = createProject("Plan", "plan", "data:image/png;base64,AAAA")
  p.unit = "cm"
  return p
}

describe("plan editor", () => {
  it("starts in calibration with a dismissible banner for an uncalibrated plan", async () => {
    const p = planProject()
    await saveProject(p)
    render(<Editor id={p.id} />)
    expect(await screen.findByText("Set the scale: tap two points with a known distance")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Skip scale setup" }))
    expect(screen.queryByText(/Set the scale: tap/)).toBeNull()
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "true")
  })

  it("does not auto-calibrate a calibrated plan", async () => {
    const p = planProject()
    p.background!.pxPerCm = 2
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    expect(screen.queryByText(/Set the scale: tap/)).toBeNull()
  })

  it("calibrates through two taps and the length prompt in one undo step", async () => {
    const p = planProject()
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByText(/Set the scale: tap/)
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    tap(100, 100)
    tap(300, 100)
    expect(await screen.findByText("What is the real distance between these points?")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Real distance/), "100")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    const bg = useProject.getState().project!.background!
    expect(bg.pxPerCm).toBeGreaterThan(0)
    expect(bg.pxPerCm).not.toBe(1)
    expect(useProject.getState().past).toHaveLength(1)
    expect(screen.queryByText(/Set the scale: tap/)).toBeNull()
  })

  it("rejects an invalid length and cancel leaves the plan untouched", async () => {
    const p = planProject()
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByText(/Set the scale: tap/)
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    tap(100, 100)
    tap(300, 100)
    await userEvent.type(await screen.findByLabelText(/Real distance/), "0")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(useProject.getState().past).toHaveLength(0)
    expect(useProject.getState().project!.background!.pxPerCm).toBe(1)
  })

  it("shows the plan panel with lock, remove and move controls when nothing is selected", async () => {
    const p = planProject()
    p.background!.pxPerCm = 2
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    const lock = screen.getByRole("button", { name: /Lock plan/ })
    await userEvent.click(lock)
    expect(useProject.getState().project!.background!.locked).toBe(true)
    expect(screen.getByRole("button", { name: /Move plan/ })).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: /Plan locked/ }))
    await userEvent.click(screen.getByRole("button", { name: /Move plan/ }))
    expect(screen.getByRole("button", { name: /Move plan/ })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(screen.getByRole("button", { name: /Remove image/ }))
    expect(useProject.getState().project!.background).toBeUndefined()
    expect(screen.queryByRole("region", { name: "Floor plan" })).toBeNull()
  })
})
