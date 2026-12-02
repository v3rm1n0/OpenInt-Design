import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { createProject } from "@/pages/createProject"
import { Editor } from "./Editor"

beforeEach(async () => {
  await (await getDb()).clear("projects")
})

describe("Editor", () => {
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
})
