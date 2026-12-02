export const HISTORY_LIMIT = 200

export function pushCapped<T>(past: T[], entry: T): T[] {
  const next = [...past, entry]
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next
}
