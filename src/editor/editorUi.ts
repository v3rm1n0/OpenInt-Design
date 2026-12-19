import { create } from "zustand"

const SNAP_KEY = "editor.snap"

function readSnap(): boolean {
  try {
    return sessionStorage.getItem(SNAP_KEY) !== "0"
  } catch {
    return true
  }
}

interface EditorUi {
  snap: boolean
  setSnap: (snap: boolean) => void
  /** Incremented to ask the Inspector to expand and focus its label field. */
  focusLabel: number
  requestLabelFocus: () => void
  /** Mobile: whether the floor plan panel occupies the inspector slot. */
  planOpen: boolean
  setPlanOpen: (open: boolean) => void
  view: "2d" | "3d"
  setView: (view: "2d" | "3d") => void
}

export const useEditorUi = create<EditorUi>()((set) => ({
  snap: readSnap(),
  setSnap: (snap) => {
    try {
      sessionStorage.setItem(SNAP_KEY, snap ? "1" : "0")
    } catch {
      // storage unavailable: the choice just won't persist
    }
    set({ snap })
  },
  focusLabel: 0,
  requestLabelFocus: () => set((s) => ({ focusLabel: s.focusLabel + 1 })),
  planOpen: false,
  setPlanOpen: (planOpen) => set({ planOpen }),
  view: "2d",
  setView: (view) => set({ view }),
}))
