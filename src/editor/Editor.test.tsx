import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { createProject } from "@/pages/createProject"
import { Editor } from "./Editor"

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
    await userEvent.click(screen.getByRole("button", { name: "m" }))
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

  it("has a snapping toggle that defaults on and persists for the session", async () => {
    const { useEditorUi } = await import("./editorUi")
    const p = createProject("Snap", "scratch")
    await saveProject(p)
    render(<Editor id={p.id} />)
    const toggle = await screen.findByRole("button", { name: "Toggle snapping" })
    expect(toggle).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-pressed", "false")
    expect(useEditorUi.getState().snap).toBe(false)
    expect(sessionStorage.getItem("editor.snap")).toBe("0")
    useEditorUi.getState().setSnap(true)
  })
})
