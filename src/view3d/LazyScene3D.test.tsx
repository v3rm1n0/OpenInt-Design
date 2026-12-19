import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { Project } from "@/model/types"
import { createProject } from "@/pages/createProject"

vi.mock("./Scene3D", () => {
  throw new Error("Failed to fetch dynamically imported module")
})

describe("LazyScene3D", () => {
  it("shows a local message when the chunk fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { LazyScene3D } = await import("./LazyScene3D")
    render(<LazyScene3D project={createProject("P", "scratch") as Project} />)
    expect(await screen.findByText("3D view unavailable")).toBeInTheDocument()
  })
})
