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
    const origCreate = URL.createObjectURL
    const origRevoke = URL.revokeObjectURL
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
    URL.createObjectURL = origCreate
    URL.revokeObjectURL = origRevoke
  })

  describe("export on touch devices", () => {
    const setup = async () => {
      await saveProject(createProject("Study", "scratch"))
      const createObjectURL = vi.fn(() => "blob:x")
      URL.createObjectURL = createObjectURL
      URL.revokeObjectURL = vi.fn()
      const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
      const user = userEvent.setup()
      render(<Home />)
      await screen.findByText("Study")
      await user.click(screen.getByRole("button", { name: "Export Study" }))
      const exportFile = await screen.findByRole("button", { name: "Export file" })
      await waitFor(() => expect(exportFile).toBeEnabled())
      return { user, exportFile, createObjectURL, click }
    }
    const origCreate = URL.createObjectURL
    const origRevoke = URL.revokeObjectURL
    afterEach(() => {
      URL.createObjectURL = origCreate
      URL.revokeObjectURL = origRevoke
      vi.restoreAllMocks()
      Reflect.deleteProperty(navigator, "share")
      Reflect.deleteProperty(navigator, "canShare")
      Reflect.deleteProperty(navigator, "maxTouchPoints")
    })
    const stubTouch = (share: () => Promise<void>, canShare = () => true) => {
      Object.defineProperty(navigator, "maxTouchPoints", { value: 5, configurable: true })
      Object.defineProperty(navigator, "canShare", { value: vi.fn(canShare), configurable: true })
      Object.defineProperty(navigator, "share", { value: vi.fn(share), configurable: true })
    }

    it("shares the file through the share sheet when available", async () => {
      stubTouch(async () => {})
      const { user, exportFile, createObjectURL } = await setup()
      await user.click(exportFile)
      expect(navigator.share).toHaveBeenCalledOnce()
      const arg = vi.mocked(navigator.share).mock.calls[0][0] as { files: File[] }
      expect(arg.files[0].name).toBe("Study.openint.json")
      expect(createObjectURL).not.toHaveBeenCalled()
    })

    it("falls back to a download when sharing fails", async () => {
      stubTouch(async () => {
        throw new DOMException("nope", "NotAllowedError")
      })
      const { user, exportFile, createObjectURL } = await setup()
      await user.click(exportFile)
      await waitFor(() => expect(createObjectURL).toHaveBeenCalled())
    })

    it("does not download when the user cancels the share sheet", async () => {
      stubTouch(async () => {
        throw new DOMException("cancelled", "AbortError")
      })
      const { user, exportFile, createObjectURL } = await setup()
      await user.click(exportFile)
      await waitFor(() => expect(navigator.share).toHaveBeenCalled())
      expect(createObjectURL).not.toHaveBeenCalled()
    })

    it("downloads when the device cannot share files", async () => {
      stubTouch(async () => {}, () => false)
      const { user, exportFile, createObjectURL } = await setup()
      await user.click(exportFile)
      expect(navigator.share).not.toHaveBeenCalled()
      expect(createObjectURL).toHaveBeenCalled()
    })
  })

  it("copies the string for a project with a background and notes the image is left out", async () => {
    await saveProject(createProject("Plan", "plan", "data:image/png;base64,AAAA"))
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    const user = userEvent.setup()
    render(<Home />)
    await screen.findByText("Plan")
    await user.click(screen.getByRole("button", { name: "Export Plan" }))
    const copy = await screen.findByRole("button", { name: "Copy string" })
    await waitFor(() => expect(copy).toBeEnabled())
    expect(screen.getByText(/plan image is not included in the string/i)).toBeInTheDocument()
    await user.click(copy)
    expect(writeText).toHaveBeenCalledOnce()
    expect(writeText.mock.calls[0][0]).toMatch(/^[A-Za-z0-9_-]+$/)
    writeText.mockRestore()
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
    expect(await screen.findByRole("heading", { name: "Volatile" })).toBeInTheDocument()
  })

  it("sanitises path characters in the export file name", async () => {
    await saveProject(createProject("a/b:c", "scratch"))
    const origCreate = URL.createObjectURL
    const origRevoke = URL.revokeObjectURL
    URL.createObjectURL = vi.fn(() => "blob:x")
    URL.revokeObjectURL = vi.fn()
    let downloaded = ""
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloaded = this.download
      })
    const user = userEvent.setup()
    render(<Home />)
    await screen.findByText("a/b:c")
    await user.click(screen.getByRole("button", { name: "Export a/b:c" }))
    await user.click(await screen.findByRole("button", { name: "Export file" }))
    expect(downloaded).toBe("a_b_c.openint.json")
    click.mockRestore()
    URL.createObjectURL = origCreate
    URL.revokeObjectURL = origRevoke
  })

  describe("New dialog image validation", () => {
    async function openPlan() {
      const user = userEvent.setup({ applyAccept: false })
      render(<Home />)
      await user.click(await screen.findByRole("button", { name: /new project/i }))
      await user.type(await screen.findByLabelText("Name"), "Plan")
      await user.click(screen.getByRole("radio", { name: "From floor plan" }))
      return user
    }

    it("rejects a non-image file", async () => {
      const user = await openPlan()
      await user.upload(
        screen.getByLabelText("Floor plan image"),
        new File(["hi"], "notes.txt", { type: "text/plain" }),
      )
      expect(await screen.findByRole("alert")).toHaveTextContent(/image/i)
      expect(screen.getByRole("button", { name: "Create" })).toBeDisabled()
    })

    it("rejects an image over 25 MB", async () => {
      const user = await openPlan()
      const big = new File(["x"], "big.png", { type: "image/png" })
      Object.defineProperty(big, "size", { value: 26 * 1024 * 1024 })
      await user.upload(screen.getByLabelText("Floor plan image"), big)
      expect(await screen.findByRole("alert")).toHaveTextContent(/25 MB/)
    })

    it("rejects an image that does not decode", async () => {
      class BadImage {
        onerror?: () => void
        set src(_: string) {
          setTimeout(() => this.onerror?.())
        }
      }
      vi.stubGlobal("Image", BadImage)
      const user = await openPlan()
      await user.upload(
        screen.getByLabelText("Floor plan image"),
        new File(["x"], "bad.png", { type: "image/png" }),
      )
      await user.click(screen.getByRole("button", { name: "Create" }))
      expect(await screen.findByRole("alert")).toHaveTextContent(/read|decode|image/i)
      expect(await listProjects()).toHaveLength(0)
    })

    it("creates a plan project when the image decodes", async () => {
      class GoodImage {
        onload?: () => void
        set src(_: string) {
          setTimeout(() => this.onload?.())
        }
      }
      vi.stubGlobal("Image", GoodImage)
      const user = await openPlan()
      await user.upload(
        screen.getByLabelText("Floor plan image"),
        new File(["x"], "ok.png", { type: "image/png" }),
      )
      await user.click(screen.getByRole("button", { name: "Create" }))
      await waitFor(async () => expect(await listProjects()).toHaveLength(1))
    })
  })

  describe("Import dialog file handling", () => {
    async function openImport() {
      const user = userEvent.setup({ applyAccept: false })
      render(<Home />)
      await user.click(await screen.findByRole("button", { name: /import/i }))
      return user
    }

    it("rejects a file over 30 MB without reading it", async () => {
      const user = await openImport()
      const big = new File(["x"], "big.openint.json", { type: "application/json" })
      Object.defineProperty(big, "size", { value: 31 * 1024 * 1024 })
      const text = vi.spyOn(big, "text")
      await user.upload(screen.getByLabelText("Or choose a file"), big)
      expect(await screen.findByRole("alert")).toHaveTextContent(/30 MB/)
      expect(text).not.toHaveBeenCalled()
    })

    it("reports a read failure accurately", async () => {
      const user = await openImport()
      const f = new File(["x"], "a.openint.json", { type: "application/json" })
      vi.spyOn(f, "text").mockRejectedValue(new Error("nope"))
      await user.upload(screen.getByLabelText("Or choose a file"), f)
      expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't read that file")
    })

    it("imports a valid file and allows re-picking the same file", async () => {
      const user = await openImport()
      const json = JSON.stringify(createProject("FromFile", "scratch"))
      const input = screen.getByLabelText("Or choose a file") as HTMLInputElement
      await user.upload(input, new File([json], "x.openint.json", { type: "application/json" }))
      await waitFor(async () => expect(await listProjects()).toHaveLength(1))
      expect(input.value).toBe("")
    })
  })
})
