import * as THREE from 'three'
import { FLAT, type Assembly, type Vec } from '@/engine/kit/furnishing/craft'
import { blade, curve, hoop, pillow, plate, rod, tube } from '@/engine/kit/furnishing/forms'
import { PAINT } from '@/engine/kit/paint'
import { creased } from '@/engine/kit/rocks'
import { ink } from '@/engine/render/InkMaterial'
import { disc, limb, spike, trunk, vessel, type Profile } from './shapes'
import { asThing, piece, thing, type Thing } from './thing'

/** What people find in their beds at night: eight things nobody wants, all of them about as long as an arm. */

/** An arched bramble that can roll like a wheel. It has one blossom, which makes it no better. */
export function thornBranch(): Thing {
  const stem: readonly Vec[] = [[-0.43, 0.03, 0], [-0.36, 0.33, 0.05], [-0.1, 0.6, 0], [0.2, 0.62, -0.05], [0.42, 0.4, 0], [0.4, 0.12, 0.05]]
  return thing('thornBranch', {}, { carry: 'front', radius: 0.3, height: 0.8, stuff: 'wood', weight: 0.15, grips: [[0.25, 0.58, -0.04], [-0.25, 0.48, 0.03]], hook: [0.02, 0.64, -0.02] }, (a) => {
    a.add(limb(stem, 0.05, 0.026, 8, 16), PAINT.bark)
    const line = curve(stem, 40)
    // Thorns stand out to either side of the arch, so that they show from in front.
    for (const [i, side, lean] of [[3, -1, 0.2], [7, 1, -0.3], [10, -1, 0.5], [14, -1, -0.2], [17, 1, 0.3], [20, -1, 0.1], [24, 1, -0.3], [27, -1, 0.4], [31, -1, -0.2], [34, 1, 0.2]] as const) {
      const at = line[i] as Vec
      const next = line[i + 1] as Vec
      const [dx, dy] = [next[0] - at[0], next[1] - at[1]]
      a.add(spike(at, [side * dy + dx * 0.5, -side * dx + dy * 0.5, lean * 0.05], 0.17 + (i % 3) * 0.015, 0.034, 5), PAINT.crimson)
    }
    a.add(limb([[-0.36, 0.33, 0.05], [-0.42, 0.45, 0.1], [-0.5, 0.52, 0.1]], 0.024, 0.014, 6, 5), PAINT.bark)
    for (const [x, y, z, turn] of [[-0.5, 0.52, 0.1, 0.9], [-0.47, 0.5, 0.1, -0.5], [0.4, 0.14, 0.05, 2.6]] as const) a.add(blade(0.16, 0.1, 0.3, 0.3, 4), PAINT.jade, { side: THREE.DoubleSide }, { at: [x, y, z], turn: [0.2, 0, turn] })
    const bloom = a.within({ at: [0.42, 0.42, 0.05], turn: [0.35, 0.3, 0] })
    for (let i = 0; i < 5; i++) bloom.add(pillow(0.085, 0.13, 0.035, 0, undefined, 9), PAINT.rose, FLAT, { at: [Math.sin(i * 1.257) * 0.065, Math.cos(i * 1.257) * 0.065, 0], turn: [0, 0, -i * 1.257] })
    bloom.add(new THREE.SphereGeometry(0.035, 8, 6), PAINT.gold, FLAT, { at: [0, 0, 0.02] })
  })
}

/** One finger of a claw: thick where it is hinged, bent inwards to a point. */
function finger(size: number, bend: number): THREE.BufferGeometry {
  return trunk([[bend * 0.1 * size, 0, 0], [bend * 0.3 * size, 0.2 * size, 0], [bend * 0.26 * size, 0.42 * size, 0], [bend * 0.02 * size, 0.58 * size, 0]], [0.14 * size, 0.135 * size, 0.095 * size, 0.01], 9, 9)
}

