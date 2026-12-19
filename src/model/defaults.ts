import type { Opening } from "./types"

/** German standard heights in cm, used when an element has no explicit value. */
export const DEFAULTS = { wall: 250, door: 201, walkway: 201, windowSill: 90, windowHeight: 135, object: 75 } as const

export const openingSill = (o: Opening): number => (o.kind === "window" ? (o.sillHeight ?? DEFAULTS.windowSill) : 0)

export const openingHeight = (o: Opening): number => o.height ?? (o.kind === "window" ? DEFAULTS.windowHeight : DEFAULTS.door)
