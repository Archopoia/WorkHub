import { createRng } from '@/core/rng'
import type { Band, Deal, Rules } from '../contract'
import { callUp, type CrewKind, type Law } from './crews'
import { act, begin, bestWays, over, type Action, type Crew, type Form, type State } from './pull'
import { readRecord } from './reading'
import { drawSong, LINES } from './song'

export * from './pull'

const PROGRAMME: Record<Band, readonly CrewKind[]> = {
  1: ['plain', 'plain', 'tempting', 'tempting'],
  2: ['plain', 'tempting', 'tempting', 'knotted'],
  3: ['tempting', 'tempting', 'knotted', 'knotted'],
}

/** The crews of a visit, in order. Knotted ones are kept for applications: free play has tempting ones in their place. */
export function programme({ band, free }: Pick<Deal, 'band' | 'free'>): CrewKind[] {
  return PROGRAMME[band].map((kind) => (free && kind === 'knotted' ? 'tempting' : kind))
}

/** The two sets of rules: everything counts together, or the weakest side alone. */
export function lawOf(family: number): Law {
  return family % 2 === 0 ? 'all' : 'least'
}

/** Knots between what a crew can bring in at best and the next prop, so that the queue always has something left to do. */
const LEFT: Record<Law, number> = { all: 2, least: 1 }

function deal({ seed, band, family, free }: Deal): Form {
  const rng = createRng(seed).fork('mast')
  const law = lawOf(family)
  const kinds = programme({ band, free })
  const { crews } = callUp(rng.fork('crews'), law, kinds)
  const song = drawSong(rng.fork('song'), law, band)
  // While crews were looked for, works were numbered after whoever likes them. Now they get their place along the arc.
  const place = rng.fork('works').shuffle([0, 1, 2, 3])
  const form: Form = { law, likes: [], can: [], crews: [] }
  const who: number[] = []
  crews.forEach(({ brings, fresh }, k) => {
    brings.forEach((row, i) => {
      if (fresh !== null && fresh !== i) return
      who[i] = form.can.length
      form.likes.push(place[i] as number)
      form.can.push(place.map((_, work) => row[place.indexOf(work)] as number))
    })
    form.crews.push({ kind: kinds[k] as CrewKind, who: [...who], rest: 0, lines: song.slice(LINES * k, LINES * (k + 1)) })
  })
  const rest = (crew: Crew): number => LINES * bestWays(form, crew).most + LEFT[law]
  return { ...form, crews: form.crews.map((crew) => ({ ...crew, rest: rest(crew) })) }
}

export const rules: Rules<Form, State, Action> = {
  deal,
  begin,
  act,
  over,
  progress: (form, s) => (over(form, s) ? 1 : (s.at + (s.phase === 'pull' ? 0.4 + (0.6 * s.line) / LINES : 0)) / form.crews.length),
  read: readRecord,
}
