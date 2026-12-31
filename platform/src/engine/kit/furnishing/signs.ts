import * as THREE from 'three'
import { createRng } from '@/core/rng'
import type { EmblemId } from '@/data/emblems'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { paint } from '@/engine/render/palette'
import { hat } from './clothes'
import { assemble, CLOTH, FLAT, PAPER, still, surfaceOf, TIMBER } from './craft'
import { emblemFace } from './emblem'
import { arc, board, hoop, plate, rod, stone, surface, thrown, tube } from './forms'
import { pad } from './furniture'

/** One arm of a signpost. */
export interface SignPlate {
  /** Where it points, as a rotation.y: 0 is the front of the prop (+z). */
  yaw: number
  color?: string
  emblem?: EmblemId
}

/** Crossroads post. Its arms point; the emblem on each arm says what lies that way. Somebody's lost hat sits on top. */
export function signpost({ plates = [{ yaw: 1.2, color: PAINT.turquoise, emblem: 'wave' }, { yaw: -1.9, color: PAINT.gold, emblem: 'tower' }, { yaw: 0.35, color: PAINT.coral, emblem: 'tree' }] }: { plates?: readonly SignPlate[] } = {}): Prop {
  return still('signpost', { plates }, [{ x: 0, z: 0, radius: 0.16, top: 2.8 }], (a) => {
    const step = 0.54
    const top = Math.max(2.5, 1.42 + plates.length * step)
    a.add(tube([[0, -1, 0], [0.01, 0.6, 0], [-0.015, 1.5, 0.01], [0, top + 0.12, 0]], (t) => 0.095 - 0.045 * t, 10), PAINT.wood)
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2 + 0.3
      a.add(stone(20 + i, 0.27, 0.2, 0.24), [PAINT.clay, PAINT.bone, PAINT.mauve, PAINT.clay, PAINT.rose][i] as string, FLAT, { at: [Math.sin(t) * 0.17, 0.02, Math.cos(t) * 0.17], turn: [0, t, 0] })
    }
    plates.forEach(({ yaw, color = PAINT.turquoise, emblem }, i) => {
      const p = a.within({ at: [0, top - 0.3 - i * step, 0], turn: [0, yaw - Math.PI / 2, 0] })
      const arm = p.within({ turn: [0, 0, ((i * 5) % 3) * 0.05 - 0.05] })
      arm.add(plate([[-0.56, -0.17], [0.86, -0.19], [1.2, 0], [0.86, 0.19], [-0.56, 0.17], [-0.42, 0]], 0.07), color)
      // A medallion over the joint carries the emblem, the same on both sides of the post.
      arm.add(new THREE.CylinderGeometry(0.235, 0.235, 0.15, 26).rotateX(Math.PI / 2), PAINT.navy)
      for (const side of [0, Math.PI]) {
        const face = arm.within({ turn: [0, side, 0] })
        face.add(new THREE.CircleGeometry(0.21, 26), PAINT.bone, PAPER, { at: [0, 0, 0.08] })
        if (emblem) face.add(emblemFace(emblem, 0.31), PAINT.navy, PAPER, { at: [0, 0, 0.086] })
      }
    })
    hat(a, { at: [0.01, top + 0.06, 0], turn: [0.16, 0, -0.2] }, 'cone', PAINT.plum, PAINT.gold)
  })
}

