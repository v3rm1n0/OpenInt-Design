import { describe, expect, it } from "vitest"
import { ImportError } from "./errors"
import { migrate } from "./migrate"

const base = () => ({
  version: 1,
  id: "p1",
  name: "Flat",
  unit: "cm",
  walls: [{ id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 10, color: "#aabbcc" }],
  openings: [{ id: "o1", wallId: "w1", offset: 100, width: 90, kind: "door", color: "#abc" }],
  objects: [{ id: "b1", kind: "block", x: 50, y: 50, w: 100, h: 60, rotation: 0, color: "#123456" }],
})

const bad = (edit: (p: ReturnType<typeof base>) => void) => {
  const p = base()
  edit(p)
  expect(() => migrate(p)).toThrow(ImportError)
}

describe("migrate hardening", () => {
  it("accepts a well-formed project untouched", () => {
    expect(migrate(base())).toEqual(base())
  })

  it("drops unknown keys", () => {
    const p = { ...base(), evil: "<script>", walls: [{ ...base().walls[0], onclick: "x" }] }
    const out = migrate(p) as unknown as Record<string, unknown>
    expect(out.evil).toBeUndefined()
    expect(out.walls).toEqual(base().walls)
  })

  it("rejects non-string and overlong names and labels", () => {
    bad((p) => ((p as { name: unknown }).name = 5))
    bad((p) => (p.name = "x".repeat(201)))
    bad((p) => ((p.walls[0] as Record<string, unknown>).label = "x".repeat(201)))
    bad((p) => ((p.objects[0] as Record<string, unknown>).label = 7))
    const ok = base()
    ok.name = "x".repeat(200)
    expect(() => migrate(ok)).not.toThrow()
  })

  it("rejects colors that are not 3 or 6 digit hex", () => {
    for (const c of ["red", "url(#x)", "#12", "#12345", "#gggggg", "var(--x)", '#fff" onload="x']) {
      bad((p) => (p.walls[0].color = c))
    }
    bad((p) => (p.openings[0].color = "javascript:1"))
    bad((p) => (p.objects[0].color = "#12345678"))
  })

  it("bounds thickness and object sizes", () => {
    bad((p) => (p.walls[0].thickness = 0))
    bad((p) => (p.walls[0].thickness = 201))
    bad((p) => (p.objects[0].w = 0))
    bad((p) => (p.objects[0].h = 100001))
    const ok = base()
    ok.walls[0].thickness = 200
    ok.objects[0].w = 100000
    expect(() => migrate(ok)).not.toThrow()
  })

  it("rejects openings with no width and clamps the rest to their wall", () => {
    bad((p) => (p.openings[0].width = 0))
    const p = base()
    p.openings[0].offset = 380
    p.openings[0].width = 90
    expect(migrate(p).openings[0]).toMatchObject({ offset: 310, width: 90 })
    p.openings[0].offset = -50
    p.openings[0].width = 900
    expect(migrate(p).openings[0]).toMatchObject({ offset: 0, width: 400 })
  })

  it("re-ids odd ids and keeps opening references consistent", () => {
    const p = base()
    p.walls[0].id = 'w 1"><x'
    p.openings[0].wallId = 'w 1"><x'
    p.openings[0].id = "ö"
    p.id = "a".repeat(65)
    const out = migrate(p)
    const pattern = /^[A-Za-z0-9_-]{1,64}$/
    expect(out.id).toMatch(pattern)
    expect(out.walls[0].id).toMatch(pattern)
    expect(out.openings[0].id).toMatch(pattern)
    expect(out.openings[0].wallId).toBe(out.walls[0].id)
    expect(out.walls[0].id).not.toBe(p.walls[0].id)
  })

  it("keeps ids that already match", () => {
    const out = migrate(base())
    expect(out.id).toBe("p1")
    expect(out.walls[0].id).toBe("w1")
  })

  it("still drops openings that point at a missing wall", () => {
    const p = base()
    p.openings[0].wallId = "ghost"
    expect(migrate(p).openings).toEqual([])
  })
})
