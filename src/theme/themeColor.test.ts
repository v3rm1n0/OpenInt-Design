import { afterEach, describe, expect, it } from "vitest"
import { THEME_COLOR, resolveStoredTheme, syncThemeColor } from "./themeColor"

const metas = () => [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]

afterEach(() => metas().forEach((m) => m.remove()))

describe("syncThemeColor", () => {
  it("rewrites every media-gated theme-color meta so a forced theme beats the system one", () => {
    document.head.insertAdjacentHTML(
      "beforeend",
      '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">',
    )
    syncThemeColor("dark")
    expect(metas().map((m) => m.content)).toEqual([THEME_COLOR.dark, THEME_COLOR.dark])
    syncThemeColor("light")
    expect(metas().map((m) => m.content)).toEqual(["#ffffff", "#ffffff"])
  })

  it("adds a meta when the document has none", () => {
    syncThemeColor("dark")
    expect(metas()).toHaveLength(1)
    expect(metas()[0].content).toBe("#0a0a0a")
  })
})

describe("resolveStoredTheme", () => {
  it("prefers an explicit choice and otherwise follows the system", () => {
    expect(resolveStoredTheme("dark", false)).toBe("dark")
    expect(resolveStoredTheme("light", true)).toBe("light")
    expect(resolveStoredTheme("system", true)).toBe("dark")
    expect(resolveStoredTheme(null, false)).toBe("light")
    expect(resolveStoredTheme("bogus", true)).toBe("dark")
  })
})