/** A crab with one claw too large for it, which it carries before it like a boxer. */
export function crab(): Thing & { pinch(): void } {
  const shell = PAINT.coral
  const root = new THREE.Group()
  const legs = [-1, 1].map((s) => {
    const side = new THREE.Group()
    side.position.set(s * 0.17, 0.26, 0)
    side.add(
      piece('crab.legs', { s }, (a) => {
        for (const [i, z] of [-0.13, 0, 0.13].entries()) a.add(trunk([[0, 0, z * 0.7], [s * 0.13, 0.1 - i * 0.015, z], [s * (0.24 - i * 0.02), -0.04, z * 1.2], [s * (0.29 - i * 0.02), -0.255, z * 1.35]], [0.035, 0.036, 0.024, 0.006], 6, 8), i % 2 ? shell : PAINT.terracotta)
      }),
    )
    root.add(side)
    return side
  })
  root.add(
    piece('crab.body', {}, (a) => {
      a.add(
        pillow(0.5, 0.24, 0.36, 0.1, (p) => {
          p.y *= p.y > 0 ? 1.05 : 0.7
        }, 16),
        (c) => (c.y < -0.03 ? PAINT.cream : shell),
        FLAT,
        { at: [0, 0.29, 0] },
      )
      for (const [x, y, r] of [[-0.12, 0.39, 0.035], [0.02, 0.41, 0.045], [0.14, 0.385, 0.028]] as const) a.add(new THREE.SphereGeometry(r, 8, 5), PAINT.crimson, FLAT, { at: [x, y, -0.02], size: [1, 0.5, 1] })
      a.add(limb([[-0.07, 0.26, 0.17], [0, 0.245, 0.19], [0.07, 0.26, 0.17]], 0.012, 0.012, 5, 5), PAINT.night)
    }),
  )
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group()
    eye.position.set(s * 0.075, 0.36, 0.12)
    eye.add(
      piece('crab.eye', { s }, (a) => {
        a.add(rod([0, 0, 0], [s * 0.02, 0.17, 0.02], 0.016, 0.014, 6), shell)
        a.add(new THREE.SphereGeometry(0.045, 10, 7), PAINT.bone, FLAT, { at: [s * 0.02, 0.2, 0.02] })
        a.add(disc(0.024, 0.02, 9), PAINT.night, FLAT, { at: [s * 0.02, 0.2, 0.062] })
      }),
    )
    root.add(eye)
    return eye
  })
  const claw = (big: boolean): { arm: THREE.Group; jaw: THREE.Group } => {
    const s = big ? -1 : 1
    const size = big ? 0.62 : 0.3
    const arm = new THREE.Group()
    arm.position.set(s * 0.2, 0.3, 0.1)
    arm.add(
      piece('crab.claw', { big }, (a) => {
        a.add(limb([[0, 0, 0], [s * 0.13, 0.02, 0.06], [s * (big ? 0.17 : 0.13), big ? 0.12 : 0.08, 0.08]], 0.045, 0.04, 7, 6), PAINT.terracotta)
        const [x, y] = [s * (big ? 0.17 : 0.13), big ? 0.11 : 0.07]
        a.add(pillow(0.62 * size, 0.5 * size, 0.42 * size, 0.05, undefined, 14), shell, FLAT, { at: [x, y + 0.12 * size, 0.08] })
        a.add(finger(size, -1), shell, FLAT, { at: [x, y + 0.24 * size, 0.08] })
      }),
    )
    const jaw = new THREE.Group()
    jaw.position.set(s * (big ? 0.17 : 0.13), (big ? 0.11 : 0.07) + 0.24 * size, 0.08)
    jaw.add(piece('crab.jaw', { big }, (a) => a.add(finger(size * 0.92, 1), PAINT.crimson, FLAT)))
    arm.add(jaw)
    root.add(arm)
    return { arm, jaw }
  }
  const big = claw(true)
  const small = claw(false)
  let snap = 0
  return asThing('crab', root, { carry: 'front', radius: 0.24, height: 0.7, stuff: 'clay', weight: 0.2, grips: [[0.22, 0.3, 0.05], [-0.22, 0.3, 0.05]], hook: [-0.37, 0.76, 0.18] }, {
    /** Pinches once, as somebody just found out. */
    pinch() {
      snap = 1
    },
    update(dt: number, time: number) {
      snap = Math.max(0, snap - dt * 2.4)
      const open = 0.34 + 0.16 * Math.sin(time * 1.9) - 0.5 * Math.sin(Math.PI * Math.min(1, snap * 1.4))
      big.jaw.rotation.z = -Math.max(0, open)
      small.jaw.rotation.z = -0.2 - 0.2 * Math.sin(time * 2.7 + 1)
      big.arm.rotation.z = 0.06 * Math.sin(time * 1.3) + 0.25 * snap
      small.arm.rotation.z = 0.08 * Math.sin(time * 1.6 + 2)
      eyes.forEach((eye, i) => {
        eye.rotation.z = 0.14 * Math.sin(time * 0.8 + i * 1.9)
        eye.rotation.x = 0.1 * Math.sin(time * 1.1 + i)
      })
      // It shuffles on the spot now and then.
      const shuffle = Math.max(0, Math.sin(time * 0.7)) * 0.16
      legs.forEach((side, i) => {
        side.rotation.x = shuffle * Math.sin(time * 14 + i * Math.PI)
        side.rotation.z = shuffle * 0.5 * Math.cos(time * 14 + i * Math.PI)
      })
    },
  })
}

