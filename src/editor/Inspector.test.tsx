import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import type { Project, Unit } from "@/model/types"
import { useProject } from "@/store/projectStore"
import { useEditorUi } from "./editorUi"
import { Inspector } from "./Inspector"

const base = (unit: Unit = "cm"): Project => ({
  version: 1,
  id: "p",
  name: "P",
  unit,
  walls: [{ id: "w1", a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10, color: "#999999", height: 250 }],
  openings: [{ id: "d1", wallId: "w1", offset: 50, width: 90, kind: "door", color: "#a0724a" }],
  objects: [{ id: "o1", kind: "block", x: 500, y: 500, w: 100, h: 60, rotation: 0, color: "#cccccc" }],
})
const s = () => useProject.getState()
const load = (unit: Unit = "cm") => act(() => s().load(base(unit)))
const select = (...ids: string[]) => act(() => s().select(ids))
const wall = () => s().project!.walls[0]
const type = async (label: string, text: string) => {
  const el = screen.getByLabelText(label)
  await userEvent.clear(el)
  if (text) await userEvent.type(el, text)
  await userEvent.tab()
  return el
}

beforeEach(() => load())

describe("Inspector default placeholders", () => {
  it("shows the default wall height as placeholder when unset", () => {
    act(() => s().load({ ...base("m"), walls: [{ ...base("m").walls[0], height: undefined }] }))
    render(<Inspector />)
    select("w1")
    expect(screen.getByLabelText("Height")).toHaveAttribute("placeholder", "2.50 m")
  })
})

describe("Inspector wall", () => {
  it("shows the length formatted in the project unit", () => {
    load("m")
    render(<Inspector />)
    select("w1")
    expect(screen.getByLabelText("Length")).toHaveValue("3.00 m")
  })

  it("parses thickness in the project unit and stores cm", async () => {
    load("m")
    render(<Inspector />)
    select("w1")
    await type("Thickness", "0.2")
    expect(wall().thickness).toBe(20)
  })

  it("keeps the previous value and flags invalid input", async () => {
    render(<Inspector />)
    select("w1")
    const el = await type("Thickness", "abc")
    expect(wall().thickness).toBe(10)
    expect(el).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByRole("alert")).toBeInTheDocument()
    await type("Thickness", "-5")
    expect(wall().thickness).toBe(10)
    await type("Thickness", "0")
    expect(wall().thickness).toBe(10)
    await type("Thickness", "12")
    expect(wall().thickness).toBe(12)
    expect(screen.getByLabelText("Thickness")).not.toHaveAttribute("aria-invalid", "true")
  })

  it("accepts an explicit unit suffix", async () => {
    render(<Inspector />)
    select("w1")
    await type("Thickness", "0.2 m")
    expect(wall().thickness).toBe(20)
  })

  it("clearing the optional height stores undefined", async () => {
    render(<Inspector />)
    select("w1")
    await type("Height", "")
    expect(wall().height).toBeUndefined()
    await type("Height", "270")
    expect(wall().height).toBe(270)
  })

  it("rejects a zero-length edit", async () => {
    render(<Inspector />)
    select("w1")
    const el = await type("Length", "0")
    expect(wall().b.x).toBe(300)
    expect(el).toHaveAttribute("aria-invalid", "true")
    await type("Length", "4 m")
    expect(wall().b.x).toBe(400)
  })

  it("changes color with one history step and edits the label", async () => {
    render(<Inspector />)
    select("w1")
    const before = s().past.length
    await userEvent.click(screen.getByRole("button", { name: "Color #dc2626" }))
    expect(wall().color).toBe("#dc2626")
    expect(s().past.length).toBe(before + 1)
    await type("Label", "North")
    expect(wall().label).toBe("North")
    await type("Label", "")
    expect(wall().label).toBeUndefined()
  })

  it("native color input commits once on change", () => {
    render(<Inspector />)
    select("w1")
    const before = s().past.length
    fireEvent.change(screen.getByLabelText("Custom color"), { target: { value: "#123456" } })
    expect(wall().color).toBe("#123456")
    expect(s().past.length).toBe(before + 1)
  })

  it("delete removes the wall and its openings", async () => {
    render(<Inspector />)
    select("w1")
    await userEvent.click(screen.getByRole("button", { name: "Delete selection" }))
    expect(s().project!.walls).toHaveLength(0)
    expect(s().project!.openings).toHaveLength(0)
  })

  it("duplicate adds a wall and selects it", async () => {
    render(<Inspector />)
    select("w1")
    await userEvent.click(screen.getByRole("button", { name: "Duplicate" }))
    expect(s().project!.walls).toHaveLength(2)
    expect(s().selection).toEqual([s().project!.walls[1].id])
  })

  it("shows room area for a wall of a closed room", () => {
    act(() =>
      s().load({
        ...base(),
        openings: [],
        walls: [
          { id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 10, color: "#999" },
          { id: "w2", a: { x: 400, y: 0 }, b: { x: 400, y: 300 }, thickness: 10, color: "#999" },
          { id: "w3", a: { x: 400, y: 300 }, b: { x: 0, y: 300 }, thickness: 10, color: "#999" },
          { id: "w4", a: { x: 0, y: 300 }, b: { x: 0, y: 0 }, thickness: 10, color: "#999" },
        ],
      }),
    )
    render(<Inspector />)
    select("w1")
    expect(screen.getByText(/12\.00 m²/)).toBeInTheDocument()
  })
})

