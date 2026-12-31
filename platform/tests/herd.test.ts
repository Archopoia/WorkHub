import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { TRAVELLER } from '@/engine/figure/look'
import { STEP } from '@/engine/Loop'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { covers, floorUnder, SolidIndex, type Solid } from '@/engine/player/Mover'
import { Player } from '@/engine/player/Player'
import { Herd, type Beast, type FoldSpec } from '@/game/herd/Herd'
import { FLOCK } from '@/science/evidence'

interface Meadow {
  player: Player
  herd: Herd
  /** Everything that could be heard or felt. */
  told: string[]
  /** Lets the player walk in a direction, or stand, and the herd do what it does. */
  go(seconds: number, x?: number, z?: number, run?: boolean): void
}

function meadow(solids: readonly Solid[] = [], heightAt: (x: number, z: number) => number = () => 0): Meadow {
  const index = new SolidIndex()
  for (const s of solids) index.add(s)
  const world = { scene: new THREE.Scene(), solids: index, heightAt } as never
  const player = new Player(world, { figure: TRAVELLER, mount: FIRST_MOUNT })
  player.place(0, 0, 0)
  const told: string[] = []
  const herd = new Herd(world, player, { contact: () => told.push('lands'), hear: (name) => told.push(name) })
  herd.gather()
  return {
    player,
    herd,
    told,
    go: (seconds, x = 0, z = 0, run = false) => {
      for (let i = 0; i < Math.round(seconds / STEP); i++) {
        player.tick({ x, z, run, jump: false, jumpHeld: false }, STEP)
        herd.tick(STEP)
      }
    },
  }
}

const apart = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z)
const farthest = ({ herd, player }: Meadow): number => Math.max(...herd.beasts.map((b) => apart(b.position, player.position)))
const trough = (x: number, z: number, more: Partial<FoldSpec> = {}): FoldSpec => ({ id: 'trough', at: new THREE.Vector3(x, 0, z), radius: 1.6, manner: 'drink', ...more })
const wall = (x: number, z: number, hx: number, hz: number, top = 3): Solid => ({ x, z, half: [hx, hz], bottom: -1, top })

describe('The herd on the way', () => {
  it('keeps up with walking, running and riding, and settles around whoever stands still', () => {
    const m = meadow()
    m.go(6, 0.3, -1)
    expect(farthest(m)).toBeLessThan(9)
    m.go(8, -1, 0, true)
    expect(farthest(m)).toBeLessThan(14)
    m.player.mover.toggleSkiff()
    m.go(10, 0, -1)
    expect(m.player.mover.speed).toBeGreaterThan(12)
    expect(farthest(m)).toBeLessThan(30)
    m.player.mover.toggleSkiff()
    m.go(7)
    expect(farthest(m)).toBeLessThan(6)
    for (const b of m.herd.beasts) {
      expect(b.speed).toBe(0)
      expect(apart(b.position, m.player.position)).toBeGreaterThan(1)
      for (const o of m.herd.beasts) if (o !== b) expect(apart(b.position, o.position)).toBeGreaterThan(0.5)
    }
  })

  it('does not stand between the player and the camera', () => {
    const m = meadow()
    const eye = new THREE.Vector3(0, 2.6, 6.2)
    m.herd.frame(STEP, eye)
    m.go(5)
    for (const b of m.herd.beasts) if (b.position.z > 0.3 && b.position.z < 5.9) expect(Math.abs(b.position.x)).toBeGreaterThan(1)
  })

  it('is where the player is after a journey that takes no time', () => {
    const m = meadow()
    m.player.place(400, -300, 1)
    m.herd.gather()
    expect(farthest(m)).toBeLessThan(5)
  })
})

describe('Leaving an animal and calling it back', () => {
  it('has the nearest one wait where nobody has a place for it, and the others come along', () => {
    const m = meadow()
    m.go(2)
    const nearest = [...m.herd.beasts].sort((a, b) => apart(a.position, m.player.position) - apart(b.position, m.player.position))[0] as Beast
    const sent = m.herd.leave()
    expect(sent?.beast).toBe(nearest)
    expect(sent?.fold).toBeNull()
    expect(m.herd.following).toBe(FLOCK - 1)
    m.go(8, 1, 0)
    expect(apart(nearest.position, new THREE.Vector3(0, 0, -1.7))).toBeLessThan(0.5)
    for (const b of m.herd.beasts) if (b !== nearest) expect(apart(b.position, m.player.position)).toBeLessThan(9)
    expect(m.herd.call()).toBe(1)
    m.go(8)
    expect(m.herd.following).toBe(FLOCK)
    expect(farthest(m)).toBeLessThan(6)
  })

  it('has nobody to leave once all of them are waiting, and calls every one of them', () => {
    const m = meadow()
    for (let i = 0; i < FLOCK; i++) expect(m.herd.leave()).not.toBeNull()
    expect(m.herd.leave()).toBeNull()
    expect(m.herd.call()).toBe(FLOCK)
    expect(m.herd.call()).toBe(0)
  })

  it('comes along again when it is stroked', () => {
    const m = meadow()
    const { beast } = m.herd.leave() as { beast: Beast }
    beast.begin(m.player)
    expect(beast.mode).toBe('follow')
  })
})

