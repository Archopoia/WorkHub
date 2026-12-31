import { committed, FLOCK, type Evidence, type Reading, type RecordFlag } from '@/science/evidence'
import { leftEarly, round } from '../common'
import type { Form } from './dealing'
import { atBed, BEDS, bestSpread, chances, chosen, drawn, dropped, fit, inDoubt, isKnown, LAPSES, LOOKOUTS, overlap, standing, type Answer, type Evening, type Night } from './evening'
import { drawLevel, handLevel, mendLevel } from './observables'
import { tell, type Dropped, type End, type Seen, type Slip } from './telling'

/** Fewer answers than this say nothing about how somebody asks, unless they were enough. */
const LEAST_ANSWERS = 4
/** What is known has to speak clearly enough for some spreads to be better than an even one. */
const LEAST_GAP = 0.2
/** Seconds under which nobody can have walked to a nest, let alone listened. */
const RUSHED = 20
/** Evenings whose questions differ by less than this were asked by heart. */
const ALIKE = 0.15

const EVEN = BEDS.map(() => 1 / BEDS.length)

/** Turns the evenings of a visit into what was seen. `first` is the second at which its record begins. */
export function read(form: Form, nights: readonly Night[], first: number, over: boolean): Reading {
  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  const seen: Seen[] = []
  const fallen: Dropped[] = []
  const reading: Reading = { evidence, facts: [], flags: [], commitments: [], measures }

  nights.forEach((n, i) => {
    const e = form.evenings[i]
    if (!e) return
    readErrands(e, n).forEach((x) => {
      evidence.push({ observable: 'heliograph.hand', episode: form.evenings.length + fallen.length, level: handLevel(x), hits: x.brought === x.lacks ? 1 : 0, of: 1 })
      fallen.push(x)
    })
    const now = n.flock && look(form, e, n, n.flock)
    if (!now) return
    const more: Pick<Evidence, 'kept' | 'moments'> = { ...(e.kept ? { kept: true } : {}), ...(i === 0 ? { moments: ['first'] } : {}) }
    evidence.push(...now.evidence.map(({ ability, ...x }) => ({ ...x, episode: i, ...(ability ? more : {}) })))
    seen.push(now.seen)
    n.flock?.forEach((animals, bed) => animals > 0 && reading.commitments.push(committed(animals, bed === e.right)))
    for (const [name, value] of Object.entries(now.measures)) measures[`evening${i + 1}.${name}`] = round(value)
  })

  reading.facts = tell(seen, fallen)
  reading.flags = flagsOf(form, nights, first, over)
  return reading
}

type Entry = Pick<Evidence, 'observable' | 'level' | 'hits' | 'of'> & { ability: boolean }

/** What an evening says, or null when too little was asked for it to say anything. */
function look(form: Form, e: Evening, n: Night, flock: readonly number[]): { evidence: Entry[]; seen: Seen; measures: Record<string, number> } | null {
  const shares = chances(e, n)
  const known = isKnown(shares)
  if (n.answers.length < LEAST_ANSWERS && !known) return null
  const asks = n.answers.filter((a) => a.bed !== null)
  const told = asks.filter((a) => a.told).length
  const slips = slipsOf(e, n, known)
  const best = bestSpread(shares, flock)
  const [even, most] = [fit(EVEN, shares), fit(best, shares)]
  const weighed = !known && most - even >= LEAST_GAP
  const evidence: Entry[] = [
    { observable: 'heliograph.draw', level: drawLevel(form.band, e.late), hits: round(2 * drawn(shares[e.right])), of: 2, ability: true },
    ...slips.map((x) => ({ observable: 'heliograph.mend', level: mendLevel(x.lapse), hits: x.mended ? 1 : 0, of: 1, ability: true })),
    ...(asks.length > 0 ? [{ observable: 'heliograph.tell', level: 1, hits: round(told / asks.length), of: 1, ability: false }] : []),
    ...(weighed ? [{ observable: 'heliograph.weigh', level: 1, hits: round(Math.max(0, (fit(flock, shares) - even) / (most - even))), of: 1, ability: true }] : []),
  ]
  const seen: Seen = {
    family: e.family,
    known,
    end: endOf(e, n, flock, known),
    lapses: slips,
    asked: asks.length,
    told,
    ...order(n.answers),
    herd: weighed ? { fitting: overlap(flock, best), of: FLOCK, beds: flock.filter((animals) => animals > 0).length } : null,
  }
  const again = asks.length - new Set(asks.map((a) => `${a.by}${a.bed}`)).size
  const measures = { shown: n.answers.length - asks.length, asked: asks.length - again, again, lampsLeft: n.lamps.reduce((a, b) => a + b, 0), animalsRight: flock[e.right] ?? 0, share: shares[e.right], seconds: (n.ended ?? n.began) - n.began }
  return { evidence, seen, measures }
}

