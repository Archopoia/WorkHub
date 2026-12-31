import { Vector3 } from 'three'
import type { Pilot, PilotHands } from '@/game/pilot'
import { Feet } from '../shared/feet'
import { spotOf } from '../shared/scenery'
import { APART, BEHIND, frameOf, HAUL, ID, PERSON, ROPE, sign, STICK, LOOSE, THING, TRUNK } from './layout'
import { LAMPS, SIDES, type Action, type Form, type Side } from './rules'
import { PRACTICE, reach, roundOf, walkOn } from './scene'

const at = (lamp: number, out: number, side: number): [number, number] => spotOf(frameOf(lamp), out, side)

/** Whether something is within reach already. */
const near = (hands: PilotHands, id: string): boolean => (hands.game.hands.find(id)?.at(new Vector3()).setY(hands.game.player.shown.y).distanceTo(hands.game.player.shown) ?? 0) < 1.9

async function help(feet: Feet, form: Form, lamp: number, who: Side): Promise<void> {
  const { hands } = feet
  const s = sign(who)
  if (form.family === 0) {
    await feet.to(at(lamp, STICK + 1.1, s * (LOOSE + 0.2)))
    await hands.touch(ID.stick(lamp, who))
    await feet.to(at(lamp, PERSON + 1.3, s * APART), 0.4)
    await hands.touch(`${ID.person(lamp, who)}.hands`)
  } else {
    await feet.to(at(lamp, 15.4, 0))
    await feet.to(at(lamp, BEHIND - 1, 0))
    await feet.to(at(lamp, PERSON - 2.2, s * (APART + TRUNK)), 0.5)
    await hands.haul(ID.trunk(lamp, who), 1.6)
    await feet.to(at(lamp, BEHIND - 1.6, 0))
    await feet.to(at(lamp, 15.4, 0))
  }
  await hands.wait(0.5)
}

/** Goes round the camp with the same hands and feet as a visitor. */
export const pilot: Pilot<Form, Action> = {
  before: async (hands, form, place) => {
    const feet = new Feet(hands, place)
    await feet.to(at(-1, ROPE + 1, 0))
    await hands.wait(1)
    await hands.haul(ID.rope(-1), HAUL)
    let p = PRACTICE
    for (let round = roundOf(form.lesson, p); round; round = roundOf(form.lesson, p)) {
      const ready = (): boolean => {
        const t = hands.game.hands.find(ID.snuffer)
        return t !== null && 'open' in t && t.open()
      }
      await hands.until('the practice', ready, 60)
      await feet.to(at(-1, 15.6, 0))
      for (const who of SIDES)
        if (round.stuck[who]) {
          await help(feet, form, -1, who)
          p = reach(p, 'hand', who)
          await feet.to(at(-1, 15.6, 0))
        }
      await feet.to(at(-1, 16, 1.8))
      await hands.touch(ID.snuffer)
      await hands.until('Snuffer to look', () => !ready(), 10)
      p = walkOn(form.lesson, p)
    }
  },
  act: async (a, hands, form, place) => {
    const feet = new Feet(hands, place)
    switch (a.do) {
      case 'light': {
        const k = a.lamp
        if (k === 0) await feet.along([at(-1, 15, 0), [9.5, 20]])
        else await feet.to(spotOf(frameOf(k - 0.5), 21.4))
        await feet.to(at(k, ROPE + 1, 0))
        return hands.haul(ID.rope(k), HAUL)
      }
      case 'wait':
        return hands.until('the camp to go on', () => hands.game.hands.find(ID.rope(a.lamp)) === null || !(hands.game.hands.find(ID.rope(a.lamp)) as unknown as { open(): boolean }).open(), 130)
      case 'pass':
        return hands.wait(2)
      case 'look':
        await feet.to(at(a.lamp, 15.6, 0))
        await feet.to(at(a.lamp, BEHIND - 0.8, 0))
        await feet.to(at(a.lamp, BEHIND - 0.8, sign(a.who) * (APART - 0.6)))
        await hands.wait(1.3)
        await feet.to(at(a.lamp, BEHIND - 0.8, 0))
        return feet.to(at(a.lamp, 15.6, 0))
      case 'ask':
        await feet.to(at(a.lamp, PERSON + 1.3, sign(a.who) * APART), 0.4)
        await hands.until('somebody to come by', () => near(hands, ID.person(a.lamp, a.who)), 30)
        await hands.touch(ID.person(a.lamp, a.who))
        return hands.wait(form.family === 0 ? 2.6 : 8)
      case 'hand':
        return help(feet, form, a.lamp, a.who)
      case 'mend':
        await feet.to(at(a.thing, 18.6, 1.8))
        await feet.to(at(a.thing, THING.out + 2, THING.side - 2.4))
        await feet.to(at(a.thing, THING.out + 1.3, THING.side))
        return hands.haul(ID.thing(a.thing), a.on ? 1 : 0)
      case 'sit': {
        const [x, z] = feet.here
        const k = Math.floor(((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * LAMPS)
        await feet.to(at(k, 15.6, 0))
        await feet.to(at(k, 9.5, 0))
        if (z > 0) await feet.to(x > 0 ? [10, 0] : [-9, 0])
        await feet.along([[-0.5, -3.2], [-2.8, -1.7]])
        await hands.touch(ID.low)
        await hands.wait(2)
        await feet.to([-1, -4])
        await feet.along([at(5, 9.5, 0), at(5, 15.6, 0), at(5, 21, 0)])
        return
      }
      case 'come':
        await feet.along([at(LAMPS - 1, 15.6, 0), at(LAMPS - 1, 11, 0), [9.4, 3.2], [6.6, -1.9]])
        return hands.touch(ID.bench)
    }
  },
}
