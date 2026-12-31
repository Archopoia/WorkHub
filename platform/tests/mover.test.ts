import { describe, expect, it } from 'vitest'
import { MOVEMENT, Mover, SolidIndex, topAt, type MoveIntent, type Solid } from '@/engine/player/Mover'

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
