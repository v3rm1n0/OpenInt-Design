import { THEME_STORAGE_KEY, resolveStoredTheme, syncThemeColor } from "./themeColor"

// Runs from the module entry before React renders, so the first paint already has the right theme without an inline script.
function readStored(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY)
  } catch {
    return null
  }
}

const theme = resolveStoredTheme(readStored(), window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false)
const root = document.documentElement
root.classList.remove("light", "dark")
root.classList.add(theme)
root.style.colorScheme = theme
syncThemeColor(theme)
