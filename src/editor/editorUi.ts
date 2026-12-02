import { create } from "zustand"

interface EditorUi {
  /** Incremented to ask the Inspector to expand and focus its label field. */
  focusLabel: number
  requestLabelFocus: () => void
}

export const useEditorUi = create<EditorUi>()((set) => ({
  focusLabel: 0,
  requestLabelFocus: () => set((s) => ({ focusLabel: s.focusLabel + 1 })),
}))
