import * as THREE from 'three'
import { surfaceOf, type Finish, type Vec } from '@/engine/kit/furnishing/craft'
import { hoop, plate, rod } from '@/engine/kit/furnishing/forms'
import { PAINT } from '@/engine/kit/paint'
import { paint } from '@/engine/render/palette'
import { limb, spike } from './shapes'
import { asThing, piece, type Thing } from './thing'

/** Cloth on ribs: umbrellas, parasols and sunshades. */

interface CanopyShape {
  ribs: number
  /** Length of a rib along the cloth, metres. */
  length: number
  /** How steeply the cloth falls at the crown and at its edge when it is open, degrees below the horizontal. */
  slope: readonly [number, number]
  /** Panels take these colours in turn. */
  colors: readonly string[]
  /** Length and colour of a strip that hangs down all round the edge. */
  hem?: { length: number; color: string }
}

const STEPS = 6
const SILK: Finish = { pattern: 'cloth', scale: 0.3, side: THREE.DoubleSide, hatch: 0.8 }

/** The cloth of an umbrella with its crown at the origin. Each panel is a piece of its own, so that the pen draws the ribs. */
class Canopy {
  readonly mesh: THREE.Mesh
  private readonly position: THREE.BufferAttribute
  private now = -1

  constructor(private readonly shape: CanopyShape) {
    const { ribs, colors, hem } = shape
    const rows = STEPS + 1 + (hem ? 2 : 0)
    const color: number[] = []
    const part: number[] = []
    const index: number[] = []
    for (let i = 0; i < ribs; i++) {
      const cloth = paint(colors[i % colors.length] as string)
      const strip = hem ? paint(hem.color) : cloth
      for (let j = 0; j < rows; j++) {
        const c = j > STEPS ? strip : cloth
        for (let k = 0; k < 3; k++) {
          color.push(c.r, c.g, c.b)
          part.push(i * 2 + (j > STEPS ? 1 : 0))
        }
        if (j === rows - 1 || j === STEPS) continue
        for (let k = 0; k < 2; k++) {
          const a = (i * rows + j) * 3 + k
          index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(ribs * rows * 9), 3)
    g.setAttribute('position', this.position)
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, surfaceOf(SILK))
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.open(1)
  }

  /** Radius and height of a rib at a share of its length. */
  rib(k: number, share: number): [radius: number, y: number] {
    const { length, slope } = this.shape
    let [r, y] = [0, 0]
    const parts = 8
    for (let i = 0; i < parts; i++) {
      const s = ((i + 0.5) / parts) * share
      const flat = slope[0] + (slope[1] - slope[0]) * s
      const fall = THREE.MathUtils.degToRad(87.5 + (flat - 87.5) * k)
      r += (Math.cos(fall) * length * share) / parts
      y -= (Math.sin(fall) * length * share) / parts
    }
    return [r + 0.012, y]
  }

  /** 0 furled, 1 open. */
  open(k: number): void {
    if (Math.abs(k - this.now) < 0.002) return
    this.now = k
    const { ribs, hem } = this.shape
    let v = 0
    const put = (angle: number, r: number, y: number): void => {
      this.position.setXYZ(v++, Math.sin(angle) * r, y, Math.cos(angle) * r)
    }
    const step = (Math.PI * 2) / ribs
    // Between two ribs the cloth runs straight; furled, it lies in a loose fold.
    const chord = Math.cos(step / 2)
    for (let i = 0; i < ribs; i++) {
      const a = i * step
      const line = (share: number, down: number): void => {
        const [r, y] = this.rib(k, share)
        const [r2, y2] = this.rib(k, share * 0.89)
        const fold = r2 * chord * k + (1 - k) * (0.018 + 0.05 * Math.sin(Math.PI * share))
        put(a, r, y - down)
        put(a + step / 2, fold, y2 - down)
        put(a + step, r, y - down)
      }
      for (let j = 0; j <= STEPS; j++) line(j / STEPS, 0)
      if (hem) for (let j = 0; j < 2; j++) line(1, j * hem.length)
    }
    this.position.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
    this.mesh.geometry.computeBoundingSphere()
  }
}

/** The pose of a parasol: on its stick, or on its side as it was dropped. */
export type Shade = 'up' | 'side'

const SPOKES = 10

/** Ribs, stick and knob, and one rag that has stayed. */
function skeleton(length: number, slope: readonly [number, number], y: number): THREE.Object3D {
  return piece('parasol.ribs', { length, slope, y }, (a) => {
    const frame = new Canopy({ ribs: SPOKES, length, slope, colors: [PAINT.bone] })
    for (let i = 0; i < SPOKES; i++) {
      const t = (i / SPOKES) * Math.PI * 2
      // Two of them are bent.
      const limp = i === 3 ? 0.14 : i === 8 ? 0.24 : 0
      const points = [0, 0.5, 1].map((s): Vec => {
        const [r, fall] = frame.rib(1, s)
        return [Math.sin(t) * r, y + fall - limp * s * s, Math.cos(t) * r]
      })
      a.add(limb(points, 0.02, 0.014, 6, 6), PAINT.bark)
      a.add(new THREE.SphereGeometry(0.026, 7, 5), PAINT.gold, {}, { at: points[2] as Vec })
    }
    a.add(plate([[0, 0], [0.1, -0.02], [0.07, -0.12], [0.11, -0.2], [0.03, -0.17], [-0.02, -0.24], [-0.04, -0.1]].reverse() as Array<[number, number]>, 0.02), PAINT.plum, { side: THREE.DoubleSide }, { at: [0.33, y - 0.13, 0.12], turn: [0, 0.4, 0] })
  })
}

/**
 * A paper sunshade, as flat as a plate, with a strip of fringe: against the sun, or against the moon.
 * `spoiled` leaves the ribs. `size` 1 is 1 m wide and .98 m high; 2 stands beside a bed.
 */
export function parasol({ color = PAINT.plum, trim = PAINT.cream, spoiled = false, shade = 'up' as Shade }: { color?: string; trim?: string; spoiled?: boolean; shade?: Shade } = {}): Thing & {
  /** 0 folded, 1 open. */
  open(k: number): void
  /** Lying on its side it rolls round the end of its stick: metres to its right. */
  roll(metres: number): void
} {
  const [length, slope, top] = [0.52, [14, 24] as const, 0.93]
  const root = new THREE.Group()
  const lying = new THREE.Group()
  const spun = new THREE.Group()
  root.add(lying)
  lying.add(spun)
  spun.add(
    piece('parasol.stick', { color, trim }, (a) => {
      a.add(rod([0, 0, 0], [0, top + 0.02, 0], 0.017, 0.015, 7), PAINT.wood)
      a.add(new THREE.SphereGeometry(0.034, 9, 7), PAINT.gold, {}, { at: [0, top + 0.05, 0] })
      a.add(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8), color, {}, { at: [0, 0.2, 0] })
      a.add(new THREE.SphereGeometry(0.026, 8, 6), PAINT.gold, {}, { at: [0, 0.01, 0] })
    }),
  )
  const cloth = spoiled ? null : new Canopy({ ribs: SPOKES, length, slope, colors: [color, trim], hem: { length: 0.055, color: PAINT.gold } })
  if (cloth) {
    cloth.mesh.position.y = top
    spun.add(cloth.mesh)
  } else spun.add(skeleton(length, slope, top))
  // On its side it touches the ground with the end of the stick and one point of the edge.
  const [rim, drop] = new Canopy({ ribs: 3, length, slope, colors: [color] }).rib(1, 1)
  const tilt = shade === 'side' ? Math.PI / 2 - Math.atan2(rim, top + drop) : 0
  lying.rotation.x = tilt
  if (tilt) lying.position.set(0, 0.02, -0.3)
  const thing = asThing('parasol', root, { carry: 'hand', radius: 0.5, height: shade === 'side' ? 0.5 : 0.98, stuff: 'wood', weight: 0.1, grips: [shade === 'side' ? [0, 0.12, -0.12] : [0, 0.2, 0]], hook: [0, top + 0.05, 0] }, {
    open(k: number) {
      cloth?.open(k)
    },
    roll(metres: number) {
      const reach = Math.hypot(rim, top + drop)
      lying.rotation.set(tilt, metres / reach, 0, 'YXZ')
      spun.rotation.y = -metres / rim
    },
  })
  return thing
}

