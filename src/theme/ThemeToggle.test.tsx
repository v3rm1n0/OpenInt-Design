import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ThemeProvider } from "./ThemeProvider"
import { ThemeToggle } from "./ThemeToggle"
import { THEME_STORAGE_KEY } from "./themeColor"

function stubSystem(dark: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: dark && query === "(prefers-color-scheme: dark)",
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  document.documentElement.classList.remove("light", "dark")
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove())
})

const renderToggle = () =>
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  )

describe("ThemeToggle", () => {
  it("cycles System, Light, Dark and persists the choice", async () => {
    stubSystem(false)
    const user = userEvent.setup()
    renderToggle()
    const button = screen.getByRole("button", { name: "Theme: System" })
    await user.click(button)
    expect(button).toHaveAccessibleName("Theme: Light")
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light")
    expect(document.documentElement).toHaveClass("light")
    await user.click(button)
    expect(button).toHaveAccessibleName("Theme: Dark")
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark")
    expect(document.documentElement).toHaveClass("dark")
    await user.click(button)
    expect(button).toHaveAccessibleName("Theme: System")
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system")
  })

  it("restores a stored choice and keeps theme-color in step with it", async () => {
    stubSystem(false)
    document.head.insertAdjacentHTML("beforeend", '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">')
    localStorage.setItem(THEME_STORAGE_KEY, "dark")
    renderToggle()
    expect(screen.getByRole("button", { name: "Theme: Dark" })).toBeInTheDocument()
    expect(document.documentElement).toHaveClass("dark")
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content).toBe("#0a0a0a")
  })

  it("resolves System against the OS setting", () => {
    stubSystem(true)
    renderToggle()
    expect(screen.getByRole("button", { name: "Theme: System" })).toBeInTheDocument()
    expect(document.documentElement).toHaveClass("dark")
  })

  it("reads System outside a provider instead of an undefined theme", () => {
    render(<ThemeToggle />)
    expect(screen.getByRole("button", { name: "Theme: System" })).toBeInTheDocument()
  })
})