describe('Places for animals', () => {
  it('counts an animal the moment it is sent, and once more when it has got there', () => {
    const m = meadow()
    const counts: number[] = []
    const { fold } = m.herd.add(trough(0, -3, { changed: (n) => counts.push(n) }))
    for (let i = 0; i < 3; i++) expect(m.herd.leave()?.fold).toBe(fold)
    expect(counts).toEqual([1, 2, 3])
    expect(fold.present).toBe(0)
    m.go(6)
    expect(fold.present).toBe(3)
    const spots = fold.beasts.map((b) => b.position)
    for (const p of spots) expect(apart(p, fold.middle())).toBeCloseTo(1.6, 0)
    for (const p of spots) for (const o of spots) if (o !== p) expect(apart(p, o)).toBeGreaterThan(0.8)
    m.herd.call()
    expect(counts).toEqual([1, 2, 3, 2, 1, 0])
    expect(fold.count).toBe(0)
  })

  it('takes no more than it has room for: the next one waits beside the player', () => {
    const m = meadow()
    const { fold } = m.herd.add(trough(0, -3, { slots: 2 }))
    expect([m.herd.leave()?.fold, m.herd.leave()?.fold, m.herd.leave()?.fold]).toEqual([fold, fold, null])
    m.go(6)
    expect(fold.present).toBe(2)
    // One goes, one can come.
    m.herd.follow(fold.beasts[0] as Beast)
    expect(m.herd.leave()?.fold).toBe(fold)
  })

  it('is only found from close by, on the same level, and while it is open', () => {
    let open = false
    const m = meadow()
    m.herd.add(trough(0, -9, { id: 'far' }))
    m.herd.add(trough(0, -3, { id: 'above', at: new THREE.Vector3(0, 4, -3) }))
    m.herd.add(trough(0, -3, { id: 'closed', open: () => open }))
    expect(m.herd.foldNear(m.player.position)).toBeNull()
    open = true
    expect(m.herd.foldNear(m.player.position)?.spec.id).toBe('closed')
  })

  it('goes to the nearer of two', () => {
    const m = meadow()
    m.herd.add(trough(-3, 0, { id: 'left' }))
    m.herd.add(trough(2.6, 0, { id: 'right' }))
    expect(m.herd.leave()?.fold?.spec.id).toBe('right')
  })

  it('gives its animals back when it is taken away', () => {
    const m = meadow()
    const { remove } = m.herd.add(trough(0, -3))
    m.herd.leave()
    m.herd.leave()
    remove()
    expect(m.herd.following).toBe(FLOCK)
    expect(m.herd.foldNear(m.player.position)).toBeNull()
  })
})

