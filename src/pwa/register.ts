import { registerSW } from "virtual:pwa-register"
import { flushAutosave } from "@/store/projectStore"
import { canRegisterServiceWorker, notifyOfflineReady, notifyUpdateAvailable, reloadAfterFlush } from "./updates"

export function registerServiceWorker() {
  if (!canRegisterServiceWorker(import.meta.env.DEV, navigator)) return
  const update = registerSW({
    onOfflineReady: notifyOfflineReady,
    onNeedRefresh: () => notifyUpdateAvailable(() => void reloadAfterFlush(flushAutosave, () => void update(true))),
  })
}
