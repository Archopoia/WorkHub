import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { TRAVELLER } from '@/engine/figure/look'
import { STEP } from '@/engine/Loop'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { SolidIndex, wrap } from '@/engine/player/Mover'
import { Player } from '@/engine/player/Player'
import { Actor } from '@/game/Actor'
import { askable, Company, receiver, type StationedSpec, type Watch } from '@/game/Company'
import { Item } from '@/game/hands/Item'

interface Square {
  player: Player
  company: Company
  heard: string[]
  /** Somebody who stands there and can be taken along. */
  meet(id: string, x: number, z: number): Actor
  /** Lets the player walk in a direction, or stand, and everybody else do what they do. */
  go(seconds: number, x?: number, z?: number): void
}

function square(): Square {
  const world = { scene: new THREE.Scene(), solids: new SolidIndex(), heightAt: () => 0, block: () => () => {} } as never
  const player = new Player(world, { figure: TRAVELLER, mount: FIRST_MOUNT })
  player.place(0, 0, 0)
  const heard: string[] = []
  const company = new Company(player, { contact: () => {}, hear: (name) => heard.push(name) })
  const people: Actor[] = []
  return {
    player,
    company,
    heard,
    meet: (id, x, z) => {
      const who = new Actor(world, { id, name: { en: id, fr: id }, look: TRAVELLER, x, z, yaw: 0 }, people.length + 1, async () => {})
      people.push(who)
      return who
    },
    go: (seconds, x = 0, z = 0) => {
      for (let i = 0; i < Math.round(seconds / STEP); i++) {
        player.tick({ x, z, run: false, jump: false, jumpHeld: false }, STEP)
        for (const p of people) p.tick(STEP)
      }
    },
  }
}

const apart = (a: THREE.Vector3, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z)
/** Lets everything that waits for somebody's arrival hear of it. */
const settled = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
const lookout = (x: number, z: number, more: Partial<StationedSpec> = {}): StationedSpec => ({ id: 'lookout', at: new THREE.Vector3(x, 0, z), spots: [{ x, z: z - 1, yaw: 1.2 }, { x: x + 2, z: z - 1, yaw: -2 }], ...more })

describe('People who are led', () => {
  it('come along at a touch, keep up, and stop at the next one', () => {
    const { player, company, meet, go, heard } = square()
    const ada = meet('ada', 1, -1)
    const said: Array<Watch | 'along' | null> = []
    const hand = company.companion(ada, { changed: (where) => said.push(where) })
    expect(hand.open()).toBe(true)
    hand.begin(player)
    expect(company.size).toBe(1)
    expect(heard).toEqual(['murmur-yes'])
    go(8, 1, -0.4)
    expect(apart(ada.position, player.position)).toBeLessThan(4)
    go(3)
    expect(apart(ada.position, player.position)).toBeLessThan(3)
    expect(apart(ada.position, player.position)).toBeGreaterThan(0.7)
    hand.begin(player)
    const here = ada.position.clone()
    go(4, 0, -1)
    expect(apart(ada.position, here)).toBeLessThan(0.3)
    expect(said).toEqual(['along', null])
    expect(company.size).toBe(0)
  })

  it('walk side by side, not one inside the other', () => {
    const { player, company, meet, go } = square()
    const three = ['ada', 'bo', 'cy'].map((id, i) => meet(id, i - 1, -1.5))
    for (const who of three) company.companion(who, {}).begin(player)
    go(7, 0.2, -1)
    go(3)
    for (const a of three) for (const b of three) if (a !== b) expect(apart(a.position, b.position)).toBeGreaterThan(0.55)
  })

  it('go to the place they are left at, each to a spot of their own, and look where it matters', async () => {
    const { player, company, meet, go } = square()
    const told: string[][] = []
    const { watch } = company.add(lookout(3, -4, { changed: (people) => told.push(people.map((p) => p.id)) }))
    const people = [meet('ada', 1, -1), meet('bo', -1, -1)]
    for (const who of people) {
      const hand = company.companion(who, {})
      hand.begin(player)
      hand.begin(player)
    }
    expect(told).toEqual([['ada'], ['ada', 'bo']])
    go(6)
    await settled()
    go(2)
    people.forEach((who, i) => {
      const spot = watch.spec.spots[i] as { x: number; z: number; yaw: number }
      expect(apart(who.position, spot)).toBeLessThan(0.35)
      expect(Math.abs(wrap(who.yaw - spot.yaw))).toBeLessThan(0.05)
    })
  })

  it('stay with the player’s wish where a place is full, too far, or not for them', () => {
    const { player, company, meet } = square()
    const where: Array<Watch | 'along' | null> = []
    company.add(lookout(40, 0, { id: 'far' }))
    company.add(lookout(2, 0, { id: 'not for them', takes: (who) => who.id === 'bo' }))
    const { watch } = company.add(lookout(0, -4, { spots: [{ x: 0, z: -5, yaw: 0 }] }))
    for (const id of ['ada', 'cy', 'bo']) {
      const hand = company.companion(meet(id, 1, -1), { changed: (w) => w !== 'along' && where.push(w) })
      hand.begin(player)
      hand.begin(player)
    }
    expect(where.map((w) => (w && w !== 'along' ? w.spec.id : null))).toEqual([watch.spec.id, null, 'not for them'])
  })

  it('can be fetched again from where they were left, and the place is told', () => {
    const { player, company, meet, go } = square()
    const counts: number[] = []
    const { watch } = company.add(lookout(3, -4, { changed: (people) => counts.push(people.length) }))
    const ada = meet('ada', 1, -1)
    const hand = company.companion(ada, {})
    for (let i = 0; i < 3; i++) hand.begin(player)
    expect(counts).toEqual([1, 0])
    expect(watch.people).toEqual([])
    expect(ada.following).toBe(true)
    go(5, -1, 0)
    expect(apart(ada.position, player.position)).toBeLessThan(4)
  })

  it('are not asked while they would not come, or have their hands full, but can always be left', () => {
    const { player, company, meet } = square()
    let willing = false
    const ada = meet('ada', 1, -1)
    const hand = company.companion(ada, { willing: () => willing })
    expect(hand.open()).toBe(false)
    willing = true
    hand.begin(player)
    willing = false
    expect(hand.open()).toBe(true)
    ada.hold = { x: 0, z: 0, yaw: 0 } as never
    expect(hand.open()).toBe(false)
  })

  it('go their own way when the journey is over', () => {
    const { player, company, meet, go } = square()
    const people = [meet('ada', 1, -1), meet('bo', -1, -1)]
    for (const who of people) company.companion(who, {}).begin(player)
    company.part()
    expect(company.size).toBe(0)
    const before = people.map((p) => p.position.clone())
    go(4, 0, -1)
    people.forEach((p, i) => expect(apart(p.position, before[i] as THREE.Vector3)).toBeLessThan(0.3))
  })
})

