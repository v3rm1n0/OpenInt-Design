import { describe, expect, it } from "vitest"
import { parseRoute } from "./router"

describe("parseRoute", () => {
  it("parses the three routes", () => {
    expect(parseRoute("")).toEqual({ name: "home" })
    expect(parseRoute("#/")).toEqual({ name: "home" })
    expect(parseRoute("#/p/abc/edit")).toEqual({ name: "edit", id: "abc" })
    expect(parseRoute("#/p/abc/present")).toEqual({ name: "present", id: "abc" })
    expect(parseRoute("#/nope")).toEqual({ name: "notFound" })
  })
})
