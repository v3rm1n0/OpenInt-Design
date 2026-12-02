import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createProject } from "@/pages/createProject"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { useProject } from "@/store/projectStore"
import { Editor } from "./Editor"

vi.mock("@/lib/image", async (orig) => ({
  ...(await orig<typeof import("@/lib/image")>()),
  prepareImage: vi.fn(async () => ({ dataUrl: "data:image/jpeg;base64,BBBB", factor: 0.5 })),
}))

beforeEach(async () => {
  await (await getDb()).clear("projects")
})

describe("Replace image", () => {
  it("scales pxPerCm by the downscale factor and reopens calibration", async () => {
    const p = createProject("Plan", "plan", "data:image/png;base64,AAAA")
    p.background!.pxPerCm = 3
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    expect(screen.queryByText(/Set the scale/)).toBeNull()
    await userEvent.upload(screen.getByLabelText("Replacement plan image"), new File(["x"], "n.png", { type: "image/png" }))
    expect(await screen.findByText("Image replaced — set the scale again")).toBeInTheDocument()
    const bg = useProject.getState().project!.background!
    expect(bg.image).toBe("data:image/jpeg;base64,BBBB")
    expect(bg.pxPerCm).toBe(1.5)
    expect(useProject.getState().past).toHaveLength(1)
  })

  it("adds a plan image to a project without one and starts calibration", async () => {
    const p = createProject("Bare", "scratch")
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    expect(useProject.getState().project!.background).toBeUndefined()
    await userEvent.upload(screen.getByLabelText("Floor plan image"), new File(["x"], "n.png", { type: "image/png" }))
    expect(await screen.findByText(/Set the scale/)).toBeInTheDocument()
    const bg = useProject.getState().project!.background!
    expect(bg).toMatchObject({ image: "data:image/jpeg;base64,BBBB", pxPerCm: 1, locked: false })
    expect(screen.queryByLabelText("Floor plan image")).toBeNull()
    expect(screen.getByRole("button", { name: "Wall" })).toHaveAttribute("aria-pressed", "false")
    expect(useProject.getState().past).toHaveLength(1)
  })

  it("rejects a non-image file when adding a plan", async () => {
    const p = createProject("Bare2", "scratch")
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    const input = screen.getByLabelText("Floor plan image")
    fireEvent.change(input, { target: { files: [new File(["x"], "n.txt", { type: "text/plain" })] } })
    expect(await screen.findByRole("alert")).toHaveTextContent("isn't an image")
    expect(useProject.getState().project!.background).toBeUndefined()
  })

  it("unlocks a locked plan when its image is replaced so the scale can be set again", async () => {
    const p = createProject("Locked", "plan", "data:image/png;base64,AAAA")
    p.background!.pxPerCm = 3
    p.background!.locked = true
    await saveProject(p)
    render(<Editor id={p.id} />)
    await screen.findByRole("button", { name: "Wall" })
    await userEvent.upload(screen.getByLabelText("Replacement plan image"), new File(["x"], "n.png", { type: "image/png" }))
    expect(await screen.findByText("Image replaced — set the scale again")).toBeInTheDocument()
    expect(useProject.getState().project!.background!.locked).toBe(false)
  })
})
