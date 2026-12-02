import { useSyncExternalStore } from "react"

const QUERY = "(max-width: 767px)"

function subscribe(cb: () => void) {
  if (typeof window.matchMedia !== "function") return () => {}
  const mql = window.matchMedia(QUERY)
  mql.addEventListener("change", cb)
  return () => mql.removeEventListener("change", cb)
}

function getSnapshot() {
  return typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