describe('People who are asked', () => {
  it('answer with their body and their voice, every time, and stay where they are', () => {
    const { player, meet, go } = square()
    const miller = meet('miller', 0, -1.5)
    const shown = vi.spyOn(miller, 'gesture')
    const heard: string[] = []
    const answers = ['refuse', 'nod', 'shrug'] as const
    let n = 0
    const hand = askable(miller, { asked: () => answers[n++] as (typeof answers)[number] }, { contact: () => {}, hear: (name) => heard.push(name) })
    for (let i = 0; i < 3; i++) {
      expect(hand.begin(player)).toBeNull()
      go(1)
    }
    expect(shown.mock.calls.map(([name]) => name)).toEqual([...answers])
    expect(heard).toEqual(['murmur-no', 'murmur-yes', 'murmur-no'])
    expect(apart(miller.position, { x: 0, z: -1.5 })).toBe(0)
  })

  it('are left alone while they would not listen', () => {
    const { meet } = square()
    const quiet = { contact: () => {}, hear: () => {} }
    const miller = meet('miller', 0, -1.5)
    expect(askable(miller, { asked: () => 'nod', willing: () => false }, quiet).open()).toBe(false)
    expect(askable(miller, { asked: () => 'nod' }, quiet).open()).toBe(true)
  })
})

describe('Somebody with open hands', () => {
  it('takes what is meant for them, and nothing while their hands are full', () => {
    const { player, meet } = square()
    const bo = meet('bo', 0, -1.4)
    const ground = { floorAt: () => 0, block: () => () => {} } as never
    const quiet = { contact: () => {}, hear: () => {} }
    const jar = new Item({ id: 'jar', kind: 'jar', object: new THREE.Group(), carry: 'front', radius: 0.25, height: 0.5 }, ground, quiet)
    const stone = new Item({ id: 'stone', kind: 'stone', object: new THREE.Group(), carry: 'front', radius: 0.25, height: 0.5 }, ground, quiet)
    jar.stand(new THREE.Vector3(0, 0, -0.8), 0)
    const given: string[] = []
    const hands = receiver(bo, (item) => item.spec.kind === 'jar', (item) => given.push(item.id))
    expect(hands.takes(stone)).toBe(false)
    expect(hands.takes(jar)).toBe(true)
    jar.begin(player)
    hands.receive(jar, player)
    expect(given).toEqual(['jar'])
    expect(bo.busy).toBe(jar)
    expect(hands.takes(jar)).toBe(false)
  })
})