/** Way mark of balanced stones. One stone is painted, and a red cord says it is looked after. */
export function cairn({ stones = 6, seed = 1 }: { stones?: number; seed?: number } = {}): Prop {
  const rng = createRng(seed)
  const tints = rng.shuffle([PAINT.clay, PAINT.mauve, PAINT.bone, PAINT.rose, PAINT.clay, PAINT.terracotta])
  const painted = Math.max(1, stones - rng.int(2, 3))
  let y = -0.12
  const pile = Array.from({ length: stones }, (_, i) => {
    const w = 0.98 * Math.pow(0.79, i) * rng.range(0.92, 1.1)
    const h = (i === stones - 1 ? 0.62 : 0.34) * w * rng.range(0.9, 1.15) + 0.08
    const at = y + h * 0.5
    y += h * 0.82
    return { w, h, at, x: rng.range(-0.05, 0.05), z: rng.range(-0.05, 0.05), turn: rng.range(0, 6), tilt: rng.range(-0.08, 0.08) }
  })
  return still('cairn', { stones, seed }, [{ x: 0, z: 0, radius: 0.46, top: y }], (a) => {
    pile.forEach(({ w, h, at, x, z, turn, tilt }, i) => {
      a.add(stone(seed * 31 + i, w, h, w * 0.88), i === painted ? PAINT.turquoise : (tints[i % 6] as string), FLAT, { at: [x, at, z], turn: [tilt, turn, tilt] })
      if (i !== painted) return
      a.add(hoop(w * 0.5, 0.022, 6, 20), PAINT.crimson, FLAT, { at: [x, at, z], size: [1.02, 1, 0.9], turn: [tilt, turn, tilt] })
      a.add(surface((u, v) => [x + w * 0.1 + u * 0.06 + v * 0.05, at - v * 0.26, z + w * 0.47 + 0.02 * Math.sin(v * 4)], 1, 4), PAINT.crimson, CLOTH)
      a.add(surface((u, v) => [x + w * 0.02 - u * 0.05 - v * 0.03, at - v * 0.2, z + w * 0.475 + 0.02 * Math.sin(v * 4 + 1)], 1, 4), PAINT.crimson, CLOTH)
    })
  })
}

const PAPERS = [PAINT.bone, PAINT.lemon, PAINT.rose, PAINT.sky, PAINT.cream, PAINT.bone] as const
const NOTICES: readonly EmblemId[] = ['key', 'bell', 'feather', 'fish', 'anvil', 'bee', 'sail', 'spring', 'book', 'comet']