/** A fish that has been old for some time: still astonished in front, only bones behind. */
export function oldFish(): Thing {
  const skin = PAINT.jade
  return thing('oldFish', {}, { carry: 'front', radius: 0.28, height: 0.56, stuff: 'wood', weight: 0.2, grips: [[0.24, 0.1, 0.09], [-0.26, 0.28, 0]], hook: [-0.5, 0.52, 0] }, (whole) => {
    const a = whole.within({ size: 1.18 })
    const front = a.within({ at: [0.2, 0.22, 0], turn: [0, 0, 0.28] })
    // The head is a sack with its mouth wide open towards +x.
    const head: Profile = [[0, 0], [0.09, 0.0], [0.17, 0.09], [0.185, 0.2], [0.15, 0.3], [0.1, 0.345]]
    front.add(vessel(head, 0.03, 16, 0.8), (c) => (c.z < -0.045 ? PAINT.cream : skin), FLAT, { at: [-0.15, 0, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.62] })
    front.add(hoop(0.098, 0.022, 6, 14), PAINT.rose, FLAT, { at: [0.2, 0, 0], turn: [0, 0, Math.PI / 2], size: [1, 1, 0.66] })
    front.add(spike([0.17, -0.1, 0], [1, 0.25, 0], 0.13, 0.04, 6), skin)
    front.add(disc(0.062, 0.03, 14), PAINT.bone, FLAT, { at: [0.04, 0.05, 0.105] })
    front.add(disc(0.03, 0.03, 10), PAINT.night, FLAT, { at: [0.05, 0.065, 0.118] })
    front.add(cutFin(0.2, 0.17), PAINT.turquoise, FLAT, { at: [-0.02, 0.15, 0] })
    front.add(cutFin(0.13, 0.1), PAINT.turquoise, FLAT, { at: [-0.03, -0.03, 0.12], turn: [0.3, 0.2, -1.9] })
    // Behind the gills there is nothing left but the comb.
    const spine: readonly Vec[] = [[0.08, 0.18, 0], [-0.1, 0.18, 0], [-0.28, 0.25, 0], [-0.4, 0.37, 0]]
    a.add(limb(spine, 0.034, 0.02, 7, 10), PAINT.bone)
    const line = curve(spine, 20)
    for (const [k, i] of [4, 7, 10, 13, 16].entries()) {
      const at = line[i] as Vec
      const next = line[i + 1] as Vec
      const l = 0.15 - k * 0.02
      const [dx, dy] = [next[0] - at[0], next[1] - at[1]]
      const d = Math.hypot(dx, dy)
      const [nx, ny] = [-dy / d, dx / d]
      a.add(limb([[at[0] + nx * l + 0.03, at[1] + ny * l, 0], at, [at[0] - nx * l + 0.03, at[1] - ny * l, 0]], 0.021, 0.021, 6, 6), PAINT.bone)
    }
    a.add(plate([[0.02, -0.02], [0.02, 0.03], [-0.12, 0.2], [-0.08, 0.04], [-0.18, -0.06]].reverse() as Array<[number, number]>, 0.03), PAINT.turquoise, FLAT, { at: [-0.41, 0.38, 0], turn: [0, 0, -0.35] })
  })
}

/** A fin with a jagged edge, growing along +y and leaning back. */
function cutFin(width: number, height: number): THREE.BufferGeometry {
  return plate([[width * 0.5, -0.02], [width * 0.2, height * 0.7], [-width * 0.05, height * 0.6], [-width * 0.3, height], [-width * 0.34, height * 0.62], [-width * 0.68, height * 0.75], [-width * 0.5, -0.02]], 0.028)
}

const PAIL: Profile = [[0, 0.02], [0.2, 0.02], [0.215, 0.03], [0.31, 0.56], [0.325, 0.58]]

