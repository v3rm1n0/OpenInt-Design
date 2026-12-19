import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { imagePoint, worldPoint } from "@/model/calibration"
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

  it("calibrates to the exact scale, pins the first point and undoes in one step", async () => {
    const p = planProject()
    p.background!.x = 40
    p.background!.y = -25
    await saveProject(p)
    const original = structuredClone(p.background!)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByText(/Set the scale: tap/)
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    // jsdom viewport 800x600 gives zoom 0.6 and the origin at the centre: 120 screen px = 200 cm.
    const zoom = 0.6
    const p1 = { x: (100 - 400) / zoom, y: (100 - 300) / zoom }
    tap(100, 100)
    tap(220, 100)
    expect(await screen.findByText("What is the real distance between these points?")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Real distance/), "100")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    const bg = useProject.getState().project!.background!
    expect(bg.pxPerCm).toBeCloseTo(2, 9)
    const pinned = worldPoint(bg, imagePoint(original, p1))
    expect(pinned.x).toBeCloseTo(p1.x, 6)
    expect(pinned.y).toBeCloseTo(p1.y, 6)
    expect(useProject.getState().past).toHaveLength(1)
    expect(screen.queryByText(/Set the scale: tap/)).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Undo" }))
    expect(useProject.getState().project!.background).toEqual(original)
  })

  it("Escape in the prompt aborts without a history entry", async () => {
    const p = planProject()
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByText(/Set the scale: tap/)
    const svg = container.querySelector("svg.select-none")!
    for (const x of [100, 220]) {
      const o = { pointerId: 1, clientX: x, clientY: 100, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    await screen.findByLabelText(/Real distance/)
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByLabelText(/Real distance/)).toBeNull())
    expect(useProject.getState().past).toHaveLength(0)
  })

  it("remembers Skip for the session", async () => {
    const p = planProject()
    await saveProject(p)
    const first = render(<Editor id={p.id} />)
    await userEvent.click(await screen.findByRole("button", { name: "Skip scale setup" }))
    first.unmount()
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    expect(screen.queryByText(/Set the scale: tap/)).toBeNull()
  })

  it("disables calibration on a locked plan with a hint", async () => {
    const p = planProject()
    p.background!.pxPerCm = 2
    p.background!.locked = true
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    expect(screen.getByRole("button", { name: /Calibrate scale/ })).toBeDisabled()
    expect(screen.getByText("Unlock the plan to calibrate")).toBeInTheDocument()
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

  it("makes the opacity slider inert in 3D", async () => {
    const p = planProject()
    p.background!.pxPerCm = 2
    await saveProject(p)
    render(<Editor id={p.id} />)
    const thumb = await waitFor(() => document.querySelector("[data-slot=slider-thumb] input, input[type=range]") as HTMLInputElement || Promise.reject(new Error("no thumb")))
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    expect(thumb).toBeDisabled()
    expect(document.querySelector("[data-slot=slider]")).toHaveAttribute("data-disabled")
    await userEvent.click(thumb)
    await userEvent.keyboard("{ArrowRight}")
    expect(useProject.getState().project!.background!.opacity).toBe(0.5)
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    expect(thumb).toBeEnabled()
  })
})
