import { unseenGame } from './game'
import { StandIn } from '@/dev/StandIn'
import { placeById } from '@/dev/place'
import type { Game } from '@/game/Game'
import { PilotHands } from '@/game/pilot'
import type { StageRunner, StationRecord } from '@/game/StageRunner'
import type { Reading } from '@/science/evidence'
import type { Deal } from '@/stations/contract'
import { bakeWorld, type BakedWorld } from '@/world/bake'
import { RIVER, SPOTS } from '@/world/land'

/** Metres from the last ground of a place to the middle of the river that runs round it. */
const BANK = 8

const lands = new Map<string, Promise<BakedWorld>>()

/** Land with room for one kind of place, and the river round it. */
export function landFor(id: string): Promise<BakedWorld> {
  const room = SPOTS.find((s) => s.id.startsWith(`${id}-`))?.room ?? 45
  const ring = room + BANK
  const land =
    lands.get(id) ??
    bakeWorld(
      {
        seed: 7,
        radius: 900,
        clearings: [{ x: 0, z: 0, radius: room, falloff: 44 }],
        tracks: [
          { width: RIVER, points: Array.from({ length: 73 }, (_, i): [number, number] => [Math.sin((i / 36) * Math.PI) * ring, Math.cos((i / 36) * Math.PI) * ring]) },
          { width: RIVER, points: [[0, ring], [0, ring + 60], [0, ring + 160], [0, ring + 360]] },
        ],
      },
      () => {},
      async () => {},
    )
  lands.set(id, land)
  return land
}

export interface Visit {
  game: Game
  runner: StageRunner<unknown, unknown, unknown>
  record: StationRecord
  reading: Reading
  /** The place recorded exactly what the visitor set out to do. */
  recognised: boolean
  /** What the visitor did, with the time, for whoever has to find out where something went wrong. */
  notes: string[]
}

/**
 * One whole visit to a place without a screen: an invented person walks up from the road and plays it
 * with their own hands, as in the browser. Fails where they get stuck, and says what they did last.
 */
export async function visit(id: string, deal: Deal, { skill = null, known = false, longest = 1500 }: { skill?: number | null; known?: boolean; longest?: number } = {}): Promise<Visit> {
  const place = await placeById(id)
  const baked = await landFor(id)
  const game = unseenGame(baked)
  game.arrive(0, (baked.plan.clearings[0]?.radius ?? 45) + 2, 0)
  const tale = { house: { en: 'House Aster', fr: 'la Maison Aster' }, role: { en: 'water engineer', fr: 'ingénierie de l’eau' }, act: 'middle' as const, seed: deal.seed }
  const runner = (await game.raise(place, { x: 0, z: 0, yaw: 0 }, deal, tale, { known })) as StageRunner<unknown, unknown, unknown>
  const visitor = new StandIn(runner, skill)
  const hands = new PilotHands(game, () => game.clock.wait(0.05))
  const notes: string[] = []
  hands.onNote = (text) => notes.push(`${game.clock.time.toFixed(1)} ${text}`)
  let trouble: unknown = null
  let end: { record: StationRecord; reading: Reading } | null = null
  const ended = runner.run({ familiar: 0, counts: false }).then((r) => void (end = r))
  const played = visitor.play(hands).then(() => hands.until('the place to end', () => end !== null, 60))
  for (const p of [ended, played]) p.catch((e: unknown) => (trouble ??= e))
  while (!end && !trouble && game.clock.time < longest) await game.run(1)
  if (trouble || !end) throw new Error(`${id} ${JSON.stringify(deal)}: ${trouble ? String(trouble) : `not over after ${longest} s`}\n${notes.slice(-12).join('\n')}`)
  const { record, reading } = end as { record: StationRecord; reading: Reading }
  return { game, runner, record, reading, recognised: visitor.recognised(record.actions), notes }
}
