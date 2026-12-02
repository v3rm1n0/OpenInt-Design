import { toast } from "sonner"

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
