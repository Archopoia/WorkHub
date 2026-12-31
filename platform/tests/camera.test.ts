import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { CameraRig, type CameraSubject, type Outlook } from '@/engine/CameraRig'
import type { InputFrame } from '@/engine/input/Input'
import { SolidIndex, type Solid } from '@/engine/player/Mover'

const DT = 1 / 60
const none: InputFrame = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 }
const flat = { heightAt: () => 0 }
/** Fastest turn that everybody can bear, radians per second. */
const EASY = (45 * Math.PI) / 180

function setUp(solids: readonly Solid[] = []): { rig: CameraRig; subject: CameraSubject; run(seconds: number, input?: InputFrame, each?: () => void): void } {
  const index = new SolidIndex()
  for (const s of solids) index.add(s)
  const rig = new CameraRig(flat, index)
  rig.resize(1600, 900)
  const subject: CameraSubject = { position: new THREE.Vector3(0, 0, 0), yaw: 0, speed: 0, skiffing: false }
  rig.snap(subject)
  return {
    rig,
    subject,
    run: (seconds, input = none, each) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        rig.update(DT, subject, input)
        each?.()
      }
    },
  }
}

describe('Camera with an outlook', () => {
  const outlook: Outlook = { to: new THREE.Vector3(10, 0, -10), back: 9, rise: 2.4, pitch: -0.38 }

  it('steps back, rises and turns to the work, slowly enough for everybody', () => {
    const { rig, run } = setUp()
    run(1)
    const near = rig.camera.position.clone()
    rig.outlook = outlook
    let last = rig.yaw
    let fastest = 0
    run(6, none, () => {
      fastest = Math.max(fastest, Math.abs(rig.yaw - last) / DT)
      last = rig.yaw
    })
    expect(Math.hypot(rig.camera.position.x, rig.camera.position.z)).toBeGreaterThan(Math.hypot(near.x, near.z) + 1.5)
    expect(rig.camera.position.y).toBeGreaterThan(near.y + 3)
    expect(rig.yaw).toBeCloseTo(Math.PI / 4, 1)
    expect(rig.pitch).toBeCloseTo(-0.38, 2)
    expect(fastest).toBeLessThan(EASY)
  })

  it('gives back the tilt it has changed, unless the player tilted the view themselves', () => {
    const { rig, run } = setUp()
    run(1)
    const before = rig.pitch
    rig.outlook = outlook
    run(5)
    rig.outlook = null
    run(4)
    expect(rig.pitch).toBeCloseTo(before, 1)
    rig.outlook = outlook
    run(5)
    run(0.2, { ...none, lookY: 0.02 })
    const chosen = rig.pitch
    rig.outlook = null
    run(4)
    expect(rig.pitch).toBeCloseTo(chosen, 5)
  })

  it('leaves the view alone once the player has turned it, until they get back to work', () => {
    const { rig, subject, run } = setUp()
    rig.outlook = outlook
    run(0.3, { ...none, lookX: -0.05 })
    const chosen = rig.yaw
    run(8)
    expect(rig.yaw).toBeCloseTo(chosen, 5)
    subject.speed = 3
    run(6)
    expect(rig.yaw).toBeGreaterThan(chosen + 0.3)
  })

  it('never turns by itself for people who asked for a calm picture, but still steps back', () => {
    const { rig, run } = setUp()
    rig.calm = true
    rig.outlook = outlook
    run(6)
    expect(rig.yaw).toBe(0)
    expect(rig.camera.position.z).toBeGreaterThan(8)
  })
})

const post = (x: number, z: number, radius = 0.1): Solid => ({ x, z, radius, bottom: -1, top: 4 })
const box = (x: number, z: number, hx: number, hz: number, bottom: number, top: number): Solid => ({ x, z, half: [hx, hz], bottom, top })
const row = (n: number, of: (i: number) => Solid): Solid[] => Array.from({ length: n }, (_, i) => of(i))

/** How far a point is from the nearest of these things, metres; negative inside one. */
function gap(solids: readonly Solid[], p: THREE.Vector3): number {
  return Math.min(
    ...solids.map((s) => {
      const beside = s.radius !== undefined ? Math.hypot(p.x - s.x, p.z - s.z) - s.radius : Math.max(Math.abs(p.x - s.x) - (s.half?.[0] ?? 0), Math.abs(p.z - s.z) - (s.half?.[1] ?? 0))
      return Math.max(beside, s.bottom - p.y, p.y - s.top)
    }),
  )
}

