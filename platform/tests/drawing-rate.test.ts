import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { TRAVELLER } from '@/engine/figure/look'
import { Loop, STEP } from '@/engine/Loop'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { SolidIndex } from '@/engine/player/Mover'
import { Player } from '@/engine/player/Player'
import { Actor } from '@/game/Actor'
import { Clockwork } from '@/game/Clockwork'
import { Hands } from '@/game/hands/Hands'
import { Item, Socket } from '@/game/hands/Item'
import { Coil } from '@/game/hands/Rope'

/** Pictures per second; 0 is a replay that draws nothing at all. */
const RATES = [60, 30, 20, 12, 0]

const quiet = { contact: () => {}, hear: () => {} }
const floor = (): number => 0
const block = (): (() => void) => () => {}
const flat = (): never => ({ scene: new THREE.Scene(), solids: new SolidIndex(), heightAt: floor, block }) as never
const still = { x: 0, z: 0, run: false, jump: false, jumpHeld: false }

function jarAt(z: number): Item {
  const jar = new Item({ id: 'jar', kind: 'jar', object: new THREE.Group(), carry: 'front', radius: 0.25, height: 0.5 }, { floorAt: floor, block } as never, quiet)
  jar.stand(new THREE.Vector3(0, 0, z), 0)
  return jar
}

/** Ticks at 60 Hz and draws at the given rate, as the game does. */
function live(rate: number, ticks: number, tick: (n: number) => void, draw: (dt: number) => void): void {
  for (let n = 0, owed = 0; n < ticks; n++) {
    tick(n)
    if (rate > 0 && ++owed >= 60 / rate) {
      draw(owed * STEP)
      owed = 0
    }
  }
}

function person(): Player {
  const player = new Player(flat(), { figure: TRAVELLER, mount: FIRST_MOUNT })
  player.place(0, 0, 0)
  return player
}

/** Lifts a jar, carries it six metres and puts it into a hollow; tells the ticks of all that. */
function carry(rate: number): unknown {
  const player = person()
  const hands = new Hands(player, () => {})
  const seen: { free: number | null; key: number | null; placed: number | null } = { free: null, key: null, placed: null }
  let now = 0
  hands.offer(jarAt(-0.9))
  hands.open(new Socket({ id: 'hollow', at: new THREE.Vector3(0, 0, -7), accepts: () => true, placed: () => (seen.placed = now) }))
  const press = (): void => {
    hands.press()
    hands.lift()
  }
  live(rate, 600, (n) => {
    now = n
    const z = n > 30 && player.position.z > -5.9 ? -1 : 0
    if (n === 20) press()
    if (seen.key === null && player.position.z <= -5.9) {
      press()
      seen.key = n
    }
    hands.tick(STEP, 0, z, 0, true)
    player.tick({ ...still, z }, STEP)
    if (n > 20 && player.hold === null) seen.free ??= n
  }, (dt) => player.frame(dt, 1))
  return seen
}

/** Drops the only rope of a coil; tells when the next one can be taken. */
function rope(rate: number): number | null {
  const player = person()
  const coil = new Coil({ id: 'coil', at: new THREE.Vector3(0, 0, -1), count: 1, color: '#a86', accepts: () => true } as never, new THREE.Scene(), floor, quiet, () => () => {})
  let next: number | null = null
  live(rate, 300, (n) => {
    if (n === 20) coil.begin(player)
    if (n === 60) coil.ropes[0]?.drop()
    if (n > 60 && coil.open()) next ??= n
    player.tick(still, STEP)
    coil.tick(STEP)
  }, (dt) => {
    player.frame(dt, 1)
    coil.frame(dt)
  })
  return next
}

/** Forty signals one to three seconds apart, shown by a scene written with `await`; tells how late each one is, in ticks. */
async function signals(rate: number): Promise<number[]> {
  const loop = new Loop()
  const clock = new Clockwork()
  const rng = createRng(7)
  const late: number[] = []
  loop.onTick((dt) => clock.tick(dt))
  void (async () => {
    let due = 0
    for (let i = 0; i < 40; i++) {
      const gap = 60 + Math.floor(120 * rng.next())
      due += gap
      await clock.wait(gap * STEP)
      late.push(Math.round(clock.time / STEP) - due)
    }
  })()
  const frame = rate > 0 ? 60 / rate : 6000
  for (let n = 0; n < 6000; n += frame) {
    await loop.advance(frame * STEP)
    if (rate > 0) await new Promise<void>((r) => setImmediate(r))
  }
  return late
}

describe('what happens does not depend on how often it is drawn', () => {
  it('lifting, carrying and laying down', () => {
    const [first, ...others] = RATES.map(carry)
    expect(first).toMatchObject({ placed: expect.any(Number) as number })
    for (const o of others) expect(o).toEqual(first)
  })

  it('ropes that run back into their coil', () => {
    const [first, ...others] = RATES.map(rope)
    expect(first).not.toBeNull()
    for (const o of others) expect(o).toBe(first)
  })

  it('companions too far away to be drawn', () => {
    const actor = new Actor(flat(), { id: 'a', name: { en: 'A', fr: 'A' }, look: TRAVELLER, x: 0, z: 0, yaw: 0 } as never, 1, (async () => {}) as never)
    const viewer = new THREE.Vector3(300, 2, 0)
    const jar = jarAt(-0.9)
    jar.lift(actor)
    live(60, 200, (n) => {
      if (n === 60) jar.lay(null)
      actor.tick(STEP)
    }, (dt) => actor.frame(dt, viewer, viewer))
    expect(jar.carrier).toBeNull()
  })

  it('signals of a scene written with await', async () => {
    for (const rate of RATES) expect(await signals(rate), `${rate} pictures a second`).toEqual(Array<number>(40).fill(0))
  })
})
