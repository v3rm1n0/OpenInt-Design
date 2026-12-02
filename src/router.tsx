import { useSyncExternalStore } from "react"

export type Route =
  | { name: "home" }
  | { name: "edit"; id: string }
  | { name: "present"; id: string }
  | { name: "notFound" }

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/"
  if (path === "/") return { name: "home" }
  const m = /^\/p\/([^/]+)\/(edit|present)$/.exec(path)
  if (m) {
    try {
      return { name: m[2] as "edit" | "present", id: decodeURIComponent(m[1]) }
    } catch {
      return { name: "notFound" }
    }
  }
  return { name: "notFound" }
}

export function navigate(path: string) {
  window.location.hash = path
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb)
  return () => window.removeEventListener("hashchange", cb)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return parseRoute(hash)
}