/** A bucket that lets go of its water to both sides, in no hurry and all night long. */
export function leakyBucket(): Thing {
  const root = new THREE.Group()
  // Two holes, two jets; the left one is higher, so it reaches farther.
  const jets: ReadonlyArray<readonly Vec[]> = [
    [[-0.26, 0.36, 0.06], [-0.37, 0.36, 0.08], [-0.45, 0.24, 0.1], [-0.49, 0.03, 0.11]],
    [[0.23, 0.22, 0.08], [0.32, 0.215, 0.11], [0.38, 0.13, 0.13], [0.405, 0.03, 0.14]],
  ]
  root.add(
    piece('leakyBucket', {}, (a) => {
      a.add(vessel(PAIL, 0.022, 20), PAINT.wood, { pattern: 'plank', scale: 0.13 })
      for (const y of [0.12, 0.46]) a.add(hoop(0.212 + y * 0.18, 0.018, 5, 22), PAINT.iron, FLAT, { at: [0, y, 0] })
      a.add(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 20), PAINT.sky, FLAT, { at: [0, 0.47, 0] })
      a.add(limb([[-0.32, 0.54, 0], [-0.29, 0.8, 0], [0, 0.95, 0], [0.29, 0.8, 0], [0.32, 0.54, 0]], 0.018, 0.018, 7, 14), PAINT.iron)
      a.add(rod([-0.09, 0.945, 0], [0.09, 0.945, 0], 0.034, 0.034, 8), PAINT.coral)
      for (const s of [-1, 1]) a.add(new THREE.SphereGeometry(0.035, 8, 6), PAINT.iron, FLAT, { at: [s * 0.32, 0.54, 0] })
      for (const jet of jets) a.add(limb(jet, 0.026, 0.05, 7, 9), PAINT.sky, { pattern: 'fall', scale: 0.12 })
      for (const [x, z] of [[-0.49, 0.11], [0.405, 0.14]] as const) a.add(new THREE.CylinderGeometry(0.1, 0.12, 0.012, 14), PAINT.sky, FLAT, { at: [x, 0.006, z] })
    }),
  )
  const drops = jets.map((jet, i) => {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), ink({ color: PAINT.sky }))
    root.add(drop)
    const line = curve(jet, 12)
    return { drop, line, phase: i * 0.45 }
  })
  return asThing('leakyBucket', root, { carry: 'front', radius: 0.27, height: 0.6, stuff: 'wood', weight: 0.4, grips: [[0.275, 0.3, 0.06], [-0.275, 0.3, 0.06]], hook: [0, 0.95, 0], solids: [{ x: 0, z: 0, radius: 0.3, top: 0.6 }] }, {
    update(_dt: number, time: number) {
      for (const { drop, line, phase } of drops) {
        // A drop overtakes the jet, lands and hops once.
        const t = (time * 0.9 + phase) % 1
        const at = line[Math.min(12, Math.floor(t * 16))] as Vec
        const hop = t > 0.75 ? (t - 0.75) * 4 : 0
        drop.position.set(at[0] + hop * 0.1 * Math.sign(at[0]), at[1] + 0.03 + Math.sin(hop * Math.PI) * 0.12, at[2] + 0.04)
        drop.scale.setScalar(1 - hop * 0.6)
      }
    },
  })
}

/** A stone with a hole in it, for whoever thinks that a stone cannot be hung up. */
export function holedStone(): Thing {
  return thing('holedStone', {}, { carry: 'front', radius: 0.3, height: 0.74, stuff: 'stone', weight: 0.85, grips: [[0.33, 0.3, 0.05], [-0.33, 0.3, 0.05]], hook: [0.03, 0.55, 0], solids: [{ x: 0, z: 0, radius: 0.32, top: 0.74, walkable: true }] }, (a) => {
    const lumps = [0.19, 0.17, 0.11, 0.13, 0.09, 0.125, 0.16, 0.2, 0.17]
    const ring = lumps.map((_, i): Vec => {
      const t = (i / lumps.length) * Math.PI * 2 - Math.PI / 2 + 0.2
      const r = 0.27 + 0.03 * Math.sin(i * 2.6)
      return [Math.cos(t) * r, 0.4 + Math.sin(t) * r * 0.86, 0.03 * Math.sin(i * 2)]
    })
    a.add(creased(tube(ring, (t) => lumps[Math.round(t * (lumps.length - 1))] as number, 7, true), 0.35), (c) => (c.y > 0.6 ? PAINT.lavender : PAINT.mauve))
    for (const [x, y, r] of [[-0.29, 0.47, 0.07], [-0.33, 0.35, 0.04], [0.3, 0.2, 0.05]] as const) a.add(disc(r, 0.02, 10), PAINT.lemon, FLAT, { at: [x, y, 0.125], turn: [-0.2, x, 0] })
  })
}