describe("Inspector field behaviour", () => {
  it("Enter commits and Escape reverts", async () => {
    render(<Inspector />)
    select("w1")
    const el = screen.getByLabelText("Thickness")
    await userEvent.clear(el)
    await userEvent.type(el, "14{Enter}")
    expect(wall().thickness).toBe(14)
    await userEvent.clear(el)
    await userEvent.type(el, "99{Escape}")
    expect(el).toHaveValue("14 cm")
    await userEvent.tab()
    expect(wall().thickness).toBe(14)
  })

  it("parses ft-in input", async () => {
    load("ft-in")
    render(<Inspector />)
    select("w1")
    await type("Thickness", `3'3"`)
    expect(wall().thickness).toBeCloseTo(99.06)
  })

  it("resets pending text when the unit changes", async () => {
    render(<Inspector />)
    select("w1")
    const el = screen.getByLabelText("Thickness")
    await userEvent.clear(el)
    await userEvent.type(el, "55")
    act(() => s().setUnit("m"))
    expect(el).toHaveValue("0.10 m")
    await userEvent.tab()
    expect(wall().thickness).toBe(10)
  })

  it("rejects NaN, Infinity and huge values", async () => {
    render(<Inspector />)
    select("w1")
    for (const t of ["NaN", "Infinity", "1e999"]) {
      await type("Thickness", t)
      expect(wall().thickness).toBe(10)
    }
    const el = await type("Thickness", "9".repeat(400))
    expect(wall().thickness).toBe(10)
    expect(screen.getByRole("alert")).toHaveTextContent(/too large/i)
    expect(el).toHaveAttribute("aria-invalid", "true")
  })

  it("blur after a selection change does not commit to the new item", async () => {
    act(() => s().addWall({ x: 0, y: 500 }, { x: 300, y: 500 }))
    const w2 = s().project!.walls[1].id
    render(<Inspector />)
    select("w1")
    const el = screen.getByLabelText("Thickness")
    await userEvent.clear(el)
    await userEvent.type(el, "55")
    select(w2)
    act(() => (document.activeElement as HTMLElement | null)?.blur())
    expect(s().project!.walls[1].thickness).toBe(10)
    expect(screen.getByLabelText("Thickness")).toHaveValue("10 cm")
  })

  it("hints to move openings when a length change would overlap them", async () => {
    act(() => {
      s().addOpening({ id: "d2", wallId: "w1", offset: 200, width: 90, kind: "door", color: "#fff" })
    })
    render(<Inspector />)
    select("w1")
    await type("Length", "150")
    expect(wall().b.x).toBe(300)
    expect(screen.getByRole("alert")).toHaveTextContent("Move or remove openings first")
  })
})

