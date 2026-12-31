import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { phi } from '@/science/gaussian'
import { leftEarly, round } from '../common'
import { add, EPISODES, episodeOf, hitsOf, QUARTER, ROW, tally, type Load, type Row, type Tally } from './loads'
import type { Form, State } from './rules'
import { tell, type Seen } from './telling'

/** More lamps than this in a quarter of a row, and somebody lit whatever came. */
const BRIGHT = 22
/** With more pauses than this in one row it is no longer the same task. */
const MOST_RESTS = 6
/** Look-alikes and the new rule need at least this many loads that call for a lamp, or a single one decides everything. */
const LEAST = 3
/** Loads told in words are levels of their own, so that nobody mistakes reading for looking. */
const IN_WORDS = 2

const ROWS: readonly Row[] = [0, 1]
const QUARTERS = [0, 1, 2, 3]

/** What stands in the way of counting a quarter of a row, or nothing. */
type Quarter = 'counts' | 'ahead' | 'dark' | 'bright'

function quarterOf(lit: readonly boolean[], q: number): Quarter {
  const lamps = lit.slice(q * QUARTER, (q + 1) * QUARTER)
  if (lamps.length < QUARTER) return 'ahead'
  const burning = lamps.filter(Boolean).length
  return burning === 0 ? 'dark' : burning > BRIGHT ? 'bright' : 'counts'
}

/** Where to cut a normal distribution so that this share lies below. */
function probit(share: number): number {
  let low = -8
  let high = 8
  for (let i = 0; i < 48; i++) {
    const middle = (low + high) / 2
    if (phi(middle) < share) low = middle
    else high = middle
  }
  return (low + high) / 2
}

/** How far apart the two sorts lie for somebody, and where they draw the line; half a load is added so that neither ever runs away. */
export function apart({ need, found, rest, wrong }: Tally): { d: number; c: number } {
  const hit = probit((found + 0.5) / (need + 1))
  const slip = probit((wrong + 0.5) / (rest + 1))
  return { d: round(hit - slip, 3), c: round(-(hit + slip) / 2, 3) }
}

function tallied(row: readonly Load[], lit: readonly boolean[], from = 0, to = ROW): Tally {
  const sum = tally()
  for (let i = from; i < to; i++) add(sum, row[i] as Load, lit[i] as boolean)
  return sum
}

/** Numbers for research: rows and quarters that were walked to their end. Never a skill, never told. */
function measuresOf(form: Form, s: State): Record<string, number> {
  const all: Record<string, number> = { slow: s.slow ? 1 : 0 }
  for (const row of ROWS) {
    const name = row === 0 ? 'outer' : 'inner'
    const loads = form.rows[row]
    const lit = s.lit[row]
    all[`${name}.rests`] = s.rests[row]
    if (lit.length === ROW) {
      const { d, c } = apart(tallied(loads, lit))
      all[`${name}.d`] = d
      all[`${name}.c`] = c
    }
    for (const q of QUARTERS) if (lit.length >= (q + 1) * QUARTER) all[`${name}.d${q + 1}`] = apart(tallied(loads, lit, q * QUARTER, (q + 1) * QUARTER)).d
  }
  return all
}

/** The loads that may speak: from quarters walked with some lamps lit and some not, in rows whose rule was clear. */
function counted(form: Form, s: State): Array<Seen & { episode: number }> {
  return ROWS.flatMap((row) => {
    if (s.rests[row] > MOST_RESTS || (row === 1 && s.turned !== true)) return []
    return form.rows[row].flatMap((load, i) => (quarterOf(s.lit[row], Math.floor(i / QUARTER)) === 'counts' ? [{ load, row, lit: s.lit[row][i] === true, episode: episodeOf(load, row, i) }] : []))
  })
}

function evidenceOf(form: Form, s: State, seen: ReturnType<typeof counted>): Evidence[] {
  return Array.from({ length: EPISODES }, (_, episode) => seen.filter((x) => x.episode === episode)).flatMap((mine, episode): Evidence[] => {
    const [first] = mine
    if (!first) return []
    const sum = tally()
    for (const { load, lit } of mine) add(sum, load, lit)
    const { row, load } = first
    if (sum.need < (load.counts === 'steady' ? 1 : LEAST)) return []
    return [{ observable: `watch.${load.counts}`, episode, level: row + 1 + (s.words[row] ? IN_WORDS : 0), hits: round(hitsOf(sum), 4), of: sum.need, ...(row === 1 && form.second === 'arch' ? { kept: true } : {}) }]
  })
}

const NAMES: Record<Row, { en: string; fr: string }> = { 0: { en: 'first', fr: 'premier' }, 1: { en: 'second', fr: 'second' } }

/** Remarks on the record, one of each sort at most. */
function remarks(s: State): RecordFlag[] {
  const flags: RecordFlag[] = []
  const past = s.lit[0].length + s.lit[1].length
  if (!s.crossed) flags.push(past < 2 * ROW ? leftEarly(`Left after ${past} of ${2 * ROW} animals.`, `Départ après ${past} ${past > 1 ? 'bêtes' : 'bête'} sur ${2 * ROW}.`) : leftEarly('Left at dawn, before the last step over the stone.', 'Départ à l’aube, avant le dernier pas sur la pierre.'))
  const quarters = ROWS.flatMap((row) => QUARTERS.map((q) => quarterOf(s.lit[row], q)))
  const all = quarters.length
  const dark = quarters.filter((q) => q === 'dark').length
  if (dark > 0) flags.push({ id: 'idle', text: { en: `No lamp was lit in ${dark} of the ${all} quarters of the two rows, so nothing is counted there.`, fr: `Aucune lampe n’a été allumée dans ${dark} des ${all} quarts des deux rangs : rien n’y est compté.` } })
  const bright = quarters.filter((q) => q === 'bright').length
  const odd = [
    ...(bright > 0 ? [{ en: `Nearly every lamp was lit in ${bright} of the ${all} quarters of the two rows, so nothing is counted there.`, fr: `Presque toutes les lampes ont été allumées dans ${bright} des ${all} quarts des deux rangs : rien n’y est compté.` }] : []),
    ...ROWS.filter((row) => s.rests[row] > MOST_RESTS).map((row) => ({ en: `The strap was let go ${s.rests[row]} times in the ${NAMES[row].en} row, so that row is not counted.`, fr: `La longe a été lâchée ${s.rests[row]} fois dans le ${NAMES[row].fr} rang : ce rang ne compte pas.` })),
  ]
  if (odd.length > 0) flags.push({ id: 'unusual-pattern', text: { en: odd.map((x) => x.en).join(' '), fr: odd.map((x) => x.fr).join(' ') } })
  if (s.turned === false) flags.push({ id: 'not-clear', text: { en: 'The second rule was not clear yet when its practice ended, so the second row is not counted.', fr: 'La seconde règle n’était pas encore claire à la fin de son entraînement : le second rang ne compte pas.' } })
  if (s.slow) flags.push({ id: 'helped', text: { en: 'The beast walked more slowly, as asked. Nobody knows yet how the two paces compare, so this visit is told here and does not count.', fr: 'La bête a marché plus lentement, comme demandé. Personne ne sait encore comparer les deux allures : cette visite est racontée ici et ne compte pas.' } })
  return flags
}

/** What a walk leaves behind. At the slower pace it is told all the same, but speaks for nobody until that pace has numbers of its own. */
export function readState(form: Form, s: State): Reading {
  const seen = counted(form, s)
  return { evidence: s.slow ? [] : evidenceOf(form, s, seen), facts: tell(form, seen), flags: remarks(s), commitments: [], measures: measuresOf(form, s) }
}
