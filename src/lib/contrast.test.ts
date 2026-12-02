import { describe, expect, it } from "vitest"
import { labelColorFor } from "./contrast"

describe("labelColorFor", () => {
  it("uses white on dark fills and near-black on light ones", () => {
    expect(labelColorFor("#000000")).toBe("#fff")
    expect(labelColorFor("#1e3a8a")).toBe("#fff")
    expect(labelColorFor("#333")).toBe("#fff")
    expect(labelColorFor("#ffffff")).toBe("#111")
    expect(labelColorFor("#d6b88a")).toBe("#111")
    expect(labelColorFor("#fc0")).toBe("#111")
  })
  it("treats an invalid colour as the light fallback", () => {
    expect(labelColorFor("nonsense")).toBe("#111")
  })
})