describe("Inspector opening", () => {
  it("switching to window sets default sill height once, no duplicate button", async () => {
    render(<Inspector />)
    select("d1")
    await userEvent.click(screen.getByRole("button", { name: "Window" }))
    expect(s().project!.openings[0]).toMatchObject({ kind: "window", sillHeight: 90 })
    expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull()
  })

  it("shows the effective sill as placeholder per kind", async () => {
    render(<Inspector />)
    select("d1")
    expect(screen.getByLabelText("Sill height")).toHaveAttribute("placeholder", "0 cm")
    await userEvent.click(screen.getByRole("button", { name: "Window" }))
    await userEvent.clear(screen.getByLabelText("Sill height"))
    await userEvent.tab()
    expect(screen.getByLabelText("Sill height")).toHaveAttribute("placeholder", "90 cm")
  })

  it("clamps width to the wall and edits offset", async () => {
    render(<Inspector />)
    select("d1")
    await type("Width", "500")
    expect(s().project!.openings[0]).toMatchObject({ width: 300, offset: 0 })
    await type("Width", "100")
    await type("Offset from start", "120")
    expect(s().project!.openings[0].offset).toBe(120)
  })

  it("rejects an offset that overlaps another opening", async () => {
    act(() => s().addOpening({ id: "d2", wallId: "w1", offset: 200, width: 80, kind: "door", color: "#fff" }))
    render(<Inspector />)
    select("d1")
    const el = await type("Offset from start", "190")
    expect(s().project!.openings.find((o) => o.id === "d1")!.offset).toBe(50)
    expect(el).toHaveAttribute("aria-invalid", "true")
  })
})

describe("Inspector object", () => {
  it("edits width, length, rotation and height", async () => {
    render(<Inspector />)
    select("o1")
    await type("Width", "120")
    await type("Length", "80")
    await type("Rotation", "370")
    await type("Height", "45")
    expect(s().project!.objects[0]).toMatchObject({ w: 120, h: 80, rotation: 10, height: 45 })
  })
  it("circle uses a diameter", async () => {
    act(() => s().addObject({ id: "c1", kind: "circle", x: 0, y: 0, w: 60, h: 60, rotation: 0, color: "#fff" }))
    render(<Inspector />)
    select("c1")
    await type("Diameter", "90")
    expect(s().project!.objects[1]).toMatchObject({ w: 90, h: 90 })
  })
  it("rejects a non-numeric rotation", async () => {
    render(<Inspector />)
    select("o1")
    await type("Rotation", "abc")
    expect(s().project!.objects[0].rotation).toBe(0)
  })
})

describe("Inspector selection states", () => {
  it("multi selection shows count, bulk color, delete and duplicate only", async () => {
    render(<Inspector />)
    select("w1", "o1")
    expect(screen.getByText("2 selected")).toBeInTheDocument()
    expect(screen.queryByLabelText("Thickness")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Color #2563eb" }))
    expect(wall().color).toBe("#2563eb")
    expect(s().project!.objects[0].color).toBe("#2563eb")
    await userEvent.click(screen.getByRole("button", { name: "Delete selection" }))
    expect(s().project!.walls).toHaveLength(0)
    expect(s().project!.objects).toHaveLength(0)
  })

  it("shows a project summary when nothing is selected", () => {
    render(<Inspector />)
    expect(screen.getByText(/1 wall/)).toBeInTheDocument()
    expect(screen.getByText(/1 object/)).toBeInTheDocument()
  })

  it("collapses and expands the sheet", async () => {
    render(<Inspector />)
    select("w1")
    const toggle = screen.getByRole("button", { name: /collapse|expand/i })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
  })

  it("focusLabel request expands and focuses the label field", () => {
    render(<Inspector />)
    select("w1")
    act(() => useEditorUi.getState().requestLabelFocus())
    expect(screen.getByLabelText("Label")).toHaveFocus()
  })
})
