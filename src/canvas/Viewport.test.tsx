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
})
