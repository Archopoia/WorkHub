import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { dropDoor, dropLamp, eyeWindow, finial, onWall } from './fittings'
import { blend, coil, loaf, polar, revolve, scallop, Skin, TAU, type Point } from './forms'
import { FINISH, Mason } from './Mason'
import type { StyleColors } from './motifs'
import { YARD } from './yard'

/** How the great snail lies: the spiral looks to the front right, the mouth to the front left. */
const FACING = 0.74
const TILT = 0.2
/** The mouth is turned up a little so that the last whorl rests on the ground. */
const LIFT = 0.42

/** A House that grew: a giant snail with a hall in its mouth and lit windows winding up the spiral, fans behind. */
export function shellHouse(m: Mason, colors: StyleColors, seed: number): Point {
  const { main, second, accent } = colors
  const pale = blend(main, PAINT.bone, 0.55)
  const warm = blend(main, second, 0.55)
  const shell = { mouth: 3.3, reach: 5, spire: 5, turns: 3.2, decay: 0.46, ribs: 15, sides: 24, flare: 0.22 }

  // Frame of the shell: `axis` runs through the tip, `out` looks out of the mouth, `down` leads from the axis to the mouth.
  const axis = new THREE.Vector3(Math.sin(FACING) * Math.cos(TILT), Math.sin(TILT), Math.cos(FACING) * Math.cos(TILT))
  const level = new THREE.Vector3(-Math.cos(FACING), 0, Math.sin(FACING))
  const out = level.clone().applyAxisAngle(axis, LIFT)
  const down = axis.clone().cross(out)
  const frame = new THREE.Matrix4().makeBasis(out.clone().negate(), axis, down)
  const turn = new THREE.Euler().setFromRotationMatrix(frame, 'YXZ')
  const spot = { yaw: turn.y, pitch: turn.x, roll: turn.z }
  const centre = new THREE.Vector3(3.5, (shell.reach + shell.mouth) * 0.955 - 1.25, -3.4)
  const at: Point = [centre.x, centre.y, centre.z]
  const inside = blend(second, PAINT.bone, 0.3)
  m.set(coil({ ...shell, groove: 0.055, tints: [pale, pale, blend(main, second, 0.3)], lining: inside }), '#ffffff', FINISH.plain, { at, ...spot })

  // A golden lip around the mouth.
  const mouth = centre.clone().addScaledVector(down, shell.reach)
  const lipRadius = shell.mouth * (1 + shell.flare) * 0.985
  const lip = Array.from({ length: 9 }, (_, i) => [lipRadius + Math.cos((i / 8) * TAU) * 0.27, Math.sin((i / 8) * TAU) * 0.27] as const)
  const ringTurn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out), 'YXZ')
  m.set(revolve(lip, { sides: 40, angle: 1 }), accent, FINISH.plain, { at: [mouth.x, mouth.y, mouth.z], yaw: ringTurn.y, pitch: ringTurn.x, roll: ringTurn.z })

  /** A place on the snail: `theta` winds in from the mouth, `around` goes round the tube, `share` is 1 on its skin. */
  const whorl = (theta: number, around: number, share: number): THREE.Vector3 => {
    const s = Math.pow(shell.decay, theta / TAU)
    const far = (shell.reach + Math.cos(around) * shell.mouth * share) * s
    return centre
      .clone()
      .addScaledVector(out, -Math.sin(theta) * far)
      .addScaledVector(down, Math.cos(theta) * far)
      .addScaledVector(axis, shell.spire * (1 - s) + Math.sin(around) * shell.mouth * share * s)
  }

  // Lit windows follow the spiral.
  const look = { yaw: Math.atan2(axis.x, axis.z), pitch: -TILT }
  for (let theta = 2.1, k = 0; theta < 10.6; k++) {
    const p = whorl(theta, Math.PI / 2, 0.985)
    if (p.y > 1.4) eyeWindow(m, [p.x, p.y, p.z], look.yaw, { radius: 0.62 * Math.pow(shell.decay, theta / TAU), trim: warm, lit: (k + seed) % 4 !== 0, depth: 0.24, pitch: look.pitch })
    theta += 0.6 + theta * 0.018
  }

  // The hall wall stands inside the mouth, its door on a tongue of stone that leads out to the forecourt.
  const yaw = Math.atan2(level.x, level.z)
  const deep = 2.7
  const sill: Point = [mouth.x - level.x * deep, YARD.level, mouth.z - level.z * deep]
  const hall = new Skin()
  hall.fan(
    Array.from({ length: 28 }, (_, i): Point => {
      const around = (i / 28) * TAU
      const before = (theta: number): number => whorl(theta, around, 0.94).sub(mouth).dot(level) + deep
      let [near, far] = [0, 1.5]
      for (let k = 0; k < 18; k++) {
        const half = (near + far) / 2
        if (before(half) > 0) near = half
        else far = half
      }
      return whorl(near, around, 0.94).toArray()
    }),
  )
  m.set(hall.build(0.3), blend(second, PAINT.plum, 0.35))
  dropDoor(m, sill, yaw, { width: 1.5, height: 2.7, trim: accent, leaf: PAINT.jade, depth: 0.45 })
  for (const s of [1, -1]) dropLamp(m, onWall(sill, yaw, [s * 1.65, 2.0, 0.6]), 0.42, accent)
  m.set(loaf(1.9, 5.2, 1.7, [[-0.12, -1], [0, YARD.level - 0.05], [0.06, YARD.level - 0.02]]), pale, FINISH.inlay, { at: onWall(sill, yaw, [0, -YARD.level, 4.9]), yaw, flat: true })
  const [tx, , tz] = onWall(sill, yaw, [0, 0, 4.9])
  m.crate(tx, tz, [1.9, 5.1], YARD.level - 0.02, { yaw, walkable: true })

  // A low hall carries the back of the shell.
  const [hx, , hz] = onWall(sill, yaw, [0.4, 0, -4.4])
  m.set(revolve([[4.5, -1.5], [4.6, 0.2], [4.35, 2.2], [3.6, 3.6], [2.2, 4.5], [0, 4.8]], { sides: 36, gores: 12, shape: (a) => 1 - 0.035 * Math.pow(Math.abs(Math.cos(a * 6)), 3), tints: [warm, blend(warm, PAINT.bone, 0.25)], angle: 0.8 }), '#ffffff', FINISH.plain, { at: [hx, 0, hz] })
  for (const a of [0.1, 0.85, 1.6, 2.6, 3.6]) {
    const p = polar(4.38, a)
    eyeWindow(m, [hx + p[0], 1.9, hz + p[2]], a, { radius: 0.42, trim: pale, lit: a > 0.5, pitch: -0.12 })
  }
  m.post(hx, hz, 4.55, 4.6)
  const [bx, , bz] = onWall(sill, yaw, [0, 0, -1.7])
  m.crate(bx, bz, [3.3, 1.7], 11, { yaw })
  for (const s of [1, -1]) {
    const [cx, , cz] = onWall(sill, yaw, [s * 3.35, 0, 1.5])
    m.crate(cx, cz, [0.6, 1.7], 6, { yaw })
  }

  // Fans stand behind the forecourt like the wall of a theatre.
  const fan = [second, blend(second, PAINT.bone, 0.5)]
  const fans = [
    { x: -7.6, z: -3.9, r: 7, yaw: 0.34, ribs: 11, tints: fan },
    { x: -12.2, z: 0.6, r: 4.7, yaw: 0.86, ribs: 9, tints: [warm, pale] },
  ]
  for (const f of fans) {
    m.set(scallop({ radius: f.r, hinge: f.r * 0.13, spread: 2.75, ribs: f.ribs, cup: f.r * 0.3, fold: f.r * 0.045, thickness: 0.22, tints: f.tints }), '#ffffff', FINISH.plain, { at: [f.x, -0.35, f.z], yaw: f.yaw })
    m.set(revolve([[f.r * 0.3, -1], [f.r * 0.27, 0.35], [f.r * 0.15, 0.7], [0, 0.8]], { sides: 20 }), pale, FINISH.earth, { at: [f.x, 0, f.z] })
    // The fan bends forward at its ends, so its solid is a bow of six pieces.
    const bow = new Mason()
    const bend = (x: number): number => f.r * 0.3 * Math.pow((Math.hypot(x, 1.4) - f.r * 0.13) / (f.r * 0.87), 2) - f.r * 0.03
    const long = f.r * 0.325
    for (let k = -3; k < 3; k++) {
      const [z0, z1] = [bend(k * long), bend((k + 1) * long)]
      const x = (k + 0.5) * long
      bow.crate(x, (z0 + z1) / 2, [Math.hypot(long, z1 - z0) / 2 + 0.1, 0.32], Math.sqrt(f.r * f.r - x * x) - 0.4, { yaw: Math.atan2(z0 - z1, long) })
    }
    bow.post(0, 0, f.r * 0.25, 0.8)
    m.annex(bow, [f.x, 0, f.z], f.yaw)
  }

  // A slim whelk rises behind them, a light on its tip.
  const whelk = { mouth: 2, reach: 1.35, spire: 14.6, turns: 7, decay: 0.72, tall: 1.5 }
  const [wx, wz] = [-3.4, -9.2]
  const tip = 1.4 + whelk.spire * (1 - Math.pow(whelk.decay, whelk.turns))
  m.set(coil({ ...whelk, ribs: 7, groove: 0.03, sides: 14, flare: 0.15, tints: [pale, warm], lining: inside }), '#ffffff', FINISH.plain, { at: [wx, 1.4, wz], yaw: 2.4 })
  finial(m, [wx, tip + 0.1, wz], 0.8, accent, 1)
  m.post(wx, wz, 3, 8)
  return onWall(sill, yaw, [0, 0, 1.3])
}
