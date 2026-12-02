import { create } from "zustand"

interface EditorUi {
  /** Incremented to ask the Inspector to expand and focus its label field. */
  focusLabel: number
  requestLabelFocus: () => void
  /** Mobile: whether the floor plan panel occupies the inspector slot. */
  planOpen: boolean
  setPlanOpen: (open: boolean) => void
}

export const useEditorUi = create<EditorUi>()((set) => ({
  focusLabel: 0,
  requestLabelFocus: () => set((s) => ({ focusLabel: s.focusLabel + 1 })),
  planOpen: false,
  setPlanOpen: (planOpen) => set({ planOpen }),
}))
