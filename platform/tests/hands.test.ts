import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Worker } from '@/engine/player/stance'
import { Beats } from '@/game/Beats'
import { Haul, type GripSpec } from '@/game/hands/Haul'
import { Item, Socket } from '@/game/hands/Item'
import type { Feel, Reachable } from '@/game/hands/reach'
import { Coil, Post } from '@/game/hands/Rope'

const DT = 1 / 60

/** A body without a figure, standing exactly where work holds it. */
function body(id = 'player'): Worker {
  const position = new THREE.Vector3()
  return { id, figure: undefined as never, position, yaw: 0, shown: position, shownYaw: 0, hold: null, laden: false, busy: null }
}

const silent: Feel = { contact: () => {}, hear: () => {} } as unknown as Feel

interface Seen {
  haul: Haul
  arrived: number[]
  moved: number[]
}

function grip(spec: Partial<GripSpec> = {}): Seen {
  const arrived: number[] = []
  const moved: number[] = []
  const haul = new Haul(
    {
      id: 'beam',
      stance: (v) => ({ x: 0, z: v, yaw: 0 }),
      right: new THREE.Object3D(),
      effort: 'pull',
      value: 0,
      min: 0,
      max: 2,
      speed: 0.75,
      moved: (v) => moved.push(v),
      arrived: (v) => arrived.push(v),
      ...spec,
    },
    silent,
  )
  return { haul, arrived, moved }
}

/** Lets time pass while a body stands where the thing wants it. */
function pass(haul: Haul, by: Worker, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    if (by.hold) by.position.set(by.hold.x, 0, by.hold.z)
    haul.tick(DT)
  }
}

describe('Hauling', () => {
  it('meets its ends and notches exactly, at any speed', () => {
    for (const speed of [0.3, 0.5, 0.75, 0.95, 1.1]) {
      const { haul, arrived } = grip({ speed, notches: [0, 1, 2] })
      const by = body()
      haul.begin(by)
      haul.bring(1)
      pass(haul, by, 5)
      expect(haul.value).toBe(1)
      haul.bring(2)
      pass(haul, by, 5)
      expect(haul.value).toBe(2)
      expect(arrived[arrived.length - 1]).toBe(2)
    }
  })

  it('goes back by itself when it has a spring, and tells about both ends', () => {
    const { haul, arrived } = grip({ max: 1, spring: { to: 0, speed: 1.1 } })
    const by = body()
    haul.begin(by)
    haul.bring(1)
    pass(haul, by, 2)
    haul.letGo()
    pass(haul, by, 2)
    expect(arrived).toEqual([1, 0])
    expect(haul.still).toBe(true)
  })

  it('slides to the nearest notch when let go in between', () => {
    const { haul, arrived } = grip({ notches: [0, 1, 2] })
    const by = body()
    haul.begin(by)
    haul.drive(0, 1)
    pass(haul, by, 1.8)
    haul.letGo()
    pass(haul, by, 2)
    expect(haul.value).toBe(1)
    expect(arrived).toEqual([1])
  })

  it('strains but does not move while it is stuck', () => {
    const { haul } = grip({ stuck: () => true })
    const by = body()
    haul.begin(by)
    haul.bring(2)
    pass(haul, by, 2)
    expect(haul.value).toBe(0)
  })

  it('is given up to the player by anybody else, never the other way round', () => {
    const { haul } = grip()
    const [player, other] = [body(), body('keeper')]
    expect(haul.begin(other)).not.toBeNull()
    expect(haul.open()).toBe(true)
    expect(haul.begin(player)).not.toBeNull()
    expect(other.hold).toBeNull()
    expect(haul.begin(other)).toBeNull()
  })

  it('can be set without anybody noticing an arrival', () => {
    const { haul, arrived } = grip()
    haul.set(2)
    pass(haul, body(), 0.5)
    expect(haul.value).toBe(2)
    expect(arrived).toEqual([])
  })
})

