import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { encodeString } from "@/model/codec"
import { listProjects, saveProject } from "@/store/library"
import { getDb } from "@/store/db"
import { createProject } from "./createProject"
import { Home } from "./Home"
import App from "@/App"

afterEach(() => {
  vi.unstubAllGlobals()
})

beforeEach(async () => {
  await (await getDb()).clear("projects")
  window.location.hash = "#/"
})

describe("Home", () => {
  it("lists saved projects", async () => {
    await saveProject(createProject("Living room", "scratch"))
    await saveProject(createProject("Bedroom", "scratch"))
    render(<Home />)
    expect(await screen.findByText("Living room")).toBeInTheDocument()
    expect(screen.getByText("Bedroom")).toBeInTheDocument()
  })

  it("creates a project from the New dialog and navigates to the editor", async () => {
    const user = userEvent.setup()
    render(<Home />)
    await user.click(await screen.findByRole("button", { name: /new project/i }))
    await user.type(await screen.findByLabelText("Name"), "Kitchen")
    await user.click(screen.getByRole("button", { name: "Create" }))
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/p\/.+\/edit$/))
    const list = await listProjects()
    expect(list).toHaveLength(1)
    expect(window.location.hash).toBe(`#/p/${list[0].id}/edit`)
  })

  it("shows an error and creates nothing for a garbage import string", async () => {
    const user = userEvent.setup()
    render(<Home />)
    await user.click(await screen.findByRole("button", { name: /import/i }))
    await user.type(await screen.findByLabelText("Project string"), "garbage!!")
    await user.click(screen.getByRole("button", { name: "Import string" }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/corrupt|invalid|json/i)
    expect(await listProjects()).toHaveLength(0)
  })

  it("imports a valid string as a new project with a fresh id", async () => {
    const original = createProject("Imported", "scratch")
    await saveProject(original)
    const str = encodeString(original)
    const user = userEvent.setup()
    render(<Home />)
    await user.click(await screen.findByRole("button", { name: /import/i }))
    await user.click(await screen.findByLabelText("Project string"))
    await user.paste(str)
    await user.click(screen.getByRole("button", { name: "Import string" }))
    await waitFor(async () => expect(await listProjects()).toHaveLength(2))
    expect(window.location.hash).not.toBe(`#/p/${original.id}/edit`)
  })

  it("exports a file named <name>.openint.json", async () => {
    await saveProject(createProject("Study", "scratch"))
    const createObjectURL = vi.fn(() => "blob:x")
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = vi.fn()
    let downloaded = ""
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloaded = this.download
      })
    const user = userEvent.setup()
    render(<Home />)
    await screen.findByText("Study")
    await user.click(screen.getByRole("button", { name: "Export Study" }))
    await user.click(await screen.findByRole("button", { name: "Export file" }))
    expect(downloaded).toBe("Study.openint.json")
    expect(createObjectURL).toHaveBeenCalled()
    click.mockRestore()
  })

  it("disables Copy string with a hint when the project has a background", async () => {
    await saveProject(createProject("Plan", "plan", "data:image/png;base64,AAAA"))
    const user = userEvent.setup()
    render(<Home />)
    await screen.findByText("Plan")
    await user.click(screen.getByRole("button", { name: "Export Plan" }))
    const copy = await screen.findByRole("button", { name: "Copy string" })
    expect(copy).toBeDisabled()
    expect(screen.getByText(/background image/i)).toBeInTheDocument()
  })

  it("deletes a project after confirmation", async () => {
    await saveProject(createProject("Temp", "scratch"))
    const user = userEvent.setup()
    render(<Home />)
    await screen.findByText("Temp")
    await user.click(screen.getByRole("button", { name: "Delete Temp" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete" }))
    await waitFor(async () => expect(await listProjects()).toHaveLength(0))
  })

  it("create then editor works when storage is unavailable", async () => {
    vi.stubGlobal("indexedDB", undefined)
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByText(/can't be saved/i)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /new project/i }))
    await user.type(await screen.findByLabelText("Name"), "Volatile")
    await user.click(screen.getByRole("button", { name: "Create" }))
    expect(await screen.findByText(/Editor placeholder: Volatile/)).toBeInTheDocument()
  })
})