/** Public board under a little roof, covered in pinned sheets. */
export function noticeBoard({ sheets = 6, seed = 1, color = PAINT.wood, trim = PAINT.coral }: { sheets?: number; seed?: number; color?: string; trim?: string } = {}): Prop {
  return still('noticeBoard', { sheets, seed, color, trim }, [{ x: 0, z: 0, half: [1.08, 0.14], top: 2.5 }], (a) => {
    const rng = createRng(seed)
    for (const s of [-1, 1]) {
      a.add(board(0.13, 3.2, 0.13), color, TIMBER, { at: [s * 1.02, 0.65, 0] })
      a.add(rod([s * 1.02, 0.02, 0.36], [s * 1.02, 0.7, 0.04], 0.045), color)
      pad(a, s * 1.02, 0.36, PAINT.bark)
    }
    a.add(board(1.94, 1.2, 0.07), PAINT.jade, TIMBER, { at: [0, 1.45, 0] })
    for (const y of [0.84, 2.07]) a.add(board(2.14, 0.11, 0.12), color, FLAT, { at: [0, y, 0.01] })
    // The roof is a sail stretched over a ridge, so it sags between its scallops.
    const scallops = 6
    for (const s of [-1, 1]) {
      a.add(
        surface(
          (u, v) => {
            const x = (u - 0.5) * 2.5
            const drop = v > 0.9 ? 0.07 * Math.abs(Math.sin(u * Math.PI * scallops)) : 0
            return [s * x, 2.58 - v * 0.34 - drop + 0.03 * Math.sin(v * Math.PI) + 0.05 * Math.pow(Math.abs(u - 0.5) * 2, 3), s * v * 0.46]
          },
          scallops * 4,
          4,
        ),
        (c) => (Math.floor(((c.x + 1.25) / 2.5) * scallops) % 2 ? trim : PAINT.cream),
        CLOTH,
      )
    }
    a.add(rod([-1.3, 2.6, 0], [1.3, 2.6, 0], 0.045), color)
    for (const s of [-1, 1]) a.add(new THREE.SphereGeometry(0.075, 10, 8), PAINT.gold, FLAT, { at: [s * 1.33, 2.6, 0] })
    const cells = rng.shuffle(Array.from({ length: 10 }, (_, i) => i))
    const marks = rng.shuffle(NOTICES)
    for (let i = 0; i < Math.min(10, sheets); i++) {
      const cell = cells[i] as number
      const w = rng.range(0.3, 0.38)
      const h = rng.range(0.38, 0.48)
      const p = a.within({ at: [((cell % 5) - 2) * 0.36 + rng.range(-0.03, 0.03), 1.72 - Math.floor(cell / 5) * 0.54 + rng.range(-0.04, 0.04), 0.045 + i * 0.004], turn: [0, 0, rng.range(-0.13, 0.13)] })
      p.add(surface((u, v) => [(u - 0.5) * w, h / 2 - v * h, 0.05 * Math.pow(Math.max(0, v - 0.55 + (u - 0.5) * 0.4), 2) * 3], 3, 5), PAPERS[i % 6] as string, { side: THREE.DoubleSide })
      if (i % 3 !== 2) p.add(emblemFace(marks[i] as EmblemId, w * 0.66), [PAINT.navy, PAINT.crimson, PAINT.plum][i % 3] as string, FLAT, { at: [0, h * 0.1, 0.016] })
      for (let k = 0; k < (i % 3 === 2 ? 4 : 1); k++) p.add(board(w * (k === 3 ? 0.4 : 0.66), 0.022, 0.008, 0.001), PAINT.slate, FLAT, { at: [k === 3 ? -w * 0.13 : 0, i % 3 === 2 ? h * (0.28 - k * 0.16) : -h * 0.32, i % 3 === 2 ? 0.006 : 0.012] })
      p.add(new THREE.SphereGeometry(0.026, 8, 6), PAINT.crimson, FLAT, { at: [0, h * 0.44, 0.012] })
    }
  })
}

/** One stroke on the drawing board, in metres from its middle: x to the right, y up. */
export interface BoardLine {
  from: readonly [number, number]
  to: readonly [number, number]
  /** Night ink unless given. */
  color?: string
  /** Metres, 0.016 unless given. */
  width?: number
}

/** A drawing board that can be drawn on. */
export interface Easel extends Prop {
  /** Replaces the whole drawing. */
  setLines(lines: readonly BoardLine[]): void
}