describe('Animals are never lost and never stuck', () => {
  it('get to their place over walls and on to terraces', () => {
    const terrace: Solid = { x: 0, z: -6, half: [4, 2], bottom: -1, top: 1.6, walkable: true }
    for (const [solids, y] of [[[wall(0, -3, 8, 0.3)], 0], [[terrace], 1.6]] as const) {
      const m = meadow(solids)
      const { fold } = m.herd.add(trough(0, -6, { at: new THREE.Vector3(0, y, -6), radius: 1.2, reach: 9 }))
      for (let i = 0; i < FLOCK; i++) m.herd.leave()
      m.go(9)
      expect(fold.present).toBe(FLOCK)
      for (const b of fold.beasts) expect(b.position.y).toBeCloseTo(y, 1)
    }
  })

  it('come to rest beside a wall or a column, outside of it', () => {
    const column: Solid = { x: 1.6, z: 0, radius: 1, bottom: -1, top: 5 }
    for (const thing of [wall(-5.6, 0, 3, 30), wall(1, 0, 0.2, 30), column]) {
      const m = meadow([thing])
      m.go(6)
      const leaps = new Set<unknown>()
      for (let i = 0; i < 360; i++) {
        m.go(STEP)
        for (const b of m.herd.beasts) if (b.leap) leaps.add(b.leap)
      }
      expect(leaps.size).toBe(0)
      for (const b of m.herd.beasts) {
        expect(b.speed).toBeLessThan(0.2)
        expect(covers(thing, b.position.x, b.position.z, 0)).toBe(false)
      }
    }
  })

  it('are all there after five minutes of anything a player may do', () => {
    const rng = createRng('wander')
    const solids: Solid[] = Array.from({ length: 60 }, () => ({ x: rng.range(-60, 60), z: rng.range(-60, 60), half: [rng.range(0.4, 6), rng.range(0.3, 2)] as [number, number], yaw: rng.range(0, 3), bottom: -3, top: rng.range(0.8, 6), walkable: rng.next() < 0.5 }))
    const hills = (x: number, z: number): number => 2.4 * Math.sin(x / 9) * Math.cos(z / 7)
    const m = meadow(solids, hills)
    m.herd.add(trough(8, 8, { radius: 1.4, slots: 3 }))
    m.herd.add(trough(-14, 5, { id: 'pen', radius: 2, manner: 'rest' }))
    for (let n = 0; n < 75; n++) {
      const a = rng.range(0, Math.PI * 2)
      const pace = rng.next() < 0.2 ? 0 : 1
      m.go(4, Math.sin(a) * pace, Math.cos(a) * pace, rng.next() < 0.4)
      if (rng.next() < 0.5) m.herd.leave()
      if (rng.next() < 0.1) m.herd.call()
      if (Math.hypot(m.player.position.x, m.player.position.z) > 70) m.player.place(0, 0, 0)
      for (const b of m.herd.beasts) {
        expect(Number.isFinite(b.position.x + b.position.y + b.position.z)).toBe(true)
        expect(b.position.y).toBeGreaterThan(hills(b.position.x, b.position.z) - 0.6)
      }
    }
    m.herd.call()
    m.go(10)
    expect(m.herd.following).toBe(FLOCK)
    expect(farthest(m)).toBeLessThan(8)
  })
})

describe('The herd keeps a secret', () => {
  it('behaves the same wherever it is left, whether that is right or not', () => {
    const lives = [true, false].map((right) => {
      const m = meadow()
      // What a place makes of the number stays between the place and its notes.
      const { fold } = m.herd.add(trough(0, -3, { changed: () => right }))
      const seen: unknown[] = []
      for (let i = 0; i < 4; i++) {
        m.herd.leave()
        m.go(2.5, i % 2 ? 0.2 : 0, 0)
        m.herd.frame(STEP, new THREE.Vector3(0, 3, 7))
        seen.push(fold.present, m.herd.beasts.map((b) => [b.position.toArray(), b.heading, b.speed, { ...b.pose }]))
      }
      return JSON.stringify([seen, m.told])
    })
    expect(lives[0]).toBe(lives[1])
  })

  it('moves the same on every machine', () => {
    const lives = [60, 20, 7, 0].map((rate) => {
      const m = meadow([wall(3, -6, 3, 0.3)])
      const { fold } = m.herd.add(trough(2, -9, { reach: 5 }))
      const eye = new THREE.Vector3(0, 0, 0)
      const seen: unknown[] = []
      for (let n = 0; n < 900; n++) {
        const z = n < 200 ? -1 : 0
        if (n === 220 || n === 300 || n === 420) m.herd.leave()
        if (n === 700) m.herd.call()
        m.go(STEP, 0, z)
        if (rate > 0 && n % Math.round(60 / rate) === 0) m.herd.frame(1 / rate, eye)
        if (n % 50 === 0) seen.push(fold.count, fold.present, m.herd.beasts.map((b) => b.position.toArray()))
      }
      return JSON.stringify(seen)
    })
    for (const life of lives) expect(life).toBe(lives[0])
  })
})

describe('Where animals can stand', () => {
  it('is always on something', () => {
    const solids = [{ x: 0, z: -4, half: [2, 2] as [number, number], bottom: -1, top: 0.4, walkable: true }]
    const m = meadow(solids)
    m.go(3, 0, -1)
    m.go(4)
    const index = new SolidIndex()
    for (const s of solids) index.add(s)
    for (const b of m.herd.beasts) expect(b.position.y).toBeCloseTo(floorUnder({ heightAt: () => 0 }, index, b.position.x, b.position.z, 1), 1)
  })
})