describe('Ropes', () => {
  function yard(count = 2): { coil: Coil; posts: Post[]; told: string[][]; ends: Set<Reachable> } {
    const told: string[][] = []
    const ends = new Set<Reachable>()
    const posts = ['a', 'b', 'c'].map((id, i) => new Post({ id, at: new THREE.Vector3(4, 0.8, i * 3) }))
    const coil = new Coil(
      { id: 'coil', color: '#aa3333', at: new THREE.Vector3(0, 0.5, 0), count, accepts: (id) => id !== 'c', changed: (t) => told.push([...t]) },
      new THREE.Scene(),
      () => 0,
      silent,
      (end) => {
        ends.add(end)
        return () => void ends.delete(end)
      },
    )
    return { coil, posts, told, ends }
  }

  it('tells which posts it leads to, and never leads to one twice', () => {
    const { coil, posts, told } = yard()
    const by = body()
    coil.begin(by)
    ;(posts[0] as Post).receive(coil.ropes[0] as never, by)
    coil.begin(by)
    const second = coil.ropes[1] as never
    expect((posts[0] as Post).takes(second)).toBe(false)
    expect((posts[2] as Post).takes(second)).toBe(false)
    ;(posts[1] as Post).receive(second, by)
    expect(told).toEqual([['a'], ['a', 'b']])
    expect(coil.open()).toBe(false)
  })

  it('a tied end can be taken again; let go, the rope runs home', () => {
    const { coil, posts, told, ends } = yard()
    const by = body()
    coil.begin(by)
    ;(posts[0] as Post).receive(coil.ropes[0] as never, by)
    expect(ends.size).toBe(1)
    const rope = [...ends][0] as Reachable
    rope.begin(by)
    expect(told[told.length - 1]).toEqual([])
    ;(by.busy as unknown as { drop(): void }).drop()
    for (let i = 0; i < 60; i++) coil.tick(DT)
    expect(coil.ropes).toHaveLength(0)
    expect(by.busy).toBeNull()
  })
})

describe('Things that are carried', () => {
  it('go from one place to another, and both places hear of it', () => {
    const heard: string[] = []
    const socket = (id: string, x: number): Socket =>
      new Socket({ id, at: new THREE.Vector3(x, 0, 0), accepts: () => true, placed: () => heard.push(`in ${id}`), taken: () => heard.push(`out ${id}`) })
    const [a, b] = [socket('a', 0), socket('b', 5)]
    const item = new Item({ id: 'jar', kind: 'jar', object: new THREE.Object3D(), carry: 'front', radius: 0.3, height: 0.5 }, { floorAt: () => 0, block: () => () => {} }, silent)
    item.stand(a.at(new THREE.Vector3()), 0, a)
    expect(heard).toEqual([])
    const by = body()
    item.lift(by)
    expect(heard).toEqual(['out a'])
    expect(a.item).toBeNull()
    expect(b.takes(item)).toBe(true)
  })
})

describe('Beats', () => {
  it('keeps order and length whatever the step', () => {
    for (const dt of [1 / 240, 1 / 60, 1 / 20]) {
      const beats = new Beats()
      const heard: string[] = []
      let last = 0
      beats.after(0.5, () => heard.push('half'))
      beats.over(1, (u) => (last = u), 0.25)
      beats.after(1.5, () => heard.push('end'))
      let t = 0
      while (!beats.rest && t < 5) {
        beats.tick(dt)
        t += dt
      }
      expect(heard).toEqual(['half', 'end'])
      expect(last).toBe(1)
      expect(t).toBeCloseTo(1.5, 0)
    }
  })

  it('is not at rest while a step sets the next thing going', () => {
    const beats = new Beats()
    const rests: boolean[] = []
    beats.after(0, () => {
      rests.push(beats.rest)
      beats.after(0.1, () => rests.push(beats.rest))
    })
    beats.tick(DT)
    expect(beats.rest).toBe(false)
    for (let i = 0; i < 20; i++) beats.tick(DT)
    expect(beats.rest).toBe(true)
    expect(rests).toEqual([false, false])
  })
})
