import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { count, leftEarly, round } from '../common'
import type { Timed } from '../contract'
import { DOUBT_RUNG, FAMILY_RUNG } from './observables'
import { actOn, arrive, needs, shown, type Action, type Form, type Ledge, type LedgeLog, type State } from './road'
import { tell, type Seen } from './telling'

/** Something done on a ledge, and how things stood there just before. */
interface Step {
  ledge: number
  a: Action
  before: LedgeLog
}

function follow(form: Form, record: readonly Timed<Action>[]): { end: State; steps: Step[]; seconds: number[] } {
  let s = arrive(form)
  const steps: Step[] = []
  const seconds = form.ledges.map(() => 0)
  let since = record[0]?.t ?? 0
  for (const { t, a } of record) {
    const before = s.logs[s.at]
    if (before) {
      steps.push({ ledge: s.at, a, before })
      seconds[s.at] = (seconds[s.at] as number) + t - since
    }
    since = t
    s = actOn(s, a)
  }
  return { end: s, steps, seconds }
}

/** What stands on a ledge when it is read, place by place, and how it came to be there. */
function look(ledge: Ledge, log: LedgeLog, steps: readonly Step[]): Seen['places'] {
  return ledge.places.map((p, i) => {
    const here = steps.filter(({ a }) => 'place' in a && a.place === i)
    const lies = log.lies[i] ?? null
    const laid = lies === null ? undefined : here.findLast(({ a }) => a.do === 'leave')?.before
    const asked = log.brought[i]?.[0] ?? null
    const begun = here.find(({ a }) => a.do === 'bring')?.before ?? laid
    const needed = needs(ledge, i)
    return {
      kind: p.kind,
      doubt: p.doubt,
      lost: p.lost,
      needed,
      disguised: needed !== ledge.looks.includes(p.kind),
      lies: lies === null ? null : lies === p.bad ? 'there' : 'beside',
      early: laid !== undefined && !laid.greeted,
      blind: laid !== undefined && !shown(p, laid, i),
      told: begun !== undefined && (begun.heard[i] ?? 0) > 0,
      asked: asked === null ? null : asked === p.source ? 'source' : 'other',
      shown: shown(p, log, i),
      believed: lies === null ? null : lies === p.says ? 'teller' : lies === p.rival?.says ? 'rival' : null,
    }
  })
}

const FAST_SECONDS = 40
const FEW_STORIES = 3
/** By luck, five of six things nobody has shown lie at the bad one once in 56 visits. */
const TOO_LUCKY = 5

export function read(form: Form, record: readonly Timed<Action>[]): Reading {
  const { end, steps, seconds } = follow(form, record)
  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  const flags: RecordFlag[] = []
  const seen: Seen[] = []
  let rushed = 0
  let guessed = 0

  /** A ledge speaks if something lies there and somebody was done with it: they went on, or they hauled the rope. */
  const speaks = (k: number): boolean => {
    const log = end.logs[k] as LedgeLog
    return log.lies.some((at) => at !== null) && (end.called || (log.greeted && end.at !== k))
  }
  const first = steps.find(({ ledge, a }) => a.do === 'leave' && speaks(ledge))?.ledge

  form.ledges.forEach((ledge, k) => {
    if (!speaks(k)) return
    const log = end.logs[k] as LedgeLog
    const mine = steps.filter((x) => x.ledge === k)
    const places = look(ledge, log, mine)
    const left = places.filter((p) => p.lies !== null)
    const inDoubt = left.filter((p) => p.doubt !== null)
    const certain = left.filter((p) => p.shown)
    const early = first === k ? { moments: ['first' as const] } : {}
    seen.push({ lack: form.lack, places })

    evidence.push({ observable: 'herald.matters', episode: k, level: FAMILY_RUNG[ledge.family], hits: places.filter((p) => (p.lies !== null) === p.needed).length, of: places.length, ...early })
    for (const doubt of ['heard', 'quarrel', 'sure'] as const) {
      const { hits, of } = inDoubt.filter((p) => p.doubt === doubt).reduce((sum, p) => count(sum, p.asked === 'source'), { hits: 0, of: 0 })
      if (of > 0) evidence.push({ observable: 'herald.source', episode: k, level: DOUBT_RUNG[doubt], hits, of, ...(doubt === 'quarrel' ? { kept: true } : {}) })
    }
    if (certain.length > 0) evidence.push({ observable: 'herald.exact', episode: k, level: 1, hits: certain.filter((p) => p.lies === 'there').length, of: certain.length, ...early })

    const stories = log.heard.filter((n) => n > 0).length
    if ((seconds[k] as number) < FAST_SECONDS && stories < FEW_STORIES) rushed++
    guessed += inDoubt.filter((p) => p.needed && p.asked === null && p.lies === 'there').length
    const key = `ledge${k + 1}`
    measures[`${key}.lookedFirst`] = mine.find(({ a }) => a.do === 'leave')?.before.greeted ? 1 : 0
    measures[`${key}.tooMany`] = left.filter((p) => !p.needed).length
    measures[`${key}.missing`] = places.filter((p) => p.needed && p.lies === null).length
    measures[`${key}.settledNotLeft`] = places.filter((p) => p.asked === 'source' && p.lies === null).length
    measures[`${key}.again`] = log.heard.reduce((sum, n) => sum + Math.max(0, n - 1), 0)
    measures[`${key}.seconds`] = round(seconds[k] as number, 0)
  })

  const all = form.ledges.length
  const [ready, many] = [seen.length, seen.length > 1 ? 's' : '']
  if (!end.called) flags.push(leftEarly(`Left before the rope was hauled, with ${ready} of ${all} ledges ready.`, `Départ avant d’avoir tiré la corde, avec ${ready} corniche${many} prête${many} sur ${all}.`))
  if (rushed >= 2) {
    flags.push({
      id: 'too-fast',
      text: {
        en: `On ${rushed} of ${all} ledges fewer than ${FEW_STORIES} of 5 stories were heard, in less than ${FAST_SECONDS} seconds each time.`,
        fr: `Sur ${rushed} corniches parmi ${all}, moins de ${FEW_STORIES} histoires sur 5 ont été écoutées, chaque fois en moins de ${FAST_SECONDS} secondes.`,
      },
    })
  }
  if (guessed >= TOO_LUCKY) {
    flags.push({
      id: 'known-answer',
      text: {
        en: `At ${guessed} places known only from hearsay, things lay at the right spot although nobody had been asked to show it.`,
        fr: `À ${guessed} endroits connus seulement par ouï-dire, la chose se trouvait exactement où il fallait, sans que personne ait été amené pour le montrer.`,
      },
    })
  }
  return { evidence, facts: tell(seen), flags, commitments: [], measures }
}
