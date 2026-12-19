import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getDb } from "@/store/db"
import { saveProject } from "@/store/library"
import { createProject } from "./createProject"
import { Presenter } from "./Presenter"

vi.mock("@/view3d/LazyScene3D", () => ({ LazyScene3D: () => <div data-testid="scene3d" /> }))

vi.mock("@/store/library", async (orig) => {
  const m = await orig<typeof import("@/store/library")>()
  return {
    ...m,
    loadProject: (id: string) => (id === "slow" ? new Promise((r) => setTimeout(() => r(m.loadProject(id)), 150)) : m.loadProject(id)),
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, "fullscreenEnabled")
  Reflect.deleteProperty(document.documentElement, "requestFullscreen")
})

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

  describe("tap to toggle the bar", () => {
    const setup = async () => {
      const p = await stored()
      const { container } = render(<Presenter id={p.id} />)
      await screen.findAllByTestId("wall")
      const svg = container.querySelector("svg.select-none")!
      const area = svg.parentElement!
      const ev = (id: number, x: number, y: number) => ({ pointerId: id, clientX: x, clientY: y, pointerType: "touch", button: 0 })
      return { svg, area, ev }
    }
    const barShown = () => screen.queryByRole("heading", { name: "Flat" }) !== null

    it("a single tap toggles", async () => {
      const { svg, ev } = await setup()
      expect(barShown()).toBe(true)
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.pointerUp(svg, ev(1, 101, 100))
      expect(barShown()).toBe(false)
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.pointerUp(svg, ev(1, 100, 100))
      expect(barShown()).toBe(true)
    })

    it("a pan does not toggle", async () => {
      const { svg, ev } = await setup()
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.pointerMove(svg, ev(1, 160, 100))
      fireEvent.pointerUp(svg, ev(1, 160, 100))
      expect(barShown()).toBe(true)
    })

    it("a two-finger gesture does not toggle", async () => {
      const { svg, ev } = await setup()
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.pointerDown(svg, ev(2, 120, 100))
      fireEvent.pointerUp(svg, ev(2, 120, 100))
      fireEvent.pointerUp(svg, ev(1, 100, 100))
      expect(barShown()).toBe(true)
    })

    it("ignores non-primary mouse buttons", async () => {
      const { svg, ev } = await setup()
      const mouse = (button: number) => ({ ...ev(1, 100, 100), pointerType: "mouse", button })
      fireEvent.pointerDown(svg, mouse(2))
      fireEvent.pointerUp(svg, mouse(2))
      expect(barShown()).toBe(true)
      fireEvent.pointerDown(svg, mouse(0))
      fireEvent.pointerUp(svg, mouse(0))
      expect(barShown()).toBe(false)
    })

    it("clears a stuck gesture when the window loses focus", async () => {
      const { svg, ev } = await setup()
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.blur(window)
      fireEvent.pointerDown(svg, ev(2, 100, 100))
      fireEvent.pointerUp(svg, ev(2, 100, 100))
      expect(barShown()).toBe(false)
    })

    it("a cancelled pointer does not toggle, and the next tap still works", async () => {
      const { svg, ev } = await setup()
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.pointerCancel(svg, ev(1, 100, 100))
      fireEvent.pointerUp(svg, ev(1, 100, 100))
      expect(barShown()).toBe(true)
      fireEvent.pointerDown(svg, ev(1, 100, 100))
      fireEvent.pointerUp(svg, ev(1, 100, 100))
      expect(barShown()).toBe(false)
    })
  })

  it("Fit recentres after panning", async () => {
    const p = await stored()
    const { container } = render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    const svg = container.querySelector("svg.select-none")!
    const view = () => svg.querySelector("g:last-of-type")!.getAttribute("transform")
    const initial = view()
    const o = (x: number) => ({ pointerId: 1, clientX: x, clientY: 100, pointerType: "touch", button: 0 })
    fireEvent.pointerDown(svg, o(100))
    fireEvent.pointerMove(svg, o(220))
    fireEvent.pointerUp(svg, o(220))
    expect(view()).not.toBe(initial)
    await userEvent.click(screen.getByRole("button", { name: "Fit" }))
    expect(view()).toBe(initial)
  })

  it("restores saved options on mount and ignores invalid values", async () => {
    localStorage.setItem("presenter.options", JSON.stringify({ dimensions: false, heights: true, labels: "yes", rooms: 1 }))
    const p = await stored()
    render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    expect(screen.queryByTestId("dimension-label")).toBeNull()
    expect(screen.getAllByTestId("height-tag")).toHaveLength(2)
    expect(screen.getByText("Sofa")).toBeInTheDocument()
    expect(screen.getByTestId("room-area")).toBeInTheDocument()
  })

  it("survives corrupt saved options", async () => {
    localStorage.setItem("presenter.options", "{nope")
    const p = await stored()
    render(<Presenter id={p.id} />)
    expect(await screen.findAllByTestId("dimension-label")).toHaveLength(4)
  })

  it("shows Fullscreen when supported and a rejected request does not throw", async () => {
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true })
    const request = vi.fn(() => Promise.reject(new Error("denied")))
    Object.defineProperty(document.documentElement, "requestFullscreen", { value: request, configurable: true })
    const p = await stored()
    render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    await userEvent.click(screen.getByRole("button", { name: "Fullscreen" }))
    expect(request).toHaveBeenCalled()
    expect(screen.getByRole("heading", { name: "Flat" })).toBeInTheDocument()
  })

  it("shows the last requested project when ids change quickly", async () => {
    const slow = createProject("Slow", "scratch")
    slow.id = "slow"
    await saveProject(slow)
    const fast = await stored()
    const { rerender } = render(<Presenter id="slow" />)
    rerender(<Presenter id={fast.id} />)
    expect(await screen.findByRole("heading", { name: "Flat" })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 250))
    expect(screen.getByRole("heading", { name: "Flat" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Slow" })).toBeNull()
  })

  it("treats a plan-only project whose image fails to load as empty", async () => {
    vi.stubGlobal(
      "Image",
      class {
        onerror?: () => void
        set src(_: string) {
          setTimeout(() => this.onerror?.())
        }
      },
    )
    const p = createProject("Broken", "scratch")
    p.background = { image: "data:image/png;base64,broken", pxPerCm: 1, x: 0, y: 0, opacity: 1, locked: false }
    await saveProject(p)
    render(<Presenter id={p.id} />)
    await waitFor(() => expect(screen.getByText(/Nothing to present yet/)).toBeInTheDocument())
  })

  it("presents the in-memory project when the editor still holds it", async () => {
    const { useProject } = await import("@/store/projectStore")
    const p = createProject("Stale", "scratch")
    await saveProject(p)
    useProject.getState().load(p)
    useProject.getState().rename("Fresh edit")
    render(<Presenter id={p.id} />)
    expect(screen.getByText("Fresh edit")).toBeInTheDocument()
  })

  it("closes the options panel state when entering 3D and keeps the empty hint visible", async () => {
    const user = userEvent.setup()
    const p = createProject("Empty", "scratch")
    await saveProject(p)
    render(<Presenter id={p.id} />)
    await screen.findByText(/Nothing to present yet/)
    await openOptions(user)
    expect(screen.getByRole("button", { name: "View options" })).toHaveAttribute("aria-expanded", "true")
    await user.click(screen.getByRole("button", { name: "3D view" }))
    expect(screen.getByRole("button", { name: "View options" })).toHaveAttribute("aria-expanded", "false")
    expect(screen.getByText(/Nothing to present yet/)).toBeInTheDocument()
  })

  it("shows the 3D scene in place of the plan, hides plan options and remembers the choice", async () => {
    const user = userEvent.setup()
    const p = await stored()
    const { unmount } = render(<Presenter id={p.id} />)
    await screen.findAllByTestId("wall")
    await user.click(screen.getByRole("button", { name: "3D view" }))
    expect(screen.getByTestId("scene3d")).toBeInTheDocument()
    expect(screen.queryAllByTestId("wall")).toHaveLength(0)
    expect(screen.getByRole("button", { name: "Fit" })).toBeDisabled()
    const opts = screen.getByRole("button", { name: "View options" })
    expect(opts).toBeDisabled()
    expect(opts).toHaveAttribute("aria-expanded", "false")
    unmount()
    render(<Presenter id={p.id} />)
    expect(await screen.findByTestId("scene3d")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "3D view" }))
    expect(await screen.findAllByTestId("wall")).toHaveLength(4)
    expect(screen.queryByTestId("scene3d")).toBeNull()
  })
})
