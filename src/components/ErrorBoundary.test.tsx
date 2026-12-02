import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ErrorBoundary } from "./ErrorBoundary"

function Boom({ explode }: { explode: boolean }): React.ReactNode {
  if (explode) throw new Error("kaboom")
  return <p>fine</p>
}

afterEach(() => vi.restoreAllMocks())

describe("ErrorBoundary", () => {
  it("renders children normally", () => {
    render(<ErrorBoundary><Boom explode={false} /></ErrorBoundary>)
    expect(screen.getByText("fine")).toBeInTheDocument()
  })

  it("shows a friendly message with a way home and copies the error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    render(<ErrorBoundary><Boom explode /></ErrorBoundary>)
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong")
    expect(screen.getByRole("link", { name: "Back to projects" })).toHaveAttribute("href", "#/")
    await user.click(screen.getByRole("button", { name: "Copy error" }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("kaboom"))
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument()
  })
})
