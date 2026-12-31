import { createRng } from '@/core/rng'
import type { PilotHands } from '@/game/pilot'
import type { StoryId } from '@/quests/model'
import type { Quest } from '@/realm/Quest'
import type { Realm } from '@/realm/Realm'
import { averagePerson, drawPerson, present } from '@/science/people'
import type { Station } from '@/stations/contract'

/** How each story's decision of the night is made by hand, always the first way. */
const DECIDE: Record<StoryId, (hands: PilotHands) => Promise<void>> = {
  'first-water': (h) => h.haul('gate:through', 1.5),
  bell: (h) => h.bring('bell', 'way:gate'),
  'missing-hour': (h) => h.bring('cup', 'way'),
  'long-table': (h) => h.bring('chair', 'way:end'),
  'before-wind': (h) => h.bring('lamp', 'way:door'),
  handover: (h) => h.haul('wing', 1.3),
  barge: (h) => h.haul('push:anchor', 2.4),
  'blank-map': (h) => h.bring('fish', 'way'),
}
/** What can be taken hold of as soon as the night's camp stands. */
const THERE: Record<StoryId, string> = {
  'first-water': 'gate:through', bell: 'bell', 'missing-hour': 'cup', 'long-table': 'chair', 'before-wind': 'lamp', handover: 'wing', barge: 'push:anchor', 'blank-map': 'fish',
}

/** Travels a whole road with the same keys as a person. `skill` plays the places as somebody of that skill, `null` as anybody. */
export async function travel({ game, chart }: Realm, quest: Quest, hands: PilotHands, home: () => boolean, skill: number | null): Promise<void> {
  const road = chart.travelled
  if (!road) throw new Error('there is no road to travel')
  const { story } = road.job.quest
  if (road.done === 0) {
    await hands.wait(9)
    await hands.touch(`witness:${road.job.id}`)
  }
  const played = new Set<unknown>()
  let camped = false
  let idle = 0
  while (!home()) {
    const { runner } = quest
    if (quest.playing && runner && !played.has(runner)) {
      played.add(runner)
      hands.onNote(`plays ${runner.station.id}`)
      const place = runner.station as Station
      const rng = createRng(runner.deal.seed + 99)
      const person = skill === null ? drawPerson(rng) : averagePerson(Object.fromEntries(place.observables.flatMap((o) => Object.keys(o.loads).map((f) => [f, skill]))))
      const form = place.rules.deal(runner.deal)
      const actions = place.policy(form, present(person, place.id, 0, rng.fork('day')), rng.fork('hands'))
      const local = {
        at: (x: number, z: number) => {
          const [wx, wz] = runner.world2(x, z)
          return { x: wx, z: wz }
        },
      }
      const pilot = await place.pilot()
      await pilot.before?.(hands, form, local)
      for (const { a } of actions) await pilot.act(a, hands, form, local)
      await pilot.after?.(hands, form, local)
      await hands.until('the place to be over', () => !quest.playing, 90)
      hands.onNote(`leaves ${runner.station.id}`)
      continue
    }
    const thing = camped ? null : game.hands.find(THERE[story])
    const me = game.player.position
    if (thing && Math.hypot(thing.at(me.clone()).x - me.x, thing.at(me.clone()).z - me.z) < 22) {
      camped = true
      hands.onNote('camps')
      await hands.wait(6)
      await DECIDE[story](hands)
      await hands.wait(4)
      const p = thing.at(me.clone())
      hands.onNote(`has decided at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
      const fire = game.road()?.at(-1)
      if (fire) await hands.walk(fire.x, fire.z, 2.8)
      await hands.wait(20)
      continue
    }
    // Whoever has nothing else to do follows the road.
    if (game.player.mover.speed < 0.3) idle += 0.05
    else idle = 0
    if (idle > 1.2) {
      idle = 0
      game.input.press('follow')
      game.input.press('follow', false)
    }
    await hands.wait(0.05)
  }
}