interface Walk {
  /** Direction of the walk; the view looks along 0 at first. */
  heading?: number
  from?: readonly [number, number]
  seconds?: number
  speed?: number
  /** Pictures per second. */
  rate?: number
  ground?: (x: number, z: number) => number
}

/** Walks somebody along a line and reports how the eye moved, seen from them. */
function walk(solids: readonly Solid[], { heading = 0, from = [0, 0], seconds = 6, speed = 3.4, rate = 60, ground = () => 0 }: Walk = {}): { shortest: number; longest: number; fastest: number; near: number; path: THREE.Vector3[]; above: number } {
  const index = new SolidIndex()
  for (const s of solids) index.add(s)
  const rig = new CameraRig({ heightAt: ground }, index)
  rig.resize(1600, 900)
  const subject: CameraSubject = { position: new THREE.Vector3(from[0], ground(...from), from[1]), yaw: 0, speed: 0, skiffing: false }
  rig.snap(subject)
  for (let i = 0; i < rate; i++) rig.update(1 / rate, subject, none)
  subject.speed = speed
  const report = { shortest: Infinity, longest: 0, fastest: 0, near: Infinity, path: [] as THREE.Vector3[], above: Infinity }
  let last: THREE.Vector3 | null = null
  for (let i = 0; i < seconds * rate; i++) {
    const p = subject.position
    p.x += (Math.sin(heading) * speed) / rate
    p.z -= (Math.cos(heading) * speed) / rate
    p.y = ground(p.x, p.z)
    rig.update(1 / rate, subject, none)
    const eye = rig.camera.position
    const seen = eye.clone().sub(p)
    // The body starts at full speed, which nobody does; what the eye does about that is left out.
    if (last && i > rate / 4) {
      const length = Math.hypot(seen.x, seen.y - 1.62, seen.z)
      report.shortest = Math.min(report.shortest, length)
      report.longest = Math.max(report.longest, length)
      report.fastest = Math.max(report.fastest, seen.distanceTo(last) * rate)
      report.near = Math.min(report.near, gap(solids, eye))
      report.above = Math.min(report.above, eye.y - ground(eye.x, eye.z))
    }
    last = seen
    report.path.push(eye.clone())
  }
  return report
}

