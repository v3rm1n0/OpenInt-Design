import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import type { Project } from "../model/types"

const state = vi.hoisted(() => ({ fail: false, dispose: vi.fn(), controlsDispose: vi.fn(), scene: null as import("three").Scene | null, lastTarget: null as import("three").Vector3 | null, build: vi.fn() }))

vi.mock("three", async () => {
  const actual = await vi.importActual<typeof import("three")>("three")
  class FakeRenderer {
    domElement = document.createElement("canvas")
    constructor() {
      if (state.fail) throw new Error("no webgl")
    }
    setPixelRatio() {}
    setSize() {}
    render(scene: import("three").Scene) {
      state.scene = scene
    }
    dispose = state.dispose
  }
  return { ...actual, WebGLRenderer: FakeRenderer }
})

vi.mock("three/examples/jsm/controls/OrbitControls.js", async () => {
  const actual = await vi.importActual<typeof import("three")>("three")
  class FakeControls {
    target = new actual.Vector3()
    constructor() {
      state.lastTarget = this.target
    }
    update() {}
    dispose = state.controlsDispose
  }
  return { OrbitControls: FakeControls }
})

vi.mock("./buildScene", async () => {
  const actual = await vi.importActual<typeof import("./buildScene")>("./buildScene")
  return { ...actual, buildScene: (p: Project) => (state.build(), actual.buildScene(p)) }
})

import Scene3D from "./Scene3D"

const project: Project = { version: 1, id: "p", name: "p", unit: "cm", walls: [], openings: [], objects: [] }

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
})

afterEach(() => {
  state.fail = false
  state.dispose.mockClear()
  state.controlsDispose.mockClear()
  state.build.mockClear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("Scene3D", () => {
  it("shows an alert when WebGL is unavailable", () => {
    state.fail = true
    render(<Scene3D project={project} />)
    expect(screen.getByRole("alert").textContent).toBe("3D view isn't available on this device")
    expect(screen.getByRole("alert")).toHaveClass("absolute", "inset-0", "grid", "place-items-center")
  })

  it("disposes the renderer on unmount", () => {
    const { unmount } = render(<Scene3D project={project} />)
    unmount()
    expect(state.dispose).toHaveBeenCalled()
  })

  it("builds once on mount and keeps the camera when the project changes", () => {
    const { rerender } = render(<Scene3D project={project} />)
    expect(state.build).toHaveBeenCalledTimes(1)
    const next: Project = { ...project, walls: [{ id: "w", a: { x: 5000, y: 5000 }, b: { x: 6000, y: 5000 }, thickness: 20, color: "#ccc" }] }
    rerender(<Scene3D project={next} />)
    expect(state.build).toHaveBeenCalledTimes(2)
    rerender(<Scene3D project={next} />)
    expect(state.build).toHaveBeenCalledTimes(2)
  })

  it("does not refit the camera on project change", () => {
    const { rerender } = render(<Scene3D project={project} />)
    const before = state.lastTarget!.clone()
    rerender(<Scene3D project={{ ...project, walls: [{ id: "w", a: { x: 5000, y: 5000 }, b: { x: 6000, y: 5000 }, thickness: 20, color: "#ccc" }] }} />)
    expect(state.lastTarget!.equals(before)).toBe(true)
  })

  it("tears down controls, animation frame and observers on unmount", () => {
    const disconnect = vi.fn()
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect = disconnect })
    const cancel = vi.spyOn(window, "cancelAnimationFrame")
    const { unmount } = render(<Scene3D project={project} />)
    unmount()
    expect(state.controlsDispose).toHaveBeenCalled()
    expect(cancel).toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalled()
  })

  it("updates the background when the dark class toggles", async () => {
    render(<Scene3D project={project} />)
    await vi.waitFor(() => expect(state.scene).not.toBeNull())
    const hex = () => (state.scene!.background as import("three").Color).getHexString()
    expect(hex()).toBe("ffffff")
    document.documentElement.classList.add("dark")
    await vi.waitFor(() => expect(hex()).toBe("242424"))
    document.documentElement.classList.remove("dark")
    await vi.waitFor(() => expect(hex()).toBe("ffffff"))
  })
})
