import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { accepts, acceptsLesson, sixesOf } from '@/stations/caravan/conditions'
import { drawDay, drawLesson, housesIn, landOf, packed, plotsIn, programme, type Family, type Found, type Which } from '@/stations/caravan/days'
import { settle } from '@/stations/caravan/layout'
import type { Kind } from '@/stations/caravan/rounds'
import { twinesDay } from '@/stations/caravan/twine'
import type { Valley } from '@/stations/caravan/valley'
import type { Band } from '@/stations/contract'

/**
 * Finds the valleys of One Day of Water and writes them to src/stations/caravan/valleys.json. Everything follows
 * from numbers that are tried one after the other, so it always finds the same ones.
 *   npx tsx tools/find-valleys.ts               all twelve lists
 *   npx tsx tools/find-valleys.ts 2 1 free      one: band, set of rules (0 or 1), free or kept
 *   npx tsx tools/find-valleys.ts --check       writes nothing and says whether it finds what is written
 */

/** Forms in each list. */
const FORMS = 60
/** Draws after which a valley is given up: of mornings to practise, and of days of one kind. */
const [LESSON_DRAWS, DAY_DRAWS] = [1200, 1000]
/** The rarest first, so that a valley without one is given up early. */
const RAREST: readonly Kind[] = ['door', 'cloud', 'house', 'none']

type Lists = { kept: number[][][][]; free: number[][][][] }

/** Free play walks through even valleys and applications through odd ones: nobody meets one again where it counts. */
function* numbers(free: boolean): Generator<number> {
  for (let n = free ? 2 : 1; ; n += 2) yield n
}

function find(which: Which, free: boolean): Found | null {
  const land = landOf(which)
  if (!land) return null
  const { order, cutter } = plotsIn(which, land)
  if (cutter === null && which.family === 1) return null
  const houses = settle(land, order, housesIn(which.band), cutter)
  if (!houses) return null
  const valley: Valley = { ...land, houses, looks: [], cutter }
  const lessons = twinesDay(valley) && lessonsIn(which, valley)
  const days = lessons && daysIn(which, valley, programme(free))
  return days && { number: which.number, lessons, ...days, houses }
}

/** Three mornings to practise in which the two circles of six wait at other places each time. */
function lessonsIn(which: Which, valley: Valley): number[] | null {
  const found = new Map<string, number>()
  for (let draw = 0; draw < LESSON_DRAWS && found.size < 3; draw++) {
    const day = drawLesson(which, valley, draw)
    if (!day) continue
    const { calling, other } = sixesOf(day)
    const where = `${day.circles[calling]?.at} ${day.circles[other]?.at}`
    if (!found.has(where) && acceptsLesson(valley, day)) found.set(where, draw)
  }
  return found.size === 3 ? [...found.values()] : null
}

function daysIn(which: Which, valley: Valley, kinds: readonly Kind[]): Pick<Found, 'days' | 'after'> | null {
  const found = new Map<Kind, { draw: number; after: number }[]>()
  for (const kind of RAREST) {
    const want = kinds.filter((k) => k === kind).length
    const list: { draw: number; after: number }[] = []
    for (let draw = 0; draw < DAY_DRAWS && list.length < want; draw++) {
      const day = drawDay(which, valley, kind, draw)
      const after = day && accepts(valley, day, which.band)
      if (after !== null) list.push({ draw, after })
    }
    if (list.length < want) return null
    found.set(kind, list)
  }
  const laid = kinds.map((kind) => found.get(kind)?.shift() ?? { draw: 0, after: 0 })
  return { days: laid.map((d) => d.draw), after: laid.map((d) => d.after) }
}

function listOf(band: Band, family: Family, free: boolean): number[][] {
  const rows: number[][] = []
  for (const number of numbers(free)) {
    if (rows.length === FORMS) break
    const found = find({ band, family, number }, free)
    if (found) rows.push(packed(found))
  }
  return rows
}

/** One valley a line, so that a change can be read. */
function written(lists: Lists): string {
  const band = (rows: readonly number[][]): string => `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]`
  const play = (sets: readonly number[][][][]): string => `[${sets.map((bands) => `[${bands.map(band).join(', ')}]`).join(', ')}]`
  return `{ "kept": ${play(lists.kept)},\n"free": ${play(lists.free)} }\n`
}

const file = resolve(import.meta.dirname, '../src/stations/caravan/valleys.json')
const args = process.argv.slice(2)
const check = args.includes('--check')
const only = args.filter((a) => a !== '--check')
if (only.length > 0 && !/^[123] [01] (free|kept)$/.test(only.join(' '))) throw new Error('band, set of rules, free or kept: 2 1 free')

const before = readFileSync(file, 'utf8')
const lists = JSON.parse(before) as Lists
for (const play of ['kept', 'free'] as const) {
  for (const family of [0, 1] as const) {
    for (const band of [1, 2, 3] as const) {
      if (only.length > 0 && only.join(' ') !== `${band} ${family} ${play}`) continue
      const from = performance.now()
      const rows = listOf(band, family, play === 'free')
      const sets = (lists[play][family] ??= [])
      const same = JSON.stringify(sets[band - 1]) === JSON.stringify(rows)
      sets[band - 1] = rows
      console.log(`band ${band}, set ${family}, ${play}: ${Math.round((performance.now() - from) / 1000)} s, valleys up to number ${rows.at(-1)?.[0]}, ${same ? 'the same as before' : 'different from before'}`)
      if (check && !same) process.exitCode = 1
      if (!check) writeFileSync(file, written(lists))
    }
  }
}
