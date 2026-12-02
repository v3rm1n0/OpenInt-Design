import { useState } from "react"
import { fireEvent, render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { Viewport, type ViewportPointerEvent } from "./Viewport"
import type { Camera } from "./camera"

function Harness({
  onPointer,
  onCam,
  readOnly,
}: {
  onPointer: (e: ViewportPointerEvent) => boolean | void
  onCam: (c: Camera) => void
  readOnly?: boolean
}) {
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 })
  return (
    <Viewport
      camera={camera}
      readOnly={readOnly}
      onCamera={(c) => {
        onCam(c)
        setCamera(c)
      }}
      onPointer={onPointer}
    >
      <rect width="10" height="10" />
    </Viewport>
  )
}

const ptr = (id: number, x: number, y: number, type = "touch") => ({
  pointerId: id,
  clientX: x,
  clientY: y,
  pointerType: type,
  button: 0,
  isPrimary: id === 1,
})

describe("Viewport", () => {
  it("pinch with two pointers increases zoom and aborts the tool gesture", () => {
    const events: ViewportPointerEvent[] = []
    let cam: Camera = { x: 0, y: 0, zoom: 1 }
    const { container } = render(
      <Harness
        onPointer={(e) => {
          events.push(e)
          return true
        }}
        onCam={(c) => (cam = c)}
      />,
    )
    const svg = container.querySelector("svg")!
    fireEvent.pointerDown(svg, ptr(1, 100, 100))
    fireEvent.pointerDown(svg, ptr(2, 200, 100))
    fireEvent.pointerMove(svg, ptr(2, 300, 100))
    expect(cam.zoom).toBeGreaterThan(1)
    const last = events[events.length - 1]
    expect(last.type).toBe("up")
    expect(last.cancelled).toBe(true)
  })

  it("forwards a consumed one-pointer down and pans when unconsumed", () => {
    const onPointer = vi.fn<(e: ViewportPointerEvent) => boolean | void>(() => true)
    let cam: Camera = { x: 0, y: 0, zoom: 1 }
    const { container } = render(<Harness onPointer={onPointer} onCam={(c) => (cam = c)} />)
    const svg = container.querySelector("svg")!

    fireEvent.pointerDown(svg, ptr(1, 50, 50))
    fireEvent.pointerMove(svg, ptr(1, 80, 90))
    fireEvent.pointerUp(svg, ptr(1, 80, 90))
    expect(onPointer.mock.calls.map((c) => c[0].type)).toEqual(["down", "move", "up"])
    expect(onPointer.mock.calls[0][0].world).toEqual({ x: 50, y: 50 })
    expect(cam).toEqual({ x: 0, y: 0, zoom: 1 })

    onPointer.mockImplementation(() => false)
    onPointer.mockClear()
    fireEvent.pointerDown(svg, ptr(3, 50, 50))
    fireEvent.pointerMove(svg, ptr(3, 70, 60))
    fireEvent.pointerUp(svg, ptr(3, 70, 60))
    expect(onPointer.mock.calls.map((c) => c[0].type)).toEqual(["down"])
    expect(cam.x).toBeCloseTo(-20)
    expect(cam.y).toBeCloseTo(-10)
  })

  it("readOnly pans but never forwards to tools", () => {
    const onPointer = vi.fn()
    let cam: Camera = { x: 0, y: 0, zoom: 1 }
    const { container } = render(<Harness readOnly onPointer={onPointer} onCam={(c) => (cam = c)} />)
    const svg = container.querySelector("svg")!
    fireEvent.pointerDown(svg, ptr(1, 10, 10))
    fireEvent.pointerMove(svg, ptr(1, 30, 10))
    fireEvent.pointerUp(svg, ptr(1, 30, 10))
    expect(onPointer).not.toHaveBeenCalled()
    expect(cam.x).toBeCloseTo(-20)
  })

  it("wheel zooms at the cursor", () => {
    let cam: Camera = { x: 0, y: 0, zoom: 1 }
    const { container } = render(<Harness onPointer={() => {}} onCam={(c) => (cam = c)} />)
    fireEvent.wheel(container.querySelector("svg")!, { deltaY: -100, clientX: 100, clientY: 100 })
    expect(cam.zoom).toBeGreaterThan(1)
  })

  describe("stale pointers", () => {
    const setup = () => {
      const events: ViewportPointerEvent[] = []
      const utils = render(
        <Harness
          onPointer={(e) => {
            events.push(e)
            return true
          }}
          onCam={() => {}}
        />,
      )
      return { events, svg: utils.container.querySelector("svg")!, ...utils }
    }

    it("lostpointercapture ends the pointer so the next down reaches the tool", () => {
      const { events, svg } = setup()
      fireEvent.pointerDown(svg, ptr(1, 10, 10))
      fireEvent.lostPointerCapture(svg, ptr(1, 10, 10))
      expect(events.at(-1)).toMatchObject({ type: "up", cancelled: true })
      fireEvent.pointerDown(svg, ptr(2, 20, 20))
      expect(events.at(-1)).toMatchObject({ type: "down", pointerId: 2 })
    })

    it("pointercancel ends the pointer with cancelled", () => {
      const { events, svg } = setup()
      fireEvent.pointerDown(svg, ptr(1, 10, 10))
      fireEvent.pointerCancel(svg, ptr(1, 10, 10))
      expect(events.at(-1)).toMatchObject({ type: "up", cancelled: true })
      fireEvent.pointerDown(svg, ptr(2, 20, 20))
      expect(events.at(-1)).toMatchObject({ type: "down", pointerId: 2 })
    })

    it("window blur cancels in-progress gestures", () => {
      const { events, svg } = setup()
      fireEvent.pointerDown(svg, ptr(1, 10, 10))
      fireEvent.blur(window)
      expect(events.at(-1)).toMatchObject({ type: "up", cancelled: true })
      fireEvent.pointerDown(svg, ptr(2, 20, 20))
      expect(events.at(-1)).toMatchObject({ type: "down", pointerId: 2 })
    })

    it("unmount mid-gesture cancels the tool gesture", () => {
      const { events, svg, unmount } = setup()
      fireEvent.pointerDown(svg, ptr(1, 10, 10))
      unmount()
      expect(events.at(-1)).toMatchObject({ type: "up", cancelled: true })
    })

    it("pinch-start cancel passes a copy of the position", () => {
      const { events, svg } = setup()
      fireEvent.pointerDown(svg, ptr(1, 10, 10))
      fireEvent.pointerDown(svg, ptr(2, 50, 10))
      const up = events.at(-1)!
      fireEvent.pointerMove(svg, ptr(1, 0, 0))
      expect(up.screen).toEqual({ x: 10, y: 10 })
    })
  })

  it("middle and right mouse buttons pan without reaching the tool", () => {
    for (const button of [1, 2]) {
      const onPointer = vi.fn(() => true)
      let cam: Camera = { x: 0, y: 0, zoom: 1 }
      const { container, unmount } = render(<Harness onPointer={onPointer} onCam={(c) => (cam = c)} />)
      const svg = container.querySelector("svg")!
      const m = { ...ptr(1, 10, 10, "mouse"), button }
      fireEvent.pointerDown(svg, m)
      fireEvent.pointerMove(svg, { ...m, clientX: 40 })
      fireEvent.pointerUp(svg, { ...m, clientX: 40 })
      expect(onPointer).not.toHaveBeenCalled()
      expect(cam.x).toBeCloseTo(-30)
      unmount()
    }
  })

  it("a third finger does not break the pinch", () => {
    let cam: Camera = { x: 0, y: 0, zoom: 1 }
    const { container } = render(<Harness onPointer={() => true} onCam={(c) => (cam = c)} />)
    const svg = container.querySelector("svg")!
    fireEvent.pointerDown(svg, ptr(1, 100, 100))
    fireEvent.pointerDown(svg, ptr(2, 200, 100))
    fireEvent.pointerDown(svg, ptr(3, 400, 400))
    fireEvent.pointerMove(svg, ptr(3, 420, 420))
    expect(cam.zoom).toBe(1)
    fireEvent.pointerMove(svg, ptr(2, 300, 100))
    expect(cam.zoom).toBeGreaterThan(1)
    const z = cam.zoom
    fireEvent.pointerUp(svg, ptr(3, 420, 420))
    fireEvent.pointerMove(svg, ptr(2, 400, 100))
    expect(cam.zoom).toBeGreaterThan(z)
    expect(Number.isFinite(cam.x)).toBe(true)
  })

  it("wheel honours deltaMode lines", () => {
    const zooms: number[] = []
    const { container } = render(<Harness onPointer={() => {}} onCam={(c) => zooms.push(c.zoom)} />)
    const svg = container.querySelector("svg")!
    fireEvent.wheel(svg, { deltaY: -3, deltaMode: 0 })
    fireEvent.wheel(svg, { deltaY: -3, deltaMode: 1 })
    expect(zooms[1]).toBeGreaterThan(zooms[0] * 1.05)
  })
})
