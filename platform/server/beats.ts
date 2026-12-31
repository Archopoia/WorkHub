/** When the mailbox saw a fingerprint, for the first and for the last time, in milliseconds. */
export interface Stamp {
  first: number
  last: number
}

/** Beats come twice a minute, so at most three in a row may be lost. */
const LONGEST_GAP = 120_000
/** Nobody does more than this for long. A record that was ready beforehand would arrive faster. */
const MOST_PER_SECOND = 4
/** The rest is left to lost connections. */
const ENOUGH = 0.9

/**
 * Whether a record grew while the mailbox was looking. `links` are the fingerprints of the record:
 * first the deal, then one after each action. An action counts as seen when it was done between two
 * beats that lie close together.
 *
 * Only a yes or a no leaves this file. How long somebody took, or how many beats were lost, is nobody's business.
 */
export function seenGrowing(links: readonly string[], stamps: ReadonlyMap<string, Stamp>): boolean {
  const actions = links.length - 1
  let seen = 0
  let before: { at: number; last: number } | null = null
  for (const [at, link] of links.entries()) {
    const stamp = stamps.get(link)
    if (!stamp) continue
    const done: number = before ? at - before.at : 0
    const gap: number = before ? stamp.first - before.last : 0
    if (gap <= LONGEST_GAP && done <= MOST_PER_SECOND * (gap / 1000 + 1)) seen += done
    before = { at, last: stamp.last }
  }
  return actions > 0 && seen >= ENOUGH * actions
}
