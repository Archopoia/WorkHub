/**
 * How quests choose. Sets of places, their order, springs: every choice lists its reasons, the most
 * important first, as numbers of which less is better. What is still equal stays in the order it came.
 * Nothing is left to chance, so whoever works out a quest or a map again gets the same one.
 */
export function least<T>(items: Iterable<T>, reasons: (item: T) => readonly number[]): T[] {
  let best: T[] = []
  let mark: readonly number[] = []
  for (const item of items) {
    const now = reasons(item)
    const d = best.length === 0 ? -1 : compare(now, mark)
    if (d < 0) {
      best = [item]
      mark = now
    } else if (d === 0) best.push(item)
  }
  return best
}

/** The first difference decides. */
function compare(a: readonly number[], b: readonly number[]): number {
  for (const [i, x] of a.entries()) {
    const d = x - (b[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}