/** How an umbrella is found: dropped open, held up, or furled and stuck in the sand. */
export type UmbrellaPose = 'dropped' | 'raised' | 'furled'

/** An umbrella with a crook and a will of its own: it tugs, as if it had somewhere to be. */
export function umbrella({ color = PAINT.navy, trim = PAINT.coral, pose = 'dropped' as UmbrellaPose }: { color?: string; trim?: string; pose?: UmbrellaPose } = {}): Thing & {
  open(k: number): void
  pose(next: UmbrellaPose): void
} {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  const top = 0.86
  body.add(
    piece('umbrella.stick', { trim }, (a) => {
      a.add(rod([0, 0.09, 0], [0, top, 0], 0.016, 0.014, 7), PAINT.bark)
      a.add(limb([[0, 0.12, 0], [0.005, 0.03, 0], [0.065, -0.015, 0], [0.12, 0.03, 0], [0.122, 0.075, 0]], 0.024, 0.026, 8, 12), trim)
      a.add(new THREE.SphereGeometry(0.031, 8, 6), trim, {}, { at: [0.122, 0.085, 0] })
      a.add(spike([0, top, 0], [0, 1, 0], 0.12, 0.018, 6), PAINT.gold)
      a.add(hoop(0.022, 0.01, 5, 10), PAINT.gold, {}, { at: [0, 0.16, 0] })
    }),
  )
  const cloth = new Canopy({ ribs: 8, length: 0.6, slope: [6, 76], colors: [color, color, trim, color] })
  cloth.mesh.position.y = top
  body.add(cloth.mesh)
  let here = pose
  const settle = (next: UmbrellaPose): void => {
    here = next
    if (next === 'raised') {
      body.position.set(0, 0.015, 0)
      body.rotation.set(0, 0, 0)
      cloth.open(1)
    } else if (next === 'furled') {
      // Tip in the sand, crook up.
      body.position.set(0.02, top + 0.02, 0)
      body.rotation.set(0, 0, Math.PI - 0.1)
      cloth.open(0)
    } else {
      // On its rim like a bowl, with the crook over the middle of its base.
      body.rotation.set(0, 0, Math.PI - 0.62)
      body.position.set(-0.06, 0.8, 0)
      cloth.open(1)
    }
  }
  settle(pose)
  return asThing('umbrella', root, { carry: 'hand', radius: 0.45, height: 0.82, stuff: 'cloth', weight: 0.15, grips: [pose === 'raised' ? [0, 0.12, 0] : [-0.06, 0.78, 0]], hook: [-0.05, 0.84, 0] }, {
    open(k: number) {
      cloth.open(k)
    },
    pose: settle,
    update(_dt: number, time: number) {
      // Two short tugs and a rest.
      const beat = time % 4.2
      const tug = beat < 1.2 ? Math.max(0, Math.sin(beat * 5.24)) : 0
      const up = here === 'raised' ? 0.015 : here === 'furled' ? top + 0.02 : 0.8
      body.position.y = up + 0.05 * tug
      body.rotation.y = 0.1 * tug
      if (here === 'furled') cloth.open(0.1 * tug)
    },
  })
}

