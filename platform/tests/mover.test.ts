import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { MOVEMENT, Mover, pushOut, SolidIndex, topAt, type MoveIntent, type Solid } from '@/engine/player/Mover'
import { Guide } from '@/engine/player/Guide'
import { skirt } from '@/engine/player/skirt'

const DT = 1 / 60
const still: MoveIntent = { x: 0, z: 0, run: false, jump: false, jumpHeld: false }
const north: MoveIntent = { ...still, z: -1 }
const flat = { heightAt: () => 0 }

function run(mover: Mover, intent: MoveIntent, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    mover.step(intent, DT)
    each?.()
  }
}

describe('Mover on foot', () => {
  it('walks and runs at the published speeds', () => {
    const m = new Mover(flat, new SolidIndex())
    m.place(0, 0, 0)
    run(m, north, 1)
    expect(m.speed).toBeCloseTo(MOVEMENT.walk, 2)
    run(m, { ...north, run: true }, 1)
    expect(m.speed).toBeCloseTo(MOVEMENT.run, 2)
  })

  it('jumps about a metre and comes back down', () => {
    const m = new Mover(flat, new SolidIndex())
    m.place(0, 0, 0)
    let top = 0
    m.step({ ...still, jump: true, jumpHeld: false }, DT)
    run(m, still, 1, () => (top = Math.max(top, m.position.y)))
    expect(top).toBeGreaterThan(1)
    expect(top).toBeLessThan(1.4)
    expect(m.grounded).toBe(true)
    expect(m.position.y).toBe(0)
  })

  it('glides off a cliff when jump is held and falls when it is not', () => {
    const cliff = { heightAt: (_x: number, z: number) => (z < -5 ? 0 : 40) }
    const fallFor = (held: boolean): { mode: string; y: number; far: number } => {
      const m = new Mover(cliff, new SolidIndex())
      m.place(0, 0, 0)
      run(m, { ...north, run: true }, 0.7)
      m.step({ ...north, run: true, jump: true, jumpHeld: held }, DT)
      run(m, { ...north, run: true, jumpHeld: held }, 1.6)
      return { mode: m.mode, y: m.position.y, far: -m.position.z }
    }
    const glide = fallFor(true)
    const fall = fallFor(false)
    expect(glide.mode).toBe('glide')
    expect(fall.mode).toBe('air')
    expect(glide.y).toBeGreaterThan(fall.y + 8)
    expect(glide.far).toBeGreaterThan(fall.far)
  })

  it('stands on a walkable box, is stopped by a wall, passes under a high one', () => {
    const solids = new SolidIndex()
    solids.add({ x: 0, z: -4, half: [2, 1], bottom: 0, top: 0.4, walkable: true })
    solids.add({ x: 0, z: -10, half: [4, 0.5], bottom: 0, top: 3 })
    const m = new Mover(flat, solids)
    m.place(0, 0, 0)
    let highest = 0
    run(m, north, 4, () => (highest = Math.max(highest, m.position.y)))
    expect(highest).toBeCloseTo(0.4, 5)
    expect(m.position.z).toBeGreaterThan(-9.5 + MOVEMENT.radius - 0.02)

    const bridge = new SolidIndex()
    bridge.add({ x: 0, z: -4, half: [4, 1], bottom: 3, top: 3.5, walkable: true })
    const under = new Mover(flat, bridge)
    under.place(0, 0, 0)
    run(under, north, 3)
    expect(under.position.z).toBeLessThan(-8)
    expect(under.position.y).toBe(0)
  })
})

describe('Mover on tops that are not level', () => {
  /** A terrace two metres high with a pool of eight steps sunk into it. */
  const garden: Solid = {
    x: 0,
    z: -12,
    half: [9, 6],
    bottom: -2,
    top: 2,
    walkable: true,
    relief: (x, z) => {
      const d = Math.max(Math.abs(x), Math.abs(z))
      return 2 - 0.22 * Math.min(8, Math.max(0, Math.ceil((4.1 - d) / 0.42)))
    },
  }
  const withGarden = (yaw = 0): Mover => {
    const solids = new SolidIndex()
    solids.add({ ...garden, yaw })
    return new Mover(flat, solids)
  }

  it('walks down into a pool and up the other side without ever leaving the ground', () => {
    const m = withGarden()
    m.place(0, -7, 0)
    expect(m.position.y).toBe(2)
    let lowest = 2
    let air = 0
    run(m, north, 3, () => {
      lowest = Math.min(lowest, m.position.y)
      if (!m.grounded) air++
    })
    expect(lowest).toBeCloseTo(2 - 8 * 0.22, 6)
    expect(air).toBe(0)
    expect(m.position.z).toBeLessThan(-15.5)
    expect(m.position.y).toBeCloseTo(2, 6)
  })

  it('runs through it as well, and stands on every step', () => {
    const m = withGarden()
    m.place(0, -7, 0)
    const heights = new Set<number>()
    run(m, { ...north, run: true }, 1.5, () => heights.add(Math.round(m.position.y * 100) / 100))
    expect(m.position.y).toBeCloseTo(2, 6)
    expect(heights.size).toBe(9)
  })

  it('is stopped by the outer wall, however low the pool behind it', () => {
    const m = withGarden()
    m.place(0, 0, 0)
    run(m, north, 4)
    expect(m.position.z).toBeCloseTo(-6 + MOVEMENT.radius, 1)
    expect(m.position.y).toBe(0)
  })

  it('knows the height of a turned surface', () => {
    const turned: Solid = { ...garden, yaw: Math.PI / 2, relief: (x) => (x > 0 ? 1 : 2) }
    // A solid turned by a quarter has its own +x pointing to the world's -z.
    expect(topAt(turned, 0, -14)).toBe(1)
    expect(topAt(turned, 0, -10)).toBe(2)
  })
})