/** Drawing board on legs, for blueprints and maps. The paper measures width x height metres. */
export function easel({ width = 1.8, height = 1.2, color = PAINT.wood, trim = PAINT.coral }: { width?: number; height?: number; color?: string; trim?: string } = {}): Easel {
  const w = width / 2
  const tilt = -0.13
  const centre = 0.86 + height / 2
  const object = new THREE.Group()
  const stand = still('easel', { width, height, color, trim }, [], (a) => {
    const top = centre + height / 2 + 0.22
    const back = Math.sin(tilt) * (top - centre) - 0.09
    for (const s of [-1, 1]) {
      a.add(rod([s * (w * 0.78), 0.02, 0.16], [s * w * 0.55, top, back], 0.05, 0.04), color)
      a.add(rod([s * (w * 0.7), 0.02, -0.78], [s * w * 0.56, top - 0.14, back - 0.05], 0.045, 0.036), color)
      pad(a, s * w * 0.78, 0.16, PAINT.bark)
      pad(a, s * w * 0.7, -0.78, PAINT.bark)
      a.add(new THREE.SphereGeometry(0.062, 10, 8), PAINT.gold, FLAT, { at: [s * w * 0.55, top + 0.03, back] })
    }
    a.add(rod([-w * 0.72, 0.42, -0.58], [w * 0.72, 0.42, -0.58], 0.03), color)
    const p = a.within({ at: [0, centre, 0], turn: [tilt, 0, 0] })
    p.add(board(width + 0.16, height + 0.16, 0.06), PAINT.jade)
    for (const s of [-1, 1]) p.add(board(0.14, height * 0.92, 0.05), PAINT.bark, FLAT, { at: [s * w * 0.62, 0, -0.045] })
    p.add(board(width, height, 0.02, 0.004), PAINT.bone, PAPER, { at: [0, 0, 0.032] })
    p.add(board(width + 0.3, 0.07, 0.2), color, FLAT, { at: [0, -height / 2 - 0.11, 0.08] })
    for (const s of [-1, 1]) p.add(board(0.14, 0.17, 0.11), trim, FLAT, { at: [s * w * 0.72, height / 2 + 0.03, 0.012] })
    // Left on the ledge: two pencils, and a set square hung from the corner.
    p.add(rod([-w * 0.5, -height / 2 - 0.06, 0.1], [-w * 0.5 + 0.34, -height / 2 - 0.06, 0.12], 0.02), PAINT.crimson)
    p.add(rod([w * 0.2, -height / 2 - 0.06, 0.13], [w * 0.2 + 0.28, -height / 2 - 0.06, 0.09], 0.02), PAINT.azure)
    p.add(plate([[0, 0], [0.3, 0], [0, 0.42]], 0.03, [[[0.06, 0.06], [0.06, 0.24], [0.18, 0.06]]]), PAINT.gold, FLAT, { at: [w + 0.02, -height / 2 + 0.04, 0.06], turn: [0, 0, -0.06] })
  })
  const drawing = new THREE.Mesh(new THREE.BufferGeometry(), surfaceOf(PAPER))
  drawing.position.set(0, centre - Math.sin(tilt) * 0.042, Math.cos(tilt) * 0.042)
  drawing.rotation.x = tilt
  drawing.visible = false
  object.add(stand.object, drawing)
  return {
    object,
    solids: [{ x: 0, z: -0.04, half: [w + 0.1, 0.16], top: centre + height / 2 + 0.1 }, { x: 0, z: -0.62, half: [w * 0.74, 0.22], top: 0.9 }],
    setLines(lines) {
      drawing.geometry.dispose()
      drawing.geometry = strokes(lines)
      drawing.visible = lines.length > 0
    },
  }
}