/** Misunderstandings that showed themselves while there was still something to be done about them. */
function slipsOf(e: Evening, n: Night, known: boolean): Slip[] {
  return LAPSES.flatMap((lapse) => {
    const left = n.met[lapse]
    const mended = n.mended.includes(lapse)
    // With the last lamp nobody can ask again, and once the right bed is known nobody has to.
    if (left === undefined || (!mended && (known || left === 0))) return []
    const about = lapse === 'misheard' ? e.wrong && { matter: e.wrong.hangs, so: false } : e.finds.find((f) => f.lapse === lapse)
    return about ? [{ lapse, matter: about.matter, family: e.family, so: about.so, mended }] : []
  })
}

function endOf(e: Evening, n: Night, flock: readonly number[], known: boolean): End | null {
  const bed = chosen(flock)
  if (known) return bed !== e.right ? null : standing(e, n, bed) === 'settled' ? 'told' : 'left-over'
  const ropes = e.slept[bed].map((who) => n.ropes[who][bed])
  const asked = ropes.filter((rope) => rope !== 'none').length
  if (asked < ropes.length) return asked === 0 ? 'unasked' : 'half-asked'
  if (atBed(e, n, bed).some((i) => inDoubt(e, n, i))) return 'doubtful'
  return ropes.includes('sagging') ? 'sagging' : 'open'
}

/** Whether somebody was shown the guests before the first question to them, and whether somebody was asked without. */
function order(answers: readonly Answer[]): Pick<Seen, 'shownFirst' | 'askedBlind'> {
  const firsts = LOOKOUTS.map((who) => {
    const own = answers.filter((a) => a.by === who)
    return { ask: own.find((a) => a.bed !== null), blind: own[0]?.bed !== null }
  }).filter(({ ask }) => ask !== undefined)
  return { shownFirst: firsts.some(({ ask, blind }) => !blind && ask?.told), askedBlind: firsts.some(({ blind }) => blind) }
}

/** Dropped things about which it is settled whether they were handed up. One that still lies there when the record stops is not. */
function readErrands(e: Evening, n: Night): Dropped[] {
  return e.errands.flatMap(({ after, scene, lacks, calls }, i) => {
    if (n.answers.length < after || dropped(e, n) === i) return []
    return [{ scene, lacks, calls, brought: n.brought.includes(i) }]
  })
}

function flagsOf(form: Form, nights: readonly Night[], first: number, over: boolean): RecordFlag[] {
  const closed = nights.filter((n) => n.ended !== null)
  const all = form.evenings.length
  const flags: RecordFlag[] = over ? [] : [leftEarly(`Left after ${closed.length} of ${all} evenings.`, `Départ après ${closed.length} soir${closed.length > 1 ? 's' : ''} sur ${all}.`)]
  const quick = closed.filter((n) => (n.ended ?? 0) - Math.max(n.began, first) < RUSHED).length
  if (quick >= 2) flags.push({ id: 'too-fast', text: { en: `${quick} of ${all} evenings were closed within ${RUSHED} seconds.`, fr: `${quick} soirs sur ${all} se sont terminés en moins de ${RUSHED} secondes.` } })
  const straight = closed.filter((n, i) => wentStraight(form.evenings[i] as Evening, n)).length
  if (straight === all) flags.push({ id: 'known-answer', text: { en: 'On every evening only the two lookouts who knew the right bed were asked anything, and only about that bed.', fr: 'Chaque soir, seuls les deux guetteurs qui connaissaient le bon lit ont été interrogés, et seulement sur ce lit.' } })
  const recipes = closed.map((n) => recipe(n.answers))
  if (recipes.length === all && recipes.every((a, i) => recipes.slice(i + 1).every((b) => distance(a, b) < ALIKE))) flags.push({ id: 'unusual-pattern', text: { en: 'The same questions were asked in the same order on every evening, whatever was answered.', fr: 'Chaque soir, les mêmes questions ont été posées dans le même ordre, quelles que soient les réponses.' } })
  return flags
}

/** Nobody was handed a rope who has not slept in the right bed. Whoever merely finds it at the first try has mostly shown all three who wants to sleep. */
function wentStraight({ slept, right }: Evening, { answers }: Night): boolean {
  return answers.length > 0 && answers.every(({ by, bed }) => slept[right].includes(by) && (bed === null || bed === right))
}

/** The questions of an evening with lookouts and beds numbered as they first come up, so that two evenings can be compared. */
function recipe(answers: readonly Answer[]): string[] {
  const [who, bed]: [number[], number[]] = [[], []]
  const number = (list: number[], x: number): number => (list.includes(x) ? list.indexOf(x) : list.push(x) - 1)
  return answers.map((a) => `${number(who, a.by)}${a.bed === null ? 'shown' : number(bed, a.bed)}`)
}

/** Share of steps that have to be put in, left out or changed to turn one list into the other. */
function distance(a: readonly string[], b: readonly string[]): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  a.forEach((x, i) => {
    const next = [i + 1]
    b.forEach((y, j) => next.push(Math.min((row[j + 1] as number) + 1, (next[j] as number) + 1, (row[j] as number) + (x === y ? 0 : 1))))
    row = next
  })
  return (row[b.length] as number) / Math.max(1, a.length, b.length)
}
