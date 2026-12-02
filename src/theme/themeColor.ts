export type ResolvedTheme = "light" | "dark"

export const THEME_STORAGE_KEY = "openint-theme"
export const THEME_COLOR: Record<ResolvedTheme, string> = { light: "#ffffff", dark: "#0a0a0a" }

/**
 * Points every theme-color meta at the resolved theme. The media-gated metas in index.html only follow the
 * system setting, and the browser uses the first one whose media matches, so all of them must change.
 */
export function syncThemeColor(theme: ResolvedTheme, doc: Document = document) {
  const metas = doc.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
  if (metas.length === 0) {
    const meta = doc.createElement("meta")
    meta.name = "theme-color"
    doc.head.appendChild(meta)
    meta.content = THEME_COLOR[theme]
    return
  }
  metas.forEach((m) => (m.content = THEME_COLOR[theme]))
}

/** Same resolution as next-themes: a stored "light"/"dark" wins, anything else follows the system. */
export function resolveStoredTheme(stored: string | null, prefersDark: boolean): ResolvedTheme {
  if (stored === "light" || stored === "dark") return stored
  return prefersDark ? "dark" : "light"
}
