import { beforeEach, describe, expect, it, vi } from "vitest"

const toast = vi.fn()
vi.mock("sonner", () => ({ toast }))

describe("pwa update toasts", () => {
  beforeEach(() => {
    toast.mockClear()
    vi.resetModules()
  })

  it("announces offline readiness only once", async () => {
    const { notifyOfflineReady } = await import("./updates")
    notifyOfflineReady()
    notifyOfflineReady()
    expect(toast).toHaveBeenCalledTimes(1)
    expect(toast).toHaveBeenCalledWith("Ready to work offline")
  })

  it("offers a reload action that calls the reload callback", async () => {
    const { notifyUpdateAvailable } = await import("./updates")
    const reload = vi.fn()
    notifyUpdateAvailable(reload)
    const opts = toast.mock.calls[0][1]
    expect(toast.mock.calls[0][0]).toBe("New version available")
    expect(opts.duration).toBe(Infinity)
    expect(opts.action.label).toBe("Reload")
    opts.action.onClick()
    expect(reload).toHaveBeenCalled()
  })

  it("only registers outside dev and where service workers exist", async () => {
    const { canRegisterServiceWorker } = await import("./updates")
    expect(canRegisterServiceWorker(false, { serviceWorker: {} })).toBe(true)
    expect(canRegisterServiceWorker(true, { serviceWorker: {} })).toBe(false)
    expect(canRegisterServiceWorker(false, {})).toBe(false)
  })

  it("flushes saves before triggering the update, even if the flush fails", async () => {
    const { reloadAfterFlush } = await import("./updates")
    const order: string[] = []
    await reloadAfterFlush(async () => void order.push("flush"), () => order.push("update"))
    expect(order).toEqual(["flush", "update"])
    await expect(reloadAfterFlush(() => Promise.reject(new Error("x")), () => order.push("update2"))).rejects.toThrow()
    expect(order).toContain("update2")
  })
})
