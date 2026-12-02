import { registerSW } from "virtual:pwa-register"
import { canRegisterServiceWorker, notifyOfflineReady, notifyUpdateAvailable } from "./updates"

export function registerServiceWorker() {
  if (!canRegisterServiceWorker(import.meta.env.DEV, navigator)) return
  const update = registerSW({
    onOfflineReady: notifyOfflineReady,
    onNeedRefresh: () => notifyUpdateAvailable(() => void update(true)),
  })
}
