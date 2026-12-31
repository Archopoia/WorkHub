import { createRng } from '@/core/rng'
import type { PilotHands } from '@/game/pilot'
import type { StageRunner } from '@/game/StageRunner'
import { averagePerson, drawPerson, present } from '@/science/people'
import type { Timed } from '@/stations/contract'

type AnyRunner = StageRunner<unknown, unknown, unknown>

/** An invented person who plays one place with the same keys and the same body as everybody, for rehearsals and tests. */
export class StandIn {
  /** What they set out to do. */
  readonly actions: ReadonlyArray<Timed<unknown>>

  /** `skill`: somebody who has this much of everything the place looks at; anybody when null. */
  constructor(
    private readonly runner: AnyRunner,
    skill: number | null,
  ) {
    const { station, deal, form } = runner
    const rng = createRng(deal.seed + 99)
    const person = skill === null ? drawPerson(rng) : averagePerson(Object.fromEntries(station.observables.flatMap((o) => Object.keys(o.loads).map((f) => [f, skill]))))
    this.actions = station.policy(form, present(person, station.id, 0, rng.fork('day')), rng.fork('hands'))
  }

  async play(hands: PilotHands): Promise<void> {
    const { runner, actions } = this
    const place = {
      at: (x: number, z: number) => {
        const [wx, wz] = runner.world2(x, z)
        return { x: wx, z: wz }
      },
    }
    const pilot = await runner.station.pilot()
    await pilot.before?.(hands, runner.form, place)
    for (const { a } of actions) await pilot.act(a, hands, runner.form, place)
    await pilot.after?.(hands, runner.form, place)
  }

  /** True if the place recorded exactly what they set out to do: hands, landscape and rules agree. */
  recognised(recorded: ReadonlyArray<Timed<unknown>>): boolean {
    const said = (list: ReadonlyArray<Timed<unknown>>): string => JSON.stringify(list.map((x) => x.a))
    return said(recorded) === said(this.actions)
  }
}
