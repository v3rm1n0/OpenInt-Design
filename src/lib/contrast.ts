import { safeColor } from "./safeColor"

/** Text colour that stays readable on the given fill: white on dark, near-black on light. */
export function labelColorFor(fill: string): "#fff" | "#111" {
  let hex = safeColor(fill).slice(1)
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join("")
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.179 ? "#111" : "#fff"
}