describe('Mover on the skiff', () => {
  it('reaches cruising speed on the flat and stops when nobody steers', () => {
    const m = new Mover(flat, new SolidIndex())
    m.place(0, 0, 0)
    m.toggleSkiff()
    run(m, north, 6)
    expect(m.mode).toBe('skiff')
    expect(m.speed).toBeGreaterThan(12)
    expect(m.speed).toBeLessThanOrEqual(MOVEMENT.skiffMax)
    run(m, still, 8)
    expect(m.speed).toBeLessThan(1)
  })
})

describe('Jumping under something', () => {
  it('ends the jump at the head and leaves the body where it is', () => {
    const solids = new SolidIndex()
    solids.add({ x: 0.3, z: 0, half: [1, 1], bottom: 2.1, top: 2.6 })
    const m = new Mover(flat, solids)
    m.place(0, 0, 0)
    let top = 0
    m.step({ ...still, jump: true }, DT)
    run(m, still, 1, () => (top = Math.max(top, m.position.y)))
    expect(top + MOVEMENT.height).toBeLessThanOrEqual(2.1)
    expect(Math.hypot(m.position.x, m.position.z)).toBeLessThan(1e-6)
    expect(m.grounded).toBe(true)
  })
})

describe('Walking past things', () => {
  /** Walks towards (0, -10) like somebody in the story, and tells how close to the goal and to the obstacle they came. */
  const walk = (solids: SolidIndex, x = 0): { reached: boolean; touched: number } => {
    const p = new THREE.Vector3(x, 0, 0)
    let touched = 0
    for (let i = 0; i < 8 / DT; i++) {
      const [gx, gz] = [0 - p.x, -10 - p.z]
      const d = Math.hypot(gx, gz)
      if (d < 0.3) return { reached: true, touched }
      const [dx, dz] = skirt(solids, p, gx / d, gz / d, 0.3, d)
      p.x += dx * 1.6 * DT
      p.z += dz * 1.6 * DT
      pushOut(solids, p, 0.3, MOVEMENT.height, MOVEMENT.stepUp, () => touched++)
    }
    return { reached: false, touched }
  }

  it('goes around a post, a jar and a crate without touching them', () => {
    for (const thing of [{ radius: 0.12 }, { radius: 0.9 }, { half: [0.5, 0.5] as const }]) {
      for (const x of [-0.4, 0, 0.4]) {
        const solids = new SolidIndex()
        solids.add({ x: 0, z: -5, ...thing, bottom: 0, top: 1.6 })
        const { reached, touched } = walk(solids, x)
        expect(reached).toBe(true)
        expect(touched).toBeLessThan(6)
      }
    }
  })

  it('walks right up to what it wants to reach', () => {
    const solids = new SolidIndex()
    solids.add({ x: 0, z: -10.6, radius: 0.12, bottom: 0, top: 1.6 })
    expect(walk(solids).reached).toBe(true)
  })

  it('leaves what is far below or above alone', () => {
    const solids = new SolidIndex()
    solids.add({ x: 0, z: -5, radius: 0.4, bottom: 2.4, top: 3 })
    const p = new THREE.Vector3(0, 0, -4)
    expect(skirt(solids, p, 0, -1, 0.3)).toEqual([0, -1])
  })

  it('takes the side with room when a wall leaves none on the nearer one', () => {
    const solids = new SolidIndex()
    solids.add({ x: 0, z: -5, radius: 0.3, bottom: 0, top: 1.6 })
    solids.add({ x: 2.45, z: -5, half: [1.7, 3], bottom: 0, top: 3 })
    // The post stands to the left of the way: without the wall one would pass on its right.
    const { reached, touched } = walk(solids, 0.35)
    expect(reached).toBe(true)
    expect(touched).toBeLessThan(6)
  })

  it('somebody who is led finds the way out of a corner between a post and the stairs', () => {
    const solids = new SolidIndex()
    for (let i = 0; i < 8; i++) solids.add({ x: 2.2, z: -0.3 - i * 0.36, half: [1.9 - i * 0.035, 0.21], bottom: -2, top: 0.18 * (i + 1), walkable: true })
    solids.add({ x: -0.3, z: 0, radius: 0.33, bottom: 0, top: 2.4 })
    const m = new Mover(flat, solids)
    m.place(0, -0.7, 0)
    const guide = new Guide([{ x: 2.2, z: 0.9 }], 0.6)
    let t = 0
    for (; t < 12; t += DT) {
      const s = guide.step(m.position.x, m.position.z, m.speed, DT)
      if (s.done) break
      const [x, z] = skirt(solids, m.position, s.x, s.z, MOVEMENT.radius, s.left)
      m.step({ x, z, run: false, jump: false, jumpHeld: false }, DT)
    }
    expect(t).toBeLessThan(8)
  })
})
