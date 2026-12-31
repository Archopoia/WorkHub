import { plural } from '@/i18n/text'
import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { leftEarly, round } from '../common'
import { KEPT, RUNG, type Ford, type Form } from './dealing'
import { alike, CAMPS, quality } from './elders'
import { isChoice, outlook, settled, wise } from './listening'
import type { FordLog } from './rules'
import { tell, type Seen } from './telling'

/** Pairs of things to be settled on a side before it counts as heard. All that three cups can settle at least. */
const HEARD = 3
/** Share of what could be hoped for from which on a proposal gives both sides most of it. */
const MOST = 0.7
/** Seconds within which nobody can have looked at four things, let alone thought about them. */
const RUSHED = 20

/** What one ford leaves, once something has been proposed there. */
interface Look {
  seen: Seen
  evidence: (Pick<Evidence, 'observable' | 'hits' | 'of'> & { ability: boolean })[]
  measures: Record<string, number>
  /** Proposed within seconds, before anybody had been asked. */
  rushed: boolean
  /** The best arrangement at the first proposal, with next to nothing to know it from. */
  known: boolean
}

function look(at: number, ford: Ford, log: FordLog): Look | null {
  const { first, end } = log
  if (!first) return null
  const told = log.shown.map((x, camp) => x.slice(0, first.told[camp]))
  const choices = told.map((x) => x.filter(isChoice).length)
  const pairs = Math.min(HEARD, ...CAMPS.map((camp) => settled(ford.wish, camp, told[camp] ?? [])))
  const fit = choices.includes(0) ? null : wise(outlook(ford.wish, told), first.halts)
  const asked = choices.reduce((a, b) => a + b, 0)
  const sat = end && log.meetings.some((m) => alike(m.halts, end) && m.stay.every(Boolean))
  return {
    seen: { at, ford, log, sat, heard: pairs === HEARD, fits: fit === null ? null : fit >= MOST },
    evidence: [
      ...(end ? [{ observable: 'treaty.share', hits: round(4 * quality(ford, end)), of: 4, ability: true }] : []),
      { observable: 'treaty.ask', hits: pairs, of: HEARD, ability: false },
      ...(fit === null ? [] : [{ observable: 'treaty.weigh', hits: round(3 * fit), of: 3, ability: true }]),
    ],
    measures: {
      asked,
      meetings: log.meetings.length,
      first: round(quality(ford, first.halts)),
      cups: log.cups,
      ...(end ? { share: round(quality(ford, end)), sat: sat ? 1 : 0 } : {}),
    },
    rushed: asked === 0 && first.t - (log.began ?? first.t) < RUSHED,
    known: asked < 2 && alike(first.halts, ford.best),
  }
}

/** Turns the fords of a visit into what was seen there. A ford where nothing was ever proposed leaves nothing. */
export function read(form: Form, logs: readonly FordLog[]): Reading {
  const reading: Reading = { evidence: [], facts: [], flags: [], commitments: [], measures: {} }
  const looks = form.fords.map((ford, episode) => {
    const log = logs[episode]
    const now = log ? look(episode, ford, log) : null
    if (!now) return null
    for (const { ability, ...x } of now.evidence) reading.evidence.push({ ...x, episode, level: RUNG[ford.kind], ...(ford.kind in KEPT ? { kept: true } : {}), ...(ability && episode === 0 ? { moments: ['first'] } : {}) })
    for (const [name, value] of Object.entries(now.measures)) reading.measures[`ford${episode + 1}.${name}`] = value
    return now
  }).filter((x) => x !== null)
  reading.facts = tell(looks.map((x) => x.seen))
  reading.flags = flagsOf(looks, logs.filter((x) => x.end).length, form.fords.length)
  return reading
}

function flagsOf(looks: readonly Look[], closed: number, all: number): RecordFlag[] {
  const flags: RecordFlag[] = []
  if (closed < all) flags.push(leftEarly(`Left after ${closed} of ${all} disputes.`, `Départ après ${closed} ${plural(closed, 'différend', 'différends', 'fr')} sur ${all}.`))
  if (looks.filter((x) => x.rushed).length >= 2) flags.push({ id: 'too-fast', text: { en: 'In two disputes or more, something was proposed within seconds, before anybody had been asked.', fr: 'Dans deux différends au moins, une proposition est venue en quelques secondes, avant toute question.' } })
  if (looks.filter((x) => x.known).length >= 2) flags.push({ id: 'known-answer', text: { en: 'In two disputes or more, the first proposal was already the best there is, after one question at most.', fr: 'Dans deux différends au moins, la première proposition était déjà la meilleure possible, après une question au plus.' } })
  return flags
}
