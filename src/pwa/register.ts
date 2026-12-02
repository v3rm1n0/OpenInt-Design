import { registerSW } from "virtual:pwa-register"
import { notifyOfflineReady, notifyUpdateAvailable } from "./updates"

export function registerServiceWorker() {
  if (import.meta.env.DEV || !("serviceWorker" in navigator)) return
  const update = registerSW({
    onOfflineReady: notifyOfflineReady,
    onNeedRefresh: () => notifyUpdateAvailable(() => void update(true)),
  })
}