/** A cockerel that knows what time it is, whatever time it is. */
export function cockerel(): Thing & { crow(): void } {
  const root = new THREE.Group()
  root.add(
    piece('cockerel.body', {}, (a) => {
      a.add(trunk([[-0.2, 0.42, 0], [-0.02, 0.36, 0], [0.16, 0.42, 0], [0.24, 0.54, 0]], [0.05, 0.18, 0.17, 0.085], 14, 10), PAINT.cream)
      // Sickle feathers, the longest on the outside.
      for (const [i, color] of [PAINT.navy, PAINT.jade, PAINT.crimson, PAINT.navy, PAINT.jade].entries()) {
        const out = i * 0.055
        a.add(
          trunk([[-0.16, 0.42, (i % 2 ? 1 : -1) * 0.03], [-0.27 - out * 0.4, 0.62 + (4 - i) * 0.05, (i % 2 ? 1 : -1) * 0.045], [-0.38 - out * 0.35, 0.68 + (3 - i) * 0.035, 0], [-0.46 - out * 0.1, 0.52 - i * 0.035 + (4 - i) * 0.02, 0]], [0.02, 0.036, 0.034, 0.008], 6, 10),
          color,
        )
      }
      for (const s of [-1, 1]) {
        a.add(pillow(0.28, 0.18, 0.07, 0.05, (p) => {
          p.y += p.x * -0.25
        }, 12), PAINT.coral, FLAT, { at: [-0.01, 0.43, s * 0.155], turn: [0, 0, 0.15] })
        const x = s * 0.05 + 0.02
        a.add(limb([[x, 0.26, s * 0.06], [x + 0.02, 0.13, s * 0.065], [x, 0.015, s * 0.065]], 0.02, 0.016, 6, 5), PAINT.gold)
        for (const t of [-0.6, 0, 0.6]) a.add(spike([x, 0.018, s * 0.065], [Math.cos(t), 0, Math.sin(t)], 0.1, 0.017, 5), PAINT.gold)
        a.add(spike([x, 0.018, s * 0.065], [-1, 0.15, 0], 0.07, 0.015, 5), PAINT.gold)
      }
    }),
  )
  const neck = new THREE.Group()
  neck.position.set(0.21, 0.5, 0)
  neck.add(
    piece('cockerel.neck', {}, (a) => {
      a.add(trunk([[0, -0.03, 0], [0.04, 0.1, 0], [0.03, 0.22, 0]], [0.105, 0.085, 0.066], 12, 6), PAINT.gold)
      a.add(new THREE.SphereGeometry(0.075, 12, 8), PAINT.crimson, FLAT, { at: [0.04, 0.27, 0] })
      a.add(plate([[0.1, 0.28], [0.115, 0.4], [0.06, 0.36], [0.045, 0.46], [-0.005, 0.38], [-0.045, 0.43], [-0.055, 0.33], [-0.09, 0.33], [-0.05, 0.25]], 0.035), PAINT.crimson)
      for (const s of [-1, 1]) {
        a.add(disc(0.02, 0.02, 9), PAINT.night, FLAT, { at: [0.065, 0.285, s * 0.068], turn: [0, s > 0 ? 0 : Math.PI, 0] })
        a.add(pillow(0.05, 0.1, 0.03, 0, undefined, 8), PAINT.crimson, FLAT, { at: [0.09, 0.18, s * 0.018] })
      }
      a.add(spike([0.095, 0.285, 0], [1, -0.05, 0], 0.11, 0.03, 6), PAINT.ochre)
    }),
  )
  const jaw = new THREE.Group()
  jaw.position.set(0.09, 0.262, 0)
  jaw.add(piece('cockerel.jaw', {}, (a) => a.add(spike([0, 0, 0], [1, -0.05, 0], 0.085, 0.02, 6), PAINT.ochre)))
  neck.add(jaw)
  root.add(neck)
  let crowing = 0
  return asThing('cockerel', root, { carry: 'front', radius: 0.2, height: 0.75, stuff: 'cloth', weight: 0.15, grips: [[0.13, 0.38, 0.16], [-0.12, 0.38, 0.14]], hook: [-0.02, 0.56, 0] }, {
    /** Stretches its neck and crows, for a second and a half. */
    crow() {
      crowing = 1.5
    },
    update(dt: number, time: number) {
      crowing = Math.max(0, crowing - dt)
      const k = Math.min(1, (1.5 - Math.abs(crowing - 0.75) * 2) * 2) * (crowing > 0 ? 1 : 0)
      // Between two calls it turns its head by jerks, as birds do.
      const look = Math.floor(time * 1.3)
      neck.rotation.set(0, (1 - k) * 0.5 * Math.sin(look * 2.4), k * 0.45 + 0.05 * Math.sin(look * 1.7))
      neck.scale.y = 1 + 0.18 * k
      jaw.rotation.z = -0.75 * k
    },
  })
}

