import { createRng } from '@/core/rng'
import { actOn, arrive, shut, type Action, type Form, type State } from './rules'
import { GARDENS, type Garden } from './story'

/** What the garden and the page without a world share: who grows where, and what the keeper shows first. */

/** What grows on the terraces of this tale, each another garden. */
export function gardensOf(seed: number, count: number): Garden[] {
  return createRng(seed).fork('gardens').shuffle([...GARDENS]).slice(0, count)
}

/** What the keeper does before stepping aside: one stroke with nothing open, what it shows, and one gate alone. */
export function shown({ lesson, siphons }: Form): Action[] {
  const free = lesson.pipe.findIndex((row) => row[0])
  const alone: Action[] = siphons && lesson.siphon
    ? [{ do: 'join', ...lesson.siphon, on: true }]
    : [{ do: 'mark', what: 'seeps', pool: lesson.own.indexOf(-1) }, { do: 'mark', what: 'wells', pool: lesson.own.indexOf(1) }]
  return [{ do: 'stroke', gates: shut(lesson.gates) }, ...alone, { do: 'stroke', gates: [2, 0] }, { do: 'pipe', pool: free, gate: 0, on: true }]
}

/** The practice terrace as the keeper leaves it. */
export function demonstration(form: Form): State {
  return shown(form).reduce((s, a) => actOn([form.lesson], s, a, 0), arrive([form.lesson]))
}
