import { logistic } from '@/science/gaussian'
import { does, headStart, round } from '../common'
import type { Policy, Timed } from '../contract'
import { bestSpread, chances, dropped, perBed, type Bed, type Lookout, type Night, type PerBed } from './evening'
import { hand, handLevel } from './observables'
import { rules, type Action, type Form } from './rules'
import { careful } from './ways'

/** Seconds from one thing to the next: a rope to a nest and what comes of it, the camp's rope, a thing handed up, bedtime. */
const PACE = { ask: 11, show: 8, bring: 4, go: 14 }

/**
 * Plays three evenings as somebody of known skill would. Nobody draws lots for the right bed: everything there
 * is to notice is noticed or overlooked, one thing after another, and the evening ends accordingly.
 */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  let s = rules.begin(form)
  let t = 4
  const act = (a: Action): void => {
    t += PACE[a.do] * Math.exp(rng.normal(0, 0.35)) * Math.exp(-0.12 * who.hands)
    record.push({ t: round(t), a })
    s = rules.act(form, s, a, t)
  }

  form.evenings.forEach((e, i) => {
    const night = (): Night => s.nights[i] as Night
    const notices = logistic(who.on('sharing') + headStart(who, i) - 0.1)
    const weighs = logistic(1.2 * (who.on('judgement') + headStart(who, i)) + 0.4)
    let decided = -1
    const up = (lookout: Lookout, bed: Bed | null): void => {
      act(bed === null ? { do: 'show', who: lookout } : { do: 'ask', who: lookout, bed })
      const errand = dropped(e, night())
      const thing = errand === null ? undefined : e.errands[errand]
      // Whether to pick it up is decided when it drops, and not once more at the next nest.
      if (errand === null || !thing || errand <= decided) return
      decided = errand
      if (does(who, hand, rng, handLevel(thing)) === thing.lacks) act({ do: 'bring', errand })
    }
    careful({ e, night, up }, rng, () => rng.chance(notices))
    const shares = chances(e, night())
    act({ do: 'go', flock: rng.chance(weighs) ? bestSpread(shares) : allBy(rng.pick(likeliest(shares))) })
  })
  return record
}

const likeliest = (shares: PerBed<number>): number[] => {
  const most = Math.max(...shares)
  return shares.flatMap((share, bed) => (share === most ? [bed] : []))
}

const allBy = (best: number): PerBed<number> => perBed((bed) => (bed === best ? 6 : 0))
