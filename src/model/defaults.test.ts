import { describe, expect, it } from "vitest"
import type { Opening } from "./types"
import { DEFAULTS, openingHeight, openingSill } from "./defaults"

const op = (p: Partial<Opening>): Opening => ({ id: "o", wallId: "w", offset: 0, width: 90, kind: "door", color: "#000", ...p })

describe("defaults", () => {
  it("exposes the standard heights in cm", () => {
    expect(DEFAULTS).toEqual({ wall: 250, door: 201, walkway: 201, windowSill: 90, windowHeight: 135, object: 75 })
  })

  it("falls back per opening kind", () => {
    expect(openingHeight(op({ kind: "door" }))).toBe(201)
    expect(openingHeight(op({ kind: "walkway" }))).toBe(201)
    expect(openingSill(op({ kind: "walkway" }))).toBe(0)
    expect(openingHeight(op({ kind: "window" }))).toBe(135)
    expect(openingSill(op({ kind: "window" }))).toBe(90)
    expect(openingSill(op({ kind: "door" }))).toBe(0)
  })

  it("prefers explicit values", () => {
    expect(openingHeight(op({ kind: "window", height: 100 }))).toBe(100)
    expect(openingSill(op({ kind: "window", sillHeight: 50 }))).toBe(50)
    expect(openingSill(op({ kind: "door", sillHeight: 30 }))).toBe(30)
    expect(openingSill(op({ kind: "walkway", sillHeight: 10 }))).toBe(10)
  })
})
