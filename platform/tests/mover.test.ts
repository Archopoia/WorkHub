import { describe, expect, it } from 'vitest'
import { MOVEMENT, Mover, SolidIndex, type MoveIntent } from '@/engine/player/Mover'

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
