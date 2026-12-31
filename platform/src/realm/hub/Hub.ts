import { compassPlaza, starPool, tableOfWaters } from '@/engine/kit/architecture'
import { awning, bench, bowl, campfire, cookingPot, jar, lanternPost, pennant, plantPot, rug } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import { strangerLook } from '@/engine/figure/look'
import type { Game } from '@/game/Game'
import type { Scene } from '@/game/StageRunner'
import { DOMAINS } from '@/science/taxonomy'
import { mouth } from '@/world/land'
import { legOf, type Chart, type Road } from '../chart'
import { envoy, type OnJob } from '../company/Witness'

/** How many people wait in one direction at most; the newest jobs come first. */
const WAITING = 3
/** Distance from the middle at which they wait, at the head of the channels, metres. */
const HEAD = 29.5
/** Paces between two who wait side by side. */
const APART = 4.6

/** Bearing at which a road leaves the hub, clockwise from north. */
export function bearingOf(road: Road): number {
  const first = legOf(road, 0)[0]
  return first ? mouth(first, 'hub') + Math.PI / 2 : 0
}

/** The point at the edge of the paved round from which a road sets out, in world space. `aside` steps to the right of it. */
export function headOf(road: Road, out = HEAD, aside = 0): { x: number; z: number } {
  const a = bearingOf(road)
  return { x: Math.sin(a) * out + Math.cos(a) * aside, z: -Math.cos(a) * out + Math.sin(a) * aside }
}

/** Radius of the pool, metres. */
const RIM = 5

/** Half way between two channels, as far as can be from every bearing in the list; the table stands at 22.5 degrees. */
function quietest(bearings: readonly number[]): number {
  const gap = (at: number): number => Math.min(180, ...bearings.map((b) => Math.abs((((b - at) % 360) + 540) % 360 - 180)))
  return [157.5, 112.5, 202.5, 247.5, 67.5, 292.5, 337.5].reduce((best, at) => (gap(at) > gap(best) ? at : best))
}

/**
 * The middle of the land, where the river divides into eight: a paved round with a pool that shows
 * how much water stands in each direction, a table with the land in small, tea, and the envoys of
 * the Houses, each at the head of the channel that leads to them.
 */
export function openHub(game: Game, chart: Chart, { onJob, onPool }: { onJob: OnJob; onPool(): void }, first: string | null = null): Scene {
  return game.open('hub', { x: 0, z: 0, yaw: 0 }, (ctx) => {
    const { rng } = ctx
    const colors = DOMAINS.map((d) => d.color)
    const floor = compassPlaza({ basin: false, colors })
    ctx.put(floor, 0, 0)
    const pool = starPool({ radius: RIM, colors })
    ctx.put(pool, 0, 0, 0, floor.level)
    // Water stands in every direction in which somebody is looking for people.
    const jobs = colors.map((_, k) => chart.roads.filter((r) => r.open && Math.round(((bearingOf(r) / Math.PI) * 4 + 16) % 8) % 8 === k).length)
    pool.setValues(jobs.map((n) => (n === 0 ? 0 : Math.min(1, 0.4 + n * 0.15))))

    // The pool is the compass of skills in water. Whoever bends over it sees their own.
    const { player } = game
    const away = game.hands.offer({
      id: 'pool',
      touch: 'lead',
      says: { en: 'See yourself in the water', fr: 'Vous voir dans l’eau' },
      reach: 2.4,
      at: (out) => {
        const { x, z } = player.position
        const l = Math.max(0.1, Math.hypot(x, z))
        return out.set((x / l) * RIM, player.position.y + 0.9, (z / l) * RIM)
      },
      open: () => true,
      begin: () => {
        onPool()
        return null
      },
    })
    ctx.signal.addEventListener('abort', away, { once: true })

    const lay = (bearing: number, out: number): [number, number] => {
      const a = (bearing * Math.PI) / 180
      return [Math.sin(a) * out, -Math.cos(a) * out]
    }
    const [tx, tz] = lay(22.5, 17)
    ctx.put(tableOfWaters({ colors }), tx, tz, 0, floor.level - 0.13)
    // Tea, under an awning, out of the way of everybody who walks to an envoy.
    const tea = quietest(chart.roads.map((r) => (bearingOf(r) * 180) / Math.PI))
    const [ax, az] = lay(tea, 19)
    ctx.set(awning({ width: 6, depth: 4, height: 2.9, color: PAINT.coral, trim: PAINT.bone }), ax, az, -Math.atan2(ax, -az) + Math.PI)
    ctx.set(rug({ width: 4.2, depth: 2.8 }), ax, az, -Math.atan2(ax, -az), floor.level - 0.13)
    ctx.put(campfire({ lit: true, seed: 8 }), ax * 0.82, az * 0.82, 0, floor.level - 0.13)
    ctx.set(cookingPot(), ax * 0.82 + 1.3, az * 0.82, 0, floor.level - 0.13)
    ctx.set(bowl({ color: PAINT.turquoise }), ax - 0.6, az + 0.3, 0, floor.level - 0.1)
    for (const [bearing, out] of [[tea - 7.5, 14.4], [tea + 10.5, 14.8]] as const) {
      const [x, z] = lay(bearing, out)
      ctx.set(bench(), x, z, -(bearing * Math.PI) / 180, floor.level - 0.13)
    }
    ctx.cast({
      id: 'saucer', name: { en: 'Saucer', fr: 'Soucoupe' }, x: ax * 0.9 - 1.4, z: az * 0.9, face: [0, 0], lift: floor.level,
      look: { ...strangerLook(rng), size: 0.94, build: 1.2, garment: 'robe', garmentColor: PAINT.cream, garmentTrim: PAINT.azure, sash: PAINT.azure, headwear: 'turban', headColor: PAINT.azure, faceWear: 'bare', scarf: null, cape: null, pack: 'none' },
    })
    for (let k = 0; k < 8; k++) {
      const [x, z] = lay(k * 45 + 22.5, 31.5)
      if (k % 2 === 0) ctx.put(lanternPost(), x, z, 0, 0.13)
      else ctx.set(plantPot(), x, z, 0, 0.13)
    }
    const [jx, jz] = lay(tea + 14, 22)
    ctx.set(jar({ shape: 'tall', color: PAINT.turquoise }), jx, jz, 0, floor.level - 0.13)
    ctx.set(jar({ shape: 'round', color: PAINT.clay }), jx + 0.9, jz + 0.4, 0, floor.level - 0.13)

    // Whoever waits for travellers stands at the head of the channel that leads home.
    const { travelled } = chart
    const waiting = new Map<number, number>(travelled?.done === 0 ? [[Math.round(bearingOf(travelled) * 10), 1]] : [])
    const open = chart.roads.filter((r) => r.open && !r.candidacy).toSorted((a, b) => Number(b.job.id === first) - Number(a.job.id === first) || b.job.publishedOn.localeCompare(a.job.publishedOn))
    for (const road of open) {
      const arm = Math.round(bearingOf(road) * 10)
      const n = waiting.get(arm) ?? 0
      if (n >= WAITING) continue
      waiting.set(arm, n + 1)
      const aside = (n % 2 === 0 ? 1 : -1) * Math.ceil(n / 2) * APART
      const at = headOf(road, HEAD, aside)
      const flag = headOf(road, HEAD + 5.4, aside + 1.2)
      envoy(ctx, road, at.x, at.z, [at.x * 0.3, at.z * 0.3], onJob)
      ctx.put(pennant({ color: PAINT[road.house.color], height: 6.4 }), flag.x, flag.z)
    }
  })
}