/** A seal that comes home late and takes up all the room. */
export function seal(): Thing & { bark(): void } {
  const coat = PAINT.iron
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  body.add(
    piece('seal.body', {}, (a) => {
      a.add(trunk([[0.47, 0.3, 0], [0.38, 0.16, 0], [0.2, 0.17, 0], [-0.04, 0.2, 0], [-0.21, 0.3, 0], [-0.25, 0.46, 0]], [0.045, 0.085, 0.15, 0.2, 0.17, 0.125], 16, 16), (c) => (c.z > 0.04 && c.y < 0.26 && c.x < 0.25 ? PAINT.cream : coat))
      for (const s of [-1, 1]) {
        // The tail stands up like two hands.
        a.add(trunk([[0.45, 0.28, s * 0.02], [0.47 + s * 0.05, 0.42, s * 0.05], [0.42 + s * 0.13, 0.58, s * 0.1]], [0.035, 0.06, 0.016], 7, 7), coat, FLAT)
        a.add(trunk([[-0.16, 0.24, s * 0.14], [-0.26, 0.1, s * 0.22], [-0.42, 0.03, s * 0.27]], [0.075, 0.07, 0.02], 8, 7), coat, FLAT)
      }
    }),
  )
  const head = new THREE.Group()
  head.position.set(-0.25, 0.44, 0)
  head.add(
    piece('seal.head', {}, (a) => {
      a.add(trunk([[0, -0.04, 0], [-0.015, 0.12, 0], [-0.04, 0.24, 0]], [0.128, 0.115, 0.1], 14, 6), coat)
      a.add(new THREE.SphereGeometry(0.115, 14, 10), coat, FLAT, { at: [-0.05, 0.27, 0] })
      for (const s of [-1, 1]) {
        a.add(new THREE.SphereGeometry(0.058, 10, 7), PAINT.cream, FLAT, { at: [-0.165, 0.25, s * 0.035] })
        a.add(new THREE.SphereGeometry(0.026, 8, 6), PAINT.night, FLAT, { at: [-0.115, 0.315, s * 0.075] })
        for (const [i, up] of [0.35, 0.02, -0.3].entries()) a.add(spike([-0.19, 0.24, s * 0.06], [-0.9, up, s * 0.5], 0.19 - i * 0.015, 0.011, 4), PAINT.bone)
      }
      a.add(new THREE.SphereGeometry(0.034, 8, 6), PAINT.night, FLAT, { at: [-0.215, 0.285, 0] })
    }),
  )
  body.add(head)
  let barking = 0
  return asThing('seal', root, { carry: 'front', radius: 0.3, height: 0.72, stuff: 'cloth', weight: 0.5, grips: [[0.22, 0.12, 0.13], [-0.18, 0.2, 0.17]], hook: [0.44, 0.5, 0], solids: [{ x: 0, z: 0, half: [0.42, 0.22], top: 0.45 }] }, {
    /** Throws its head back and barks twice. */
    bark() {
      barking = 1
    },
    update(dt: number, time: number) {
      barking = Math.max(0, barking - dt * 1.1)
      const jerk = Math.abs(Math.sin(barking * Math.PI * 2)) * (barking > 0 ? 1 : 0)
      head.rotation.z = -0.35 * jerk + 0.07 * Math.sin(time * 0.9)
      head.rotation.y = 0.35 * Math.sin(time * 0.45)
      body.scale.y = 1 + 0.012 * Math.sin(time * 1.6)
    },
  })
}