describe('Camera among posts and walls', () => {
  it('goes round thin posts at arm’s length instead of coming in for them', () => {
    const cases: Array<[Solid[], Walk]> = [
      [row(14, (i) => post(0.45, 2 - i * 3)), {}],
      [row(14, (i) => post(0, 2 - i * 3, 0.14)), {}],
      [row(14, (i) => post(0.3, 2 - i * 3, 0.3)), { speed: 6.6 }],
      [row(12, (i) => post(-8 + i * 2, 3)), { heading: Math.PI / 2, from: [-8, 0] }],
    ]
    for (const [posts, way] of cases) {
      const { shortest, longest, fastest, near } = walk(posts, way)
      expect(longest - shortest).toBeLessThan(0.5)
      expect(fastest).toBeLessThan(4)
      expect(near).toBeGreaterThan(0.2)
    }
    // Posts that cross the view just where the eye is are let through, without dragging it along.
    const across = walk(row(12, (i) => post(-8 + i * 2, 6.1, 0.14)), { heading: Math.PI / 2, from: [-8, 0] })
    expect(across.longest - across.shortest).toBeLessThan(0.5)
    expect(across.fastest).toBeLessThan(4)
  })

  it('stays where it is between two walls that lean towards one another', () => {
    // Slabs that come closer with every layer, and never quite in line, as builders lay them.
    const walls = [1, -1].flatMap((side) => row(60, (n) => {
      const layer = Math.floor(n / 6)
      const i = n % 6
      return box(side * (1.9 - layer * 0.17 + 0.03 * Math.sin(i * 2 + side)), 2 - i * 4, 0.3, 2, 0.6 * layer - 0.6, 0.6 * layer + 0.05)
    }))
    for (const [x, rate] of [[0, 60], [0.5, 60], [-0.4, 60], [0, 20]] as const) {
      const { shortest, longest, fastest, near } = walk(walls, { from: [x, 6], seconds: 7, rate })
      expect(longest - shortest).toBeLessThan(0.3)
      expect(fastest).toBeLessThan(4)
      expect(near).toBeGreaterThan(0.25)
    }
  })

  it('comes in for a wall in time, is never inside it, and does not pump along a row of columns', () => {
    const columns = row(5, (i) => post(i * 3, 3, 0.6))
    const { shortest, longest, near, fastest } = walk(columns, { heading: Math.PI / 2, from: [-6, 0], seconds: 7 })
    expect(longest).toBeGreaterThan(6)
    expect(shortest).toBeLessThan(2.6)
    expect(near).toBeGreaterThan(0.3)
    expect(fastest).toBeLessThan(40)
    const along = walk(columns, { heading: Math.PI / 2, from: [0, 0], seconds: 3.4 })
    expect(along.longest - along.shortest).toBeLessThan(0.8)
  })

  it('has a wall beside the shoulder take its place, not cut through it', () => {
    const wall = [box(0.85, -10, 0.3, 30, -1, 6)]
    const { path, near } = walk(wall)
    expect(near).toBeGreaterThan(0.3)
    expect(Math.max(...path.map((p) => p.x))).toBeLessThan(0.25)
    // Whichever way the player looks meanwhile.
    const { rig, run } = setUp(wall)
    run(8, { ...none, lookX: 0.02 }, () => expect(gap(wall, rig.camera.position)).toBeGreaterThan(0.2))
  })

  it('looks under a lintel, over a low wall and over the crest of a dune', () => {
    const gate = [box(0, -8, 2, 0.4, 2.4, 4), box(1.6, -8, 0.6, 0.4, 0, 2.4), box(-1.6, -8, 0.6, 0.4, 0, 2.4)]
    const wall = [box(0, 1, 6, 0.2, -1, 2.2)]
    const dunes = (_: number, z: number): number => 1.6 * Math.sin(z / 5) + 0.5 * Math.sin(z / 1.9)
    for (const [solids, way] of [[gate, {}], [wall, {}], [[], { ground: dunes, seconds: 12 }]] as const) {
      const { shortest, fastest, above } = walk(solids, way)
      expect(shortest).toBeGreaterThan(5.5)
      expect(fastest).toBeLessThan(8)
      expect(above).toBeGreaterThan(0.3)
    }
  })

  it('shows the same on a machine that draws few pictures', () => {
    const solids = [...row(8, (i) => post(0.1, 1 - i * 4, 0.14)), box(0, -9, 3, 0.4, 2.5, 4)]
    const [fast, slow] = [60, 20].map((rate) => walk(solids, { rate }).path) as [THREE.Vector3[], THREE.Vector3[]]
    for (let i = 5; i < slow.length; i++) expect((slow[i] as THREE.Vector3).distanceTo(fast[i * 3 + 2] as THREE.Vector3)).toBeLessThan(0.2)
  })
})

