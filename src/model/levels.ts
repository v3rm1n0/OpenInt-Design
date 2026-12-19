import { DEFAULTS } from "./defaults"
import type { Project } from "./types"

export const MAX_LEVELS = 10

export const levelCount = (p: Project): number => Math.max(1, p.levels ?? 1)

export const levelOf = (e: { level?: number }): number => e.level ?? 0

export const levelName = (n: number): string => (n === 0 ? "Ground" : `Level ${n}`)

/** The project reduced to one storey, so tools and views can keep working on flat lists. */
export function projectAtLevel(p: Project, n: number): Project {
  if (levelCount(p) === 1) return p
  const walls = p.walls.filter((w) => levelOf(w) === n)
  const ids = new Set(walls.map((w) => w.id))
  return {
    ...p,
    walls,
    openings: p.openings.filter((o) => ids.has(o.wallId)),
    objects: p.objects.filter((o) => levelOf(o) === n),
  }
}

const storeyHeight = (p: Project, n: number): number =>
  Math.max(DEFAULTS.wall, ...p.walls.filter((w) => levelOf(w) === n).map((w) => w.height ?? DEFAULTS.wall))

/** Height in cm of a storey's floor above the ground: the sum of the storeys beneath it. */
export function levelElevation(p: Project, n: number): number {
  let y = 0
  for (let k = 0; k < n; k++) y += storeyHeight(p, k)
  return y
}

const shift = <T extends { level?: number }>(e: T): T => {
  const level = levelOf(e) - 1
  const { level: _drop, ...rest } = e
  return (level > 0 ? { ...rest, level } : rest) as T
}

/** Drops a storey with its contents; storeys above move down one. */
export function withoutLevel(p: Project, n: number): Project {
  if (levelCount(p) === 1) return p
  const gone = new Set(p.walls.filter((w) => levelOf(w) === n).map((w) => w.id))
  const above = <T extends { level?: number }>(e: T) => (levelOf(e) > n ? shift(e) : e)
  const count = levelCount(p) - 1
  const { levels: _levels, ...rest } = p
  return {
    ...rest,
    ...(count > 1 ? { levels: count } : {}),
    walls: p.walls.filter((w) => levelOf(w) !== n).map(above),
    openings: p.openings.filter((o) => !gone.has(o.wallId)),
    objects: p.objects.filter((o) => levelOf(o) !== n).map(above),
  }
}
