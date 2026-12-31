import type { Evidence, Reading } from '@/science/evidence'
import { leftEarly, round } from '../common'
import { replay, type Rules } from '../contract'
import { draw, KINDS, type Form, type Leg } from './dealing'
import { sound } from './habits'
import { chartOf } from './rock'
import { act, begun, firstChoices, type Action, type State } from './run'

/**
 * The Canyon: a kite full of washing sits on a pole somewhere in a rock cut up by slits. From up on a pole one
 * sees all of it, from below only walls. So one looks, climbs down, runs, takes a piece off, and the kite,
 * a little lighter, is off to another pole.
 *
 * What is kept: how many slits somebody ran where so few would have done, and which way they took first
 * wherever a right and a wrong one stood open. Nothing of it speaks of a skill, and no House ever reads it.
 */
export const rules: Rules<Form, State, Action> = {
  deal: (deal) => draw(deal, sound),
  begin: () => begun(),
  act,
  over: (_, s) => s.over,
  progress: (form, s) => done(s) / form.legs.length,
  read,
}

const done = (s: State): number => s.walks.filter((w) => w.done).length

function read(form: Form, record: Parameters<typeof rules.read>[1]): Reading {
  const s = replay(rules, form, record)
  const chart = chartOf(form.slits)
  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  // The leg under way when somebody leaves says nothing: nobody knows how it would have gone on.
  for (const [episode, walk] of s.walks.entries()) {
    if (!walk.done) continue
    const { to, kind } = form.legs[episode] as Leg
    const fewest = chart.least(to)[walk.from] as number
    const level = KINDS.indexOf(kind) + 1
    evidence.push({ observable: 'canyon.way', episode, level, hits: Math.max(0, 2 * fewest - walk.run), of: fewest })
    const choices = firstChoices(chart, walk, to)
    if (choices.length > 0) evidence.push({ observable: 'canyon.forks', episode, level, hits: choices.filter((c) => c.right).length, of: choices.length })
    const leg = episode + 1
    measures[`way.${leg}`] = round(Math.log(walk.run / fewest), 3)
    measures[`chance.${leg}`] = round(choices.reduce((sum, c) => sum + c.chance, 0), 3)
    measures[`looks.${leg}`] = walk.looks
    measures[`ahead.${leg}`] = walk.ahead === null ? 0 : 1
  }
  const left = form.legs.length - done(s)
  return {
    evidence,
    facts: [],
    flags: left > 0 ? [leftEarly(`Went home with ${left} of ${form.legs.length} pieces still on the tail.`, `Départ avec ${left} ${left === 1 ? 'pièce' : 'pièces'} sur ${form.legs.length} encore à la queue du cerf-volant.`)] : [],
    commitments: [],
    measures,
  }
}
