import { useEffect, type ReactNode } from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import { THEME_STORAGE_KEY, syncThemeColor } from "./themeColor"

function ThemeColorSync() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    if (resolvedTheme === "light" || resolvedTheme === "dark") syncThemeColor(resolvedTheme)
  }, [resolvedTheme])
  return null
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
      // next-themes always renders its SSR bootstrap <script>; a JSON type keeps it an inert data block
      // (never executed, so the CSP holds and React does not warn). src/theme/init.ts does that job instead.
      scriptProps={{ type: "application/json" }}
    >
      <ThemeColorSync />
      {children}
    </NextThemesProvider>
  )
}