const POT: Profile = [[0, 0.12], [0.16, 0.12], [0.27, 0.2], [0.315, 0.33], [0.27, 0.46], [0.235, 0.49], [0.26, 0.53], [0.27, 0.54]]

/** Supper, three days ago. The smoke has moved in for good. */
export function burntPot(): Thing {
  const root = new THREE.Group()
  root.add(
    piece('burntPot', {}, (a) => {
      a.add(vessel(POT, 0.03, 20), (c) => (c.y < 0.3 + 0.07 * Math.sin(Math.atan2(c.x, c.z) * 5) ? PAINT.night : PAINT.slate))
      a.add(hoop(0.265, 0.02, 6, 22), PAINT.crimson, FLAT, { at: [0, 0.535, 0] })
      a.add(new THREE.CylinderGeometry(0.23, 0.2, 0.05, 16), PAINT.night, FLAT, { at: [0, 0.45, 0] })
      for (let i = 0; i < 3; i++) {
        const t = i * 2.094 + 0.5
        a.add(limb([[Math.sin(t) * 0.17, 0.17, Math.cos(t) * 0.17], [Math.sin(t) * 0.23, 0.1, Math.cos(t) * 0.23], [Math.sin(t) * 0.2, 0, Math.cos(t) * 0.2]], 0.04, 0.028, 7, 5), PAINT.slate)
      }
      for (const s of [-1, 1]) a.add(hoop(0.07, 0.02, 6, 12), PAINT.iron, FLAT, { at: [s * 0.33, 0.42, 0], turn: [Math.PI / 2, 0, 0] })
      // What boiled over stays where it ran down.
      for (const [t, l] of [[0.15, 0.2], [-0.35, 0.13], [0.6, 0.1]] as const) a.add(trunk([[Math.sin(t) * 0.28, 0.54, Math.cos(t) * 0.28], [Math.sin(t) * 0.3, 0.46, Math.cos(t) * 0.3], [Math.sin(t) * 0.335, 0.52 - l, Math.cos(t) * 0.335]], [0.026, 0.024, 0.034], 7, 6), PAINT.ochre)
      // The lid sits askew.
      const lid = a.within({ at: [0.13, 0.6, 0], turn: [0, 0, -0.42] })
      lid.add(vessel([[0, 0.05], [0.12, 0.045], [0.25, 0], [0.265, -0.005]].reverse() as Array<[number, number]>, 0.016, 18), PAINT.slate)
      lid.add(new THREE.SphereGeometry(0.04, 8, 6), PAINT.crimson, FLAT, { at: [0, 0.09, 0] })
    }),
  )
  const smoke = [0, 1, 2, 3].map((i) => {
    const puff = piece('burntPot.puff', { i: i % 2 }, (a) => puffOf(a, i % 2 ? PAINT.lavender : PAINT.bone))
    root.add(puff)
    return puff
  })
  const drift = (time: number): void => {
    smoke.forEach((puff, i) => {
      const t = (time * 0.16 + i / smoke.length) % 1
      puff.position.set(-0.12 + 0.13 * Math.sin(t * 6.5), 0.57 + t * 0.6, 0.02 * Math.cos(t * 5))
      puff.scale.setScalar((0.35 + 0.8 * t) * (t > 0.88 ? (1 - t) / 0.12 : 1))
      puff.rotation.z = t * 2 + i
    })
  }
  drift(0.6)
  return asThing('burntPot', root, { carry: 'front', radius: 0.3, height: 0.62, stuff: 'metal', weight: 0.5, grips: [[0.36, 0.4, 0.02], [-0.36, 0.4, 0.02]], hook: [-0.36, 0.46, 0], solids: [{ x: 0, z: 0, radius: 0.3, top: 0.6 }] }, {
    update(_dt: number, time: number) {
      drift(time + 0.6)
    },
  })
}

/** One puff of smoke or steam as the pen draws it: three round heads on one body. */
export function puffOf(a: Assembly, color: string): void {
  const soft = { hatch: 0.4 }
  a.add(new THREE.SphereGeometry(0.1, 10, 7), color, soft)
  a.add(new THREE.SphereGeometry(0.07, 9, 6), color, soft, { at: [0.08, -0.03, 0.01] })
  a.add(new THREE.SphereGeometry(0.065, 9, 6), color, soft, { at: [-0.075, -0.04, 0.02] })
}
