import { Vector3 } from 'three'
import type { Pilot, PilotHands } from '@/game/pilot'
import { Feet } from '../shared/feet'
import { BESIDE, HAUL, hingeSpot, ID, MAST, POLE, spot, type Arc } from './layout'
import { bestWays, begin, act as play, lineOf, toCome, type Action, type Crew, type Form, type State } from './pull'
import { PRACTICE } from './scene'
import { neediest } from './song'

const open = (hands: PilotHands, id: string): boolean => {
  const t = hands.game.hands.find(id)
  return t !== null && 'open' in t && t.open()
}
/** Metres to something. */
const gap = (hands: PilotHands, id: string): number => hands.game.hands.find(id)?.at(new Vector3()).distanceTo(hands.game.player.shown) ?? Infinity
/** Ropes may be helped at this moment. */
const helping = (hands: PilotHands, arc: Arc, form: Form, s: State): boolean => (form.law === 'all' ? arc.angles.some((_, r) => open(hands, ID.loose(arc, r))) : s.posts.some((who) => open(hands, ID.person(arc, who))))

/** Walks behind the crew, from rope to rope. */
async function to(feet: Feet, arc: Arc, work: number, side = 0): Promise<void> {
  await feet.to(spot(arc, work, arc.worker + 3.2, side), 0.8)
}

/** Takes one of them along to another rope. */
async function bring(feet: Feet, arc: Arc, s: State, who: number, work: number): Promise<void> {
  const { hands } = feet
  const from = s.posts.indexOf(who)
  await to(feet, arc, from)
  await hands.until('somebody to be back', () => open(hands, ID.person(arc, who)) && gap(hands, ID.person(arc, who)) < 4.6, 20)
  await hands.touch(ID.person(arc, who))
  await to(feet, arc, work)
  await hands.until('the other to stand there', () => gap(hands, ID.person(arc, s.posts[work] as number)) < 4.6, 20)
  await hands.touch(ID.person(arc, s.posts[work] as number))
}

async function step(a: Action, feet: Feet, arc: Arc, form: Form, s: State): Promise<void> {
  const { hands } = feet
  switch (a.do) {
    case 'lead':
      await hands.until('the crew to be ready', () => open(hands, ID.hinge), 40)
      return bring(feet, arc, s, a.who, a.work)
    case 'raise': {
      await hands.until('Hinge to be ready', () => open(hands, ID.hinge), 40)
      const [x, z] = hingeSpot(arc)
      await feet.to([x + 1.2, z - 1.2])
      await hands.touch(ID.hinge)
      return hands.until('the song', () => helping(hands, arc, form, s), 20)
    }
    case 'hand':
      await hands.until('a line', () => helping(hands, arc, form, s), 20)
      if (a.rope === null) return
      await feet.to(spot(arc, a.rope, arc.loose + 1.6, BESIDE), 0.6)
      return hands.haul(ID.loose(arc, a.rope), HAUL)
    case 'lend':
      await hands.until('a line', () => helping(hands, arc, form, s), 20)
      return a.rope === null ? undefined : bring(feet, arc, s, a.who, a.rope)
    case 'slip':
      await hands.until('things to settle', () => !helping(hands, arc, form, s), 40)
      return hands.until('another rope to run out', () => helping(hands, arc, form, s), 20)
    case 'heave':
      await hands.until('things to settle', () => !helping(hands, arc, form, s), 40)
      return hands.wait(1.2)
  }
}

let state: State | null = null

/** Goes from rope to rope with the same hands and feet as a visitor. */
export const pilot: Pilot<Form, Action> = {
  before: async (hands, form, place) => {
    state = begin(form)
    const small = PRACTICE[form.law]
    const crew = small.crews[0] as Crew
    const feet = new Feet(hands, place)
    let s = begin(small)
    const doIt = async (a: Action): Promise<void> => {
      await step(a, feet, POLE, small, s)
      s = play(small, s, a, 0)
    }
    const [x, z] = hingeSpot(POLE)
    await feet.to([x + 1, z + 2])
    const best = bestWays(small, crew).ways[0] as number[]
    for (let work = 0; work < best.length; work++) if (s.posts[work] !== best[work]) await doIt({ do: 'lead', who: best[work] as number, work })
    await doIt({ do: 'raise' })
    for (let line = lineOf(small, s); line; line = lineOf(small, s)) {
      const free = line.free
      const help = (rope: number): Action => (small.law === 'all' ? { do: 'hand', rope } : { do: 'lend', who: s.posts[free as number] as number, rope })
      const now = toCome(line, s) ? (line.runs.find((r) => !r.late)?.rope as number) : neediest(line)
      await doIt(help(now))
      if (toCome(line, s)) {
        await doIt({ do: 'slip' })
        if (neediest(line) !== now) await doIt(help(neediest(line)))
      }
      await doIt({ do: 'heave' })
      if (s.logs.at(-1)?.ended !== null) break
    }
    await feet.along([[-9, 27], [-9.5, 14], [-3, 9]])
  },
  act: async (a, hands, form, place) => {
    const s = state ?? begin(form)
    await step(a, new Feet(hands, place), MAST, form, s)
    state = play(form, s, a, 0)
  },
}
