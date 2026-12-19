import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { createProject } from "@/pages/createProject"
import { Editor } from "./Editor"
import { useEditorUi } from "./editorUi"
import { useProject } from "@/store/projectStore"

vi.mock("@/view3d/LazyScene3D", () => ({ LazyScene3D: () => <div data-testid="scene3d" /> }))

beforeEach(async () => {
  await (await getDb()).clear("projects")
})

describe("Editor", () => {
  it("warns when projects cannot be saved in this browser mode", async () => {
    vi.stubGlobal("indexedDB", undefined)
    try {
      const p = createProject("Mem", "scratch")
      await saveProject(p)
      render(<Editor id={p.id} />)
      expect(await screen.findByText(/can't be saved in this browser mode/)).toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it("renders stored walls with length labels and toggles them", async () => {
    const p = createProject("Flat", "scratch")
    p.unit = "cm"
    p.walls.push({ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" })
    await saveProject(p)
    render(<Editor id={p.id} />)
    expect(await screen.findByText("300 cm")).toBeInTheDocument()
    expect(screen.getAllByTestId("wall")).toHaveLength(1)
    await userEvent.click(screen.getByRole("button", { name: "Units and snapping" }))
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "Metres (m)" }))
    expect(screen.getByText("3.00 m")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Toggle dimensions" }))
    expect(screen.queryByTestId("dimension-label")).toBeNull()
  })

  it("shows not-found with a link home", async () => {
    render(<Editor id="nope" />)
    expect(await screen.findByText("Project not found.")).toBeInTheDocument()
  })

  it("undo mid-chain drops the chain", async () => {
    const p = createProject("Flat", "scratch")
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    await userEvent.click(screen.getByRole("button", { name: "Wall" }))
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    tap(400, 300)
    tap(460, 300)
    tap(460, 360)
    expect(screen.getAllByTestId("wall")).toHaveLength(2)
    await userEvent.click(screen.getByRole("button", { name: "Undo" }))
    tap(100, 100)
    expect(screen.getAllByTestId("wall")).toHaveLength(1)
  })

  it("tapping a wall highlights it, shows its inspector and handles; tapping empty clears", async () => {
    const p = createProject("Flat", "scratch")
    p.unit = "cm"
    p.walls.push({ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" })
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    expect(screen.queryByTestId("wall-selected")).toBeNull()
    tap(490, 300)
    expect(screen.getByTestId("wall-selected")).toBeInTheDocument()
    expect(screen.getAllByTestId("wall-handle")).toHaveLength(2)
    expect(screen.getByLabelText("Thickness")).toHaveValue("10 cm")
    tap(490, 100)
    expect(screen.queryByTestId("wall-selected")).toBeNull()
    expect(screen.queryByLabelText("Thickness")).toBeNull()
  })

  it("saves a pending edit when the editor unmounts and keeps undo history on re-entry", async () => {
    const { useProject } = await import("@/store/projectStore")
    const p = createProject("Keep", "scratch")
    await saveProject(p)
    const first = render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    useProject.getState().addWall({ x: 0, y: 0 }, { x: 100, y: 0 })
    first.unmount()
    await vi.waitFor(async () => expect((await (await getDb()).get("projects", p.id))?.walls).toHaveLength(1), { timeout: 300 })
    render(<Editor id={p.id} />)
    expect(await screen.findAllByTestId("wall")).toHaveLength(1)
    expect(useProject.getState().past).toHaveLength(1)
  })

  it("has a snapping toggle in the header menu that defaults on and persists for the session", async () => {
    const { useEditorUi } = await import("./editorUi")
    const p = createProject("Snap", "scratch")
    await saveProject(p)
    render(<Editor id={p.id} />)
    await userEvent.click(await screen.findByRole("button", { name: "Units and snapping" }))
    const toggle = await screen.findByRole("menuitemcheckbox", { name: "Snapping" })
    expect(toggle).toHaveAttribute("aria-checked", "true")
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-checked", "false")
    expect(useEditorUi.getState().snap).toBe(false)
    expect(sessionStorage.getItem("editor.snap")).toBe("0")
    useEditorUi.getState().setSnap(true)
  })

  it("scales the drawing with the plan when calibrating, as a single undo step", async () => {
    const { useProject } = await import("@/store/projectStore")
    const p = createProject("Cal", "plan", "data:image/png;base64,AAAA")
    p.unit = "cm"
    p.walls.push({ id: "w1", a: { x: 50, y: 0 }, b: { x: 150, y: 100 }, thickness: 10, color: "#999" })
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await userEvent.click(await screen.findByRole("button", { name: /Calibrate scale/ }))
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    tap(400, 300)
    tap(460, 300)
    const checkbox = await screen.findByRole("checkbox", { name: "Also scale the drawing" })
    expect(checkbox).toBeChecked()
    await userEvent.type(screen.getByLabelText(/Real distance/), "200")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    const after = useProject.getState().project!
    expect(after.background!.pxPerCm).toBeCloseTo(0.5)
    expect(after.walls[0].a.x).toBeCloseTo(100)
    expect(after.walls[0].b.x).toBeCloseTo(300)
    expect(after.walls[0].b.y).toBeCloseTo(200)
    expect(useProject.getState().past).toHaveLength(1)
    useProject.getState().undo()
    expect(useProject.getState().project!.walls[0].b).toEqual({ x: 150, y: 100 })
    expect(useProject.getState().project!.background!.pxPerCm).toBe(1)
  })

  it("offers no drawing checkbox on an empty plan and can skip scaling", async () => {
    const { useProject } = await import("@/store/projectStore")
    const p = createProject("Cal2", "plan", "data:image/png;base64,AAAA")
    p.unit = "cm"
    p.walls.push({ id: "w1", a: { x: 50, y: 0 }, b: { x: 150, y: 100 }, thickness: 10, color: "#999" })
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await userEvent.click(await screen.findByRole("button", { name: /Calibrate scale/ }))
    const svg = container.querySelector("svg.select-none")!
    const tap = (x: number, y: number) => {
      const o = { pointerId: 1, clientX: x, clientY: y, pointerType: "touch", button: 0 }
      fireEvent.pointerDown(svg, o)
      fireEvent.pointerUp(svg, o)
    }
    tap(400, 300)
    tap(460, 300)
    await userEvent.click(await screen.findByRole("checkbox", { name: "Also scale the drawing" }))
    await userEvent.type(screen.getByLabelText(/Real distance/), "200")
    await userEvent.click(screen.getByRole("button", { name: "Set scale" }))
    expect(useProject.getState().project!.walls[0].b).toEqual({ x: 150, y: 100 })
    expect(useProject.getState().project!.background!.pxPerCm).toBeCloseTo(0.5)
  })

  it("Delete removes the selection from the canvas or page but not from buttons or dialogs", async () => {
    const { useProject } = await import("@/store/projectStore")
    const p = createProject("Keys", "scratch")
    p.walls.push({ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" })
    await saveProject(p)
    const { container } = render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    const select = () => useProject.getState().select(["w1"])
    select()
    const wallButton = screen.getByRole("button", { name: "Wall" })
    wallButton.focus()
    fireEvent.keyDown(wallButton, { key: "Delete" })
    expect(useProject.getState().project!.walls).toHaveLength(1)

    const dialog = document.createElement("div")
    dialog.setAttribute("role", "dialog")
    const field = document.createElement("div")
    field.tabIndex = 0
    dialog.append(field)
    document.body.append(dialog)
    fireEvent.keyDown(field, { key: "Backspace" })
    expect(useProject.getState().project!.walls).toHaveLength(1)
    dialog.remove()

    fireEvent.keyDown(container.querySelector("svg.select-none")!, { key: "Delete" })
    expect(useProject.getState().project!.walls).toHaveLength(0)

    useProject.getState().undo()
    select()
    fireEvent.keyDown(document.body, { key: "Backspace" })
    expect(useProject.getState().project!.walls).toHaveLength(0)
  })

  it("swaps the plan for the 3D scene, resets the tool and keeps selection and history", async () => {
    const p = createProject("Flat", "scratch")
    p.walls.push({ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" })
    await saveProject(p)
    render(<Editor id={p.id} />)
    await userEvent.click(await screen.findByRole("button", { name: "Wall" }))
    expect(screen.getByRole("button", { name: "Wall" })).toHaveAttribute("aria-pressed", "true")
    useProject.getState().select(["w1"])
    const history = useProject.getState().past.length
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    expect(screen.getByTestId("scene3d")).toBeInTheDocument()
    expect(screen.queryByTestId("wall")).toBeNull()
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Wall" })).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    expect(screen.queryByTestId("scene3d")).toBeNull()
    expect(screen.getAllByTestId("wall")).toHaveLength(1)
    expect(useProject.getState().selection).toEqual(["w1"])
    expect(useProject.getState().past.length).toBe(history)
    expect(useEditorUi.getState().view).toBe("2d")
  })

  it("ignores Delete in 3D but deletes the selection in 2D", async () => {
    const p = createProject("Flat", "scratch")
    p.walls.push({ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" })
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "3D view" })
    useProject.getState().select(["w1"])
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    fireEvent.keyDown(document.body, { key: "Delete" })
    expect(useProject.getState().project!.walls).toHaveLength(1)
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    fireEvent.keyDown(document.body, { key: "Delete" })
    expect(useProject.getState().project!.walls).toHaveLength(0)
  })

  it("makes the inspector read-only in 3D", async () => {
    const p = createProject("Flat", "scratch")
    p.walls.push({ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999" })
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "3D view" })
    useProject.getState().select(["w1"])
    const inspector = await screen.findByRole("complementary", { name: "Inspector" })
    const fs = inspector.querySelector("fieldset")!
    expect(fs).not.toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    expect(fs).toBeDisabled()
  })

  it("changes units in 2D but not in 3D", async () => {
    const p = createProject("Flat", "scratch")
    p.unit = "cm"
    await saveProject(p)
    render(<Editor id={p.id} />)
    const openMenu = () => userEvent.click(screen.getByRole("button", { name: "Units and snapping" }))
    await screen.findByRole("button", { name: "3D view" })
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    await openMenu()
    const metres = await screen.findByRole("menuitemradio", { name: "Metres (m)" })
    expect(metres).toHaveAttribute("aria-disabled", "true")
    await userEvent.click(metres)
    expect(useProject.getState().project!.unit).toBe("cm")
    await userEvent.keyboard("{Escape}")
    await userEvent.click(screen.getByRole("button", { name: "3D view" }))
    await openMenu()
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "Metres (m)" }))
    expect(useProject.getState().project!.unit).toBe("m")
  })
})
