import { toast } from "sonner"

export function canRegisterServiceWorker(isDev: boolean, nav: { serviceWorker?: unknown }) {
  return !isDev && "serviceWorker" in nav
}

let offlineAnnounced = false

export function notifyOfflineReady() {
  if (offlineAnnounced) return
  offlineAnnounced = true
  toast("Ready to work offline")
}

export function notifyUpdateAvailable(reload: () => void) {
  toast("New version available", {
    duration: Infinity,
    action: { label: "Reload", onClick: reload },
  })
}
