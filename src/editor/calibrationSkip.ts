const KEY = "plan-calibration-skipped"
const memory = new Set<string>()

const read = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]")
  } catch {
    return []
  }
}

export const isCalibrationSkipped = (id: string) => memory.has(id) || read().includes(id)

export function skipCalibration(id: string) {
  memory.add(id)
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...new Set([...read(), id])]))
  } catch {
    // Memory fallback above still covers this page load.
  }
}