/** Raised strokes: a low bar for every line, open at the back. */
function strokes(lines: readonly BoardLine[]): THREE.BufferGeometry {
  const position: number[] = []
  const normal: number[] = []
  const color: number[] = []
  const index: number[] = []
  for (const { from, to, color: tint = PAINT.night, width = 0.016 } of lines) {
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    const l = Math.hypot(dx, dy) || 1
    const [ux, uy] = [(dx / l) * width * 0.5, (dy / l) * width * 0.5]
    const corner = (end: readonly [number, number], along: number, side: number): [number, number] => [end[0] + ux * along - uy * side, end[1] + uy * along + ux * side]
    const c = [corner(from, -1, -1), corner(to, 1, -1), corner(to, 1, 1), corner(from, -1, 1)] as const
    const lift = 0.012
    const rgb = paint(tint)
    const quad = (points: ReadonlyArray<readonly [number, number, number]>, n: readonly [number, number, number]): void => {
      const base = position.length / 3
      for (const p of points) {
        position.push(...p)
        normal.push(...n)
        color.push(rgb.r, rgb.g, rgb.b)
      }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    quad(c.map(([x, y]) => [x, y, lift] as const), [0, 0, 1])
    c.forEach((p, i) => {
      const q = c[(i + 1) % 4] as readonly [number, number]
      const n = [q[1] - p[1], p[0] - q[0]] as const
      const m = Math.hypot(...n) || 1
      quad([[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], lift], [p[0], p[1], lift]], [n[0] / m, n[1] / m, 0])
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  return g
}

/** A bell that can be rung. */
export interface BellPost extends Prop {
  /** Gives the bell a pull; it swings out by itself. */
  ring(): void
  update(dt: number, time: number): void
}

/** Gathering bell, hung in a sun ring on a tall post. */
export function bellPost({ color = PAINT.turquoise, trim = PAINT.gold }: { color?: string; trim?: string } = {}): BellPost {
  const object = new THREE.Group()
  const hang = 2.86
  const post = still('bellPost', { color, trim }, [], (a) => {
    a.add(thrown([[0.36, -0.8], [0.33, 0.1], [0.24, 0.18], [0.22, 0.34], [0.13, 0.4], [0, 0.4]], 20, 0.5), PAINT.cream)
    a.add(rod([0, 0.2, 0], [0, 1.98, 0], 0.1, 0.075, 12), color, TIMBER)
    for (const y of [0.46, 1.9]) a.add(hoop(0.095, 0.04, 6, 18), trim, FLAT, { at: [0, y, 0] })
    a.add(tube(arc(0, 2.46, 0.5, 0, Math.PI * 2 * (31 / 32), 31).map(([x, y]) => [x, y, 0] as const), 0.06, 8, true), color)
    for (let i = 1; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2 - Math.PI / 2
      a.add(plate([[-0.075, 0], [0.075, 0], [0, i % 2 ? 0.17 : 0.27]], 0.06), i % 2 ? PAINT.coral : trim, FLAT, { at: [Math.cos(t) * 0.55, 2.46 + Math.sin(t) * 0.55, 0], turn: [0, 0, t - Math.PI / 2] })
    }
    a.add(board(0.12, 0.12, 0.16), PAINT.bark, FLAT, { at: [0, 2.92, 0] })
  })
  const bell = assemble('bellPost:bell', (a) => {
    a.add(thrown([[0.255, -0.555], [0.27, -0.56], [0.285, -0.55], [0.25, -0.46], [0.19, -0.34], [0.175, -0.2], [0.13, -0.1], [0.05, -0.06], [0, -0.055]], 24, 0.9), PAINT.ochre)
    a.add(thrown([[0, -0.4], [0.2, -0.44], [0.255, -0.555]], 24), PAINT.bark)
    a.add(thrown([[0.236, -0.455], [0.262, -0.45], [0.25, -0.42], [0.225, -0.42]], 24, 1), PAINT.crimson)
    a.add(hoop(0.05, 0.022, 6, 14), PAINT.ochre, FLAT, { at: [0, -0.02, 0], turn: [Math.PI / 2, 0, 0] })
  })
  const clapper = assemble('bellPost:clapper', (a) => {
    a.add(rod([0, -0.2, 0], [0, -0.56, 0], 0.018, 0.018, 6), PAINT.night)
    a.add(new THREE.SphereGeometry(0.06, 12, 8), PAINT.night, FLAT, { at: [0, -0.58, 0] })
    a.add(rod([0, -0.62, 0.0], [0.02, -1.55, 0.2], 0.016, 0.016, 6), PAINT.crimson)
    a.add(thrown([[0, -0.2], [0.05, -0.2], [0.04, -0.06], [0.03, 0], [0, 0.02]], 12), PAINT.crimson, FLAT, { at: [0.02, -1.55, 0.2] })
  })
  bell.position.y = hang
  clapper.position.y = hang
  object.add(post.object, bell, clapper)
  let angle = 0
  let speed = 0
  let late = 0
  return {
    object,
    solids: [{ x: 0, z: 0, radius: 0.3, top: 3 }],
    ring() {
      speed += speed >= 0 ? 4.4 : -4.4
    },
    update(dt) {
      speed += (-28 * angle - 0.55 * speed) * dt
      angle += speed * dt
      late += (angle * 0.7 - late) * (1 - Math.exp(-7 * dt))
      bell.rotation.x = angle
      clapper.rotation.x = late
    },
  }
}
