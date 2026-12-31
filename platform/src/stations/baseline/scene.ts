import type { Form } from './rules'

/** What the landscape and the page without a world share: which of the six animals plays which part. */

/** The parts, as indices of animals (src/game/herd/beast.ts). */
export interface Cast {
  /** Sleeps behind the traveller's back, yawns, and follows. */
  pillow: number
  /** Walks into the traveller with a kettle over its eyes, or later on with a jar. The practice. */
  nose: number
  /** Pull at one rope of the great kettle with their teeth. */
  pair: readonly [number, number]
  /** Waits in the channel for the next drop, and rides out on the first water. */
  rider: number
  /** Has been sitting at the rug with a napkin round its neck for as long as anybody remembers. */
  guest: number
}

export function castOf({ parts }: Form): Cast {
  const [pillow, nose, left, right, rider, guest] = parts as [number, number, number, number, number, number]
  return { pillow, nose, pair: [left, right], rider, guest }
}

/** Who wears which jar, by its place in `Form.jars`. The guest never leaves the rug. */
export function wearersOf(form: Form): number[] {
  const { pair, rider, pillow } = castOf(form)
  return [...pair, rider, pillow].slice(0, form.jars.length)
}
