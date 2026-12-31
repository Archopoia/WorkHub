/**
 * How far luck alone could carry the same person: the Wilson score interval around a share.
 * It stays inside 0 and 1 and behaves well for the small counts a single place gives.
 *
 * It answers "what if this person had met a few other cases in this place on this day". Another
 * place or another day can differ more, and every page that shows the interval says so.
 */
export function wilson(hits: number, of: number, z = 1.96): { low: number; high: number } {
  if (of <= 0) return { low: 0, high: 1 }
  const p = hits / of
  const zz = (z * z) / of
  const middle = (p + zz / 2) / (1 + zz)
  const half = (z * Math.sqrt((p * (1 - p)) / of + zz / (4 * of))) / (1 + zz)
  return { low: Math.max(0, middle - half), high: Math.min(1, middle + half) }
}
