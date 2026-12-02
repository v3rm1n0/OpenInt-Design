import { describe, expect, it } from "vitest"
import { safeColor } from "./safeColor"

describe("safeColor", () => {
  it("passes 3 and 6 digit hex through", () => {
    expect(safeColor("#abc")).toBe("#abc")
    expect(safeColor("#A1B2C3")).toBe("#A1B2C3")
  })
  it("falls back for anything else", () => {
    for (const c of ["url(#x)", "red", "", undefined, "#12", 'x" onload="y']) expect(safeColor(c)).toBe("#9ca3af")
    expect(safeColor("nope", "#000")).toBe("#000")
  })
})
