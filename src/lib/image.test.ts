import { describe, expect, it, vi } from "vitest"
import { MAX_SIDE, prepareImage, targetSize, type ImageDeps } from "./image"

describe("targetSize", () => {
  it("leaves small images alone", () => {
    expect(targetSize(4096, 100)).toEqual({ width: 4096, height: 100, factor: 1 })
  })
  it("scales the long side to 4096", () => {
    expect(targetSize(8192, 4096)).toEqual({ width: 4096, height: 2048, factor: 0.5 })
    expect(targetSize(1000, 5000)).toEqual({ width: 819, height: 4096, factor: 4096 / 5000 })
  })
})

const bytesUrl = (mime: string, bytes: number) => `data:${mime};base64,${"A".repeat(Math.ceil((bytes * 4) / 3))}`

function deps(size: { width: number; height: number }, encode: (type: string, q?: number) => string): ImageDeps & { calls: [string, number | undefined][] } {
  const calls: [string, number | undefined][] = []
  return {
    calls,
    load: async () => size,
    encode: (_w, _h, type, q) => {
      calls.push([type, q])
      return encode(type, q)
    },
  }
}

describe("prepareImage", () => {
  it("returns the source untouched when within limits", async () => {
    const d = deps({ width: 2000, height: 1000 }, () => "x")
    const src = "data:image/png;base64,AAAA"
    expect(await prepareImage(src, "image/png", d)).toEqual({ dataUrl: src, factor: 1 })
    expect(d.calls).toHaveLength(0)
  })

  it("downscales photos to JPEG 0.85", async () => {
    const d = deps({ width: 8192, height: 4096 }, (t) => `data:${t};base64,AAAA`)
    const r = await prepareImage("data:image/jpeg;base64,AAAA", "image/jpeg", d)
    expect(r.factor).toBe(0.5)
    expect(d.calls).toEqual([["image/jpeg", 0.85]])
  })

  it("keeps PNG for PNG sources", async () => {
    const d = deps({ width: 5000, height: 100 }, (t) => `data:${t};base64,AAAA`)
    await prepareImage("data:image/png;base64,AAAA", "image/png", d)
    expect(d.calls[0][0]).toBe("image/png")
  })

  it("steps quality down until under 6MB, floored at 0.5", async () => {
    const d = deps({ width: 5000, height: 100 }, (t, q) => bytesUrl(t, q! > 0.65 ? 7e6 : 1e6))
    const r = await prepareImage("data:image/jpeg;base64,AAAA", "image/jpeg", d)
    expect(d.calls.map((c) => c[1])).toEqual([0.85, 0.75, 0.65])
    expect(r.dataUrl.length).toBeLessThan(2e6)

    const huge = deps({ width: 5000, height: 100 }, (t) => bytesUrl(t, 7e6))
    await prepareImage("data:image/jpeg;base64,AAAA", "image/jpeg", huge)
    expect(huge.calls.at(-1)![1]).toBeCloseTo(0.5)
    expect(huge.calls.length).toBeLessThanOrEqual(6)
  })

  it("falls back to JPEG when a PNG stays over 6MB", async () => {
    const d = deps({ width: 5000, height: 100 }, (t) => bytesUrl(t, t === "image/png" ? 7e6 : 1e6))
    const r = await prepareImage("data:image/png;base64,AAAA", "image/png", d)
    expect(d.calls.map((c) => c[0])).toEqual(["image/png", "image/jpeg"])
    expect(r.dataUrl.startsWith("data:image/jpeg")).toBe(true)
  })

  it("exports the limit", () => {
    expect(MAX_SIDE).toBe(4096)
    vi.fn()
  })
})
