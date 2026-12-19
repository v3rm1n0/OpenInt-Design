import { afterEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import type { Project } from "../model/types"

const state = vi.hoisted(() => ({ fail: false, dispose: vi.fn() }))

vi.mock("three", async () => {
  const actual = await vi.importActual<typeof import("three")>("three")
  class FakeRenderer {
    domElement = document.createElement("canvas")
    constructor() {
      if (state.fail) throw new Error("no webgl")
    }
    setPixelRatio() {}
    setSize() {}
    render() {}
    dispose = state.dispose
  }
  return { ...actual, WebGLRenderer: FakeRenderer }
})

import Scene3D from "./Scene3D"

const project: Project = { version: 1, id: "p", name: "p", unit: "cm", walls: [], openings: [], objects: [] }

afterEach(() => {
  state.fail = false
  state.dispose.mockClear()
})

describe("Scene3D", () => {
  it("shows an alert when WebGL is unavailable", () => {
    state.fail = true
    render(<Scene3D project={project} />)
    expect(screen.getByRole("alert").textContent).toBe("3D view isn't available on this device")
  })

  it("disposes the renderer on unmount", () => {
    const { unmount } = render(<Scene3D project={project} />)
    unmount()
    expect(state.dispose).toHaveBeenCalled()
  })
})
