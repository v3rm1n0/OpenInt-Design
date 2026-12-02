import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { createProject } from "./createProject"
import { Presenter } from "./Presenter"

beforeEach(async () => {
  await (await getDb()).clear("projects")
  localStorage.clear()
})

async function stored(fn?: (p: ReturnType<typeof createProject>) => void) {
  const p = createProject("Flat", "scratch")
  p.unit = "cm"
  p.walls.push(
    { id: "a", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 10, color: "#999", height: 240 },
    { id: "b", a: { x: 400, y: 0 }, b: { x: 400, y: 300 }, thickness: 10, color: "#999" },
    { id: "c", a: { x: 400, y: 300 }, b: { x: 0, y: 300 }, thickness: 10, color: "#999" },
    { id: "d", a: { x: 0, y: 300 }, b: { x: 0, y: 0 }, thickness: 10, color: "#999" },
  )
  p.objects.push({ id: "o", kind: "block", x: 100, y: 100, w: 80, h: 40, rotation: 0, color: "#c80", label: "Sofa", height: 90 })
  fn?.(p)
  await saveProject(p)
  return p
}

const openOptions = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: "View options" }))

describe("Presenter", () => {
  it("renders the walls and objects of a stored project", async () => {
    const p = await stored()
    render(<Presenter id={p.id} />)
    expect(await screen.findAllByTestId("wall")).toHaveLength(4)
    expect(screen.getByTestId("object-block")).toBeInTheDocument()
    expect(screen.getByText("Sofa")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Flat" })).toBeInTheDocument()
  })

  it("toggles wall dimensions", async () => {
    const user = userEvent.setup()
    const p = await stored()
    render(<Presenter id={p.id} />)
    expect(await screen.findAllByTestId("dimension-label")).toHaveLength(4)
    await openOptions(user)
    await user.click(screen.getByRole("button", { name: "Dimensions" }))
    expect(screen.queryByTestId("dimension-label")).toBeNull()
    expect(localStorage.getItem("presenter.options")).toContain('"dimensions":false')
  })

  it("toggles labels, heights and room areas", async () => {
    const user = userEvent.setup()
    const p = await stored()
    render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    expect(screen.getByTestId("room-area")).toHaveTextContent("12.00 m²")
    expect(screen.queryByTestId("height-tag")).toBeNull()
    await openOptions(user)
    await user.click(screen.getByRole("button", { name: "Heights" }))
    expect(screen.getAllByTestId("height-tag").map((e) => e.textContent)).toEqual(["h 240 cm", "h 90 cm"])
    await user.click(screen.getByRole("button", { name: "Labels" }))
    expect(screen.queryByText("Sofa")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Room areas" }))
    expect(screen.queryByTestId("room-area")).toBeNull()
  })

  it("hides the Plan toggle when there is no background", async () => {
    const user = userEvent.setup()
    const p = await stored()
    render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    await openOptions(user)
    expect(screen.queryByRole("button", { name: "Plan" })).toBeNull()
  })

  it("renders no editing UI and hides fullscreen when unsupported", async () => {
    const p = await stored()
    render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    expect(screen.queryByRole("button", { name: "Wall" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
    expect(screen.queryByTestId("wall-selected")).toBeNull()
    expect(screen.queryByRole("button", { name: "Fullscreen" })).toBeNull()
    expect(screen.getByRole("button", { name: "Fit" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Back to editor" })).toHaveAttribute("href", `#/p/${p.id}/edit`)
  })

  it("shows a hint for an empty project", async () => {
    const p = createProject("Empty", "scratch")
    await saveProject(p)
    render(<Presenter id={p.id} />)
    expect(await screen.findByText(/Nothing to present yet/)).toBeInTheDocument()
  })

  it("shows not-found with a link home", async () => {
    render(<Presenter id="nope" />)
    expect(await screen.findByText("Project not found.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Back to projects" })).toHaveAttribute("href", "#/")
  })
})