describe('Camera for everybody', () => {
  /** Turns of the picture in every sixtieth of a second, radians per second. */
  function turns(run: (seconds: number, input?: InputFrame, each?: () => void) => void, rig: CameraRig, seconds: number): number[] {
    const last = rig.camera.quaternion.clone()
    const all: number[] = []
    run(seconds, none, () => {
      all.push(last.angleTo(rig.camera.quaternion) / DT)
      last.copy(rig.camera.quaternion)
    })
    return all
  }

  it('never turns by itself faster than 45 degrees a second', () => {
    const causes: Array<(rig: CameraRig, subject: CameraSubject) => void> = [
      (rig) => rig.glance(new THREE.Vector3(-3, 4, 9), 3),
      (rig) => (rig.brace = Math.PI),
      (rig) => (rig.outlook = { to: new THREE.Vector3(1, 0, 10), back: 9, rise: 2, pitch: -0.7 }),
      (_, subject) => Object.assign(subject, { yaw: 2.6, speed: 3.4 }),
      (_, subject) => Object.assign(subject, { yaw: 3, speed: 20, skiffing: true }),
    ]
    for (const cause of causes) {
      const { rig, subject, run } = setUp()
      cause(rig, subject)
      const all = turns(run, rig, 8)
      expect(Math.max(...all)).toBeGreaterThan(0.3)
      expect(Math.max(...all)).toBeLessThan(EASY)
    }
    // Something low comes between the eye and the body.
    const { rig, subject, run } = setUp([box(0, 6, 9, 0.3, -1, 2.3)])
    subject.position.z = 5
    expect(Math.max(...turns(run, rig, 4))).toBeLessThan(EASY)
  })

  it('glides to a composed picture and back, or cuts, but does not whirl', () => {
    for (const [x, z, ease] of [[3, -14, 1.1], [-7, 9, 0.9], [2, 12, 4]] as const) {
      const { rig, run } = setUp()
      rig.shot({ position: new THREE.Vector3(x, 3, z), lookAt: new THREE.Vector3(0, 1, 0), ease })
      const there = turns(run, rig, 7)
      expect(rig.camera.position.distanceTo(new THREE.Vector3(x, 3, z))).toBeLessThan(0.01)
      rig.release()
      const back = turns(run, rig, 4)
      for (const way of [there, back]) expect(way.filter((t) => t > EASY).length).toBeLessThanOrEqual(1)
      expect(rig.inShot).toBe(false)
      expect(rig.camera.position.length()).toBeLessThan(8)
    }
  })

  it('keeps the head still however fast the feet go', () => {
    const heights = walk([], { speed: 6.6 }).path.map((p) => p.y)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.001)
  })

  it('shows an angle between 50 and 70 degrees on every screen, and as much on a narrow one from farther back', () => {
    const far: number[] = []
    for (const [w, h] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1600, 900], [3440, 1440]] as const) {
      const { rig, subject, run } = setUp()
      rig.resize(w, h)
      run(3)
      far.push(rig.camera.position.length())
      expect(rig.camera.fov).toBeGreaterThanOrEqual(50)
      expect(rig.camera.fov).toBeLessThanOrEqual(70.01)
      // What lies 1.4 m to either side of the body is in the picture everywhere.
      rig.camera.updateMatrixWorld()
      const edge = new THREE.Vector3(1.4, 0, 0).project(rig.camera)
      expect(Math.abs(edge.x)).toBeLessThan(1)
      expect(Math.abs(edge.y)).toBeLessThan(1)
      Object.assign(subject, { skiffing: true, speed: 27 })
      run(3)
      expect(rig.camera.fov).toBeLessThanOrEqual(70.01)
    }
    expect(far[1]).toBeGreaterThan((far[4] as number) + 1)
  })

  it('gives upright screens more ground and less sky, and leaves wide ones and the spyglass alone', () => {
    const seen = (w: number, h: number, lens = false): { horizon: number; tilt: number } => {
      const { rig, run } = setUp()
      rig.resize(w, h)
      rig.lens = lens
      run(3)
      rig.camera.updateMatrixWorld()
      const horizon = (1 - new THREE.Vector3(0, rig.camera.position.y, -4000).project(rig.camera).y) / 2
      return { horizon, tilt: rig.camera.rotation.x - rig.pitch }
    }
    const [wide, upright] = [seen(1600, 900), seen(390, 844)]
    expect(upright.horizon).toBeLessThan(0.36)
    expect(upright.horizon).toBeGreaterThan(0.2)
    expect(upright.tilt).toBeLessThan(-0.05)
    for (const { tilt } of [wide, seen(844, 390), seen(1600, 900, true), seen(390, 844, true)]) expect(tilt).toBeCloseTo(0, 4)
  })

  it('does without turning, widening and gliding for people who asked for a steadier camera', () => {
    const { rig, subject, run } = setUp()
    rig.calm = true
    rig.glance(new THREE.Vector3(-3, 1, 9))
    rig.brace = 2
    Object.assign(subject, { skiffing: true, speed: 27, yaw: 2 })
    const all = turns(run, rig, 4)
    expect(Math.max(...all)).toBe(0)
    expect(rig.camera.fov).toBeCloseTo(55)
    const before = rig.camera.position.clone()
    rig.kick(1)
    run(DT)
    expect(rig.camera.position.distanceTo(before)).toBeLessThan(0.001)
    rig.shot({ position: new THREE.Vector3(4, 3, 4), lookAt: new THREE.Vector3(), ease: 3 })
    run(DT)
    expect(rig.camera.position.x).toBeCloseTo(4)
  })

  it('lets the player turn at once, whatever it was doing itself', () => {
    const { rig, run } = setUp()
    rig.glance(new THREE.Vector3(9, 1, 0), 5)
    run(0.5)
    const before = rig.yaw
    run(DT, { ...none, lookX: -0.4 })
    expect(rig.yaw).toBeCloseTo(before - 0.4, 5)
    run(1)
    expect(rig.yaw).toBeCloseTo(before - 0.4, 5)
  })

  it('knows what lies under a point of the picture', () => {
    const { rig, run } = setUp()
    rig.resize(844, 390)
    run(0.5)
    rig.camera.updateMatrixWorld()
    const thing = new THREE.Vector3(1.5, 0.4, -3)
    const on = thing.clone().project(rig.camera)
    const ray = rig.ray(((on.x + 1) / 2) * 844, ((1 - on.y) / 2) * 390)
    expect(ray.distanceToPoint(thing)).toBeLessThan(0.001)
  })
})
