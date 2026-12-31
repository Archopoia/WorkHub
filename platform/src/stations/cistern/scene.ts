import { createRng } from '@/core/rng'
import { actOn, arrive, shut, type Action, type Form, type State, type Terrace } from './rules'
import { GARDENS, type Garden } from './story'

/** What the garden and the page without a world share: who grows where, and what the keeper shows first. */

/** What grows on the terraces of this tale, each another garden. */
export function gardensOf(seed: number, count: number): Garden[] {
  return createRng(seed).fork('gardens').shuffle([...GARDENS]).slice(0, count)
}

/** The three pools of the practice: `a` loses water by itself, `b` gains it, `c` does only what the first gate tells it. */
export function lessonPools({ own, siphon, pipe }: Terrace): { a: number; b: number; c: number } {
  return { a: siphon ? siphon.from : own.indexOf(-1), b: siphon ? siphon.to : own.indexOf(1), c: pipe.findIndex((row) => row[0]) }
}

/** What the keeper does before stepping aside: one stroke with nothing open, what it shows, one gate alone, and the beam that bars it. */
export function shown({ lesson, siphons }: Form): Action[] {
  const free = lesson.pipe.findIndex((row) => row[0])
  const alone: Action[] = siphons && lesson.siphon
    ? [{ do: 'join', ...lesson.siphon, on: true }]
    : [{ do: 'mark', what: 'seeps', pool: lesson.own.indexOf(-1) }, { do: 'mark', what: 'wells', pool: lesson.own.indexOf(1) }]
  return [{ do: 'stroke', gates: shut(lesson.gates) }, ...alone, { do: 'stroke', gates: [2, 0] }, { do: 'pipe', pool: free, gate: 0, on: true }, { do: 'latch', gate: 0, on: true }]
}

/** The practice terrace as the keeper leaves it. */
export function demonstration(form: Form): State {
  return shown(form).reduce((s, a) => actOn([form.lesson], s, a, 0), arrive([form.lesson]))
}
