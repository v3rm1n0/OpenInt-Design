import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { Background } from "@/model/types"
import { BackgroundView } from "./BackgroundView"

afterEach(() => vi.unstubAllGlobals())

const bg: Background = { image: "data:image/png;base64,QQ", pxPerCm: 2, x: 10, y: 20, opacity: 0.4, locked: true }

describe("BackgroundView", () => {
  it("draws the image at world size, with its opacity, ignoring pointer events", async () => {
    class Img {
      naturalWidth = 400
      naturalHeight = 200
      onload?: () => void
      set src(_: string) {
        setTimeout(() => this.onload?.())
      }
    }
    vi.stubGlobal("Image", Img)
    render(<svg><BackgroundView background={bg} /></svg>)
    const el = await screen.findByTestId("background")
    expect(el).toHaveAttribute("x", "10")
    expect(el).toHaveAttribute("y", "20")
    expect(el).toHaveAttribute("width", "200")
    expect(el).toHaveAttribute("height", "100")
    expect(el).toHaveAttribute("opacity", "0.4")
    expect(el).toHaveAttribute("pointer-events", "none")
  })
})
