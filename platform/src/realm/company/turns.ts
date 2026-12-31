import * as THREE from 'three'
import { dwelling, stairs, terrace } from '@/engine/kit/architecture'
import { bellPost, bowl, chair, desk, jar, lantern, lanternPost, plantPot, rug, sack, table } from '@/engine/kit/furnishing'
import { Assembly, FLAT, TIMBER } from '@/engine/kit/furnishing/craft'
import { board, cord, hoop, pillow, rod, stone } from '@/engine/kit/furnishing/forms'
import { bake } from '@/engine/kit/bake'
import { PAINT } from '@/engine/kit/paint'
import { sluice } from '@/engine/kit/works'
import type { Item } from '@/game/hands/Item'
import type { SceneContext, StageItem, Where } from '@/game/stage'
import type { StoryId } from '@/quests/model'

/**
 * The small decision of a night. Its two ways are things one can walk up to and take hold of;
 * what has been decided can be seen standing there. Neither way is better, and nobody says so.
 * Coordinates are those of the camp: the fire burns at 0, 0 and the river runs past at +z.
 */
export interface Turn {
  /** What one would take hold of first. */
  first: Where
}

type Told = (way: string) => void

/** Something small made of a few painted pieces. */
function made(build: (a: Assembly) => void): THREE.Object3D {
  const a = new Assembly()
  build(a)
  return bake(a.root)
}

/** One thing and two places where it could belong. */
function either(ctx: SceneContext, told: Told, item: StageItem, places: ReadonlyArray<{ way: string; x: number; z: number; y?: number; yaw?: number }>): Turn {
  let settled = false
  const thing = ctx.item({ ...item, enabled: () => !settled })
  for (const { way, ...where } of places) {
    ctx.socket({
      id: `way:${way}`, ...where, reach: 2.2,
      accepts: (it: Item) => it === thing,
      placed: (_, by) => {
        if (by !== ctx.player || settled) return
        settled = true
        told(way)
      },
    })
  }
  return { first: { x: item.x, z: item.z, y: (item.y ?? 0) + 0.4 } }
}

/** Two things and one place that takes only one of them. */
function oneOf(ctx: SceneContext, told: Told, things: ReadonlyArray<{ way: string; item: StageItem }>, place: { x: number; z: number; y: number }): Turn {
  let settled = false
  const known = new Map<Item, string>()
  for (const { way, item } of things) known.set(ctx.item({ ...item, enabled: () => !settled }), way)
  ctx.socket({
    id: 'way', ...place, reach: 2.2,
    accepts: (it) => known.has(it),
    placed: (it, by) => {
      if (by !== ctx.player || settled) return
      settled = true
      told(known.get(it) as string)
    },
  })
  const first = things[0]?.item as StageItem
  return { first: { x: first.x, z: first.z, y: (first.y ?? 0) + 0.3 } }
}

/** Two deeds of which one is done. */
function hauls(told: Told, ways: ReadonlyArray<{ way: string; build(settled: () => boolean, done: () => void): Where }>): Turn {
  let settled = false
  const first = ways.map(({ way, build }) =>
    build(
      () => settled,
      () => {
        if (settled) return
        settled = true
        told(way)
      },
    ),
  )
  return { first: first[0] as Where }
}

/** A gate that opens when its rope is pulled back from it. */
function gate(ctx: SceneContext, id: string, x: number, z: number, width: number, settled: () => boolean, done: () => void): Where {
  const height = 0.8
  const works = ctx.put(sluice({ width, height, color: PAINT.turquoise }), x, z).prop
  works.setOpen(0)
  const handle = new THREE.Group()
  handle.add(made((a) => a.add(rod([-0.42, 0, 0], [0.42, 0, 0], 0.045, 0.045, 8), PAINT.wood, TIMBER)))
  const [right, left] = [new THREE.Object3D(), new THREE.Object3D()]
  right.position.set(0.28, 0, 0)
  left.position.set(-0.28, 0, 0)
  handle.add(right, left)
  handle.rotation.y = ctx.turn(0)
  ctx.world.scene.add(handle)
  ctx.signal.addEventListener('abort', () => ctx.world.scene.remove(handle), { once: true })
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), (made((a) => a.add(cord([0, 0, 0], [0, 1, 0]), PAINT.wood)).children[0] as THREE.Mesh | undefined)?.material)
  ctx.world.scene.add(line)
  ctx.signal.addEventListener('abort', () => ctx.world.scene.remove(line), { once: true })
  const eye = ctx.at(x, z, height + 0.72)
  ctx.grip({
    id: `gate:${id}`, right, left, effort: 'pull', value: 0, min: 0, max: 1.5, speed: 0.9, stuff: 'wood', weight: 0.6,
    stance: (v) => ({ x, z: z + 1.7 + v, yaw: 0 }),
    way: () => [0, 1],
    enabled: () => !settled(),
    moved: (v) => {
      works.setOpen(v / 1.5)
      handle.position.copy(ctx.at(x, z + 1.15 + v, 1))
      line.position.copy(eye)
      line.scale.set(1, 1, eye.distanceTo(handle.position))
      line.lookAt(handle.position)
    },
    arrived: (v, by) => {
      if (v > 1.45 && by === ctx.player) done()
    },
  })
  return { x, z: z + 1.6, y: 1 }
}

/** Something heavy that is pushed away from the camp, over the edge of where it stood. */
function push(ctx: SceneContext, id: string, object: THREE.Object3D, x: number, z: number, settled: () => boolean, done: () => void): Where {
  const [right, left] = [new THREE.Object3D(), new THREE.Object3D()]
  right.position.set(0.3, 1, 0.62)
  left.position.set(-0.3, 1, 0.62)
  object.add(right, left)
  ctx.add(object, x, z)
  const unblock = ctx.block({ x, z, half: [0.8, 0.6], bottom: -1, top: 1.2 })
  ctx.grip({
    id: `push:${id}`, right, left, effort: 'push', value: 0, min: 0, max: 2.4, speed: 0.7, stuff: 'wood', weight: 0.9,
    stance: (v) => ({ x, z: z + 1.12 - v, yaw: 0 }),
    way: () => [0, -1],
    enabled: () => !settled(),
    moved: (v, by) => {
      if (by) unblock()
      object.position.copy(ctx.at(x, z - v, 0))
      object.rotation.x = -0.12 * Math.max(0, v - 1.4)
    },
    arrived: (v, by) => {
      if (v > 2.3 && by === ctx.player) done()
    },
  })
  return { x, z: z + 1, y: 1 }
}

const anchor = (): THREE.Object3D =>
  made((a) => {
    a.add(rod([0, 0.1, 0], [0, 1.5, 0], 0.09, 0.07, 9), PAINT.iron)
    a.add(rod([-0.42, 1.28, 0], [0.42, 1.28, 0], 0.06, 0.06, 8), PAINT.wood, TIMBER)
    a.add(hoop(0.16, 0.045, 7, 18), PAINT.iron, FLAT, { at: [0, 1.66, 0], turn: [0, 0, 0] })
    a.add(new THREE.TorusGeometry(0.62, 0.09, 8, 18, Math.PI).rotateZ(Math.PI), PAINT.iron, FLAT, { at: [0, 0.72, 0] })
    for (const s of [-1, 1]) a.add(new THREE.ConeGeometry(0.17, 0.36, 5), PAINT.iron, FLAT, { at: [s * 0.62, 0.86, 0] })
    a.add(board(1.5, 0.12, 1), PAINT.bark, TIMBER, { at: [0, 0.06, 0] })
  })

const piano = (): THREE.Object3D =>
  made((a) => {
    a.add(board(1.5, 1.05, 0.55), PAINT.plum, TIMBER, { at: [0, 0.62, -0.12] })
    a.add(board(1.6, 0.08, 0.62), PAINT.crimson, FLAT, { at: [0, 1.18, -0.12] })
    a.add(board(1.42, 0.07, 0.34), PAINT.bone, FLAT, { at: [0, 0.74, 0.28] })
    for (let i = 0; i < 9; i++) a.add(board(0.06, 0.05, 0.2), PAINT.night, FLAT, { at: [-0.6 + i * 0.15, 0.79, 0.22] })
    for (const s of [-1, 1]) a.add(rod([s * 0.66, 0.02, 0.4], [s * 0.66, 0.72, 0.4], 0.05, 0.05, 8), PAINT.plum)
    a.add(board(1.7, 0.12, 1), PAINT.bark, TIMBER, { at: [0, 0.06, 0] })
  })

const fish = (): THREE.Object3D =>
  made((a) => {
    a.add(pillow(0.42, 0.2, 0.1, 0.35), PAINT.turquoise, FLAT, { at: [0, 0.11, 0] })
    a.add(new THREE.ConeGeometry(0.1, 0.16, 4), PAINT.coral, FLAT, { at: [0.26, 0.11, 0], turn: [0, 0, Math.PI / 2] })
    a.add(new THREE.SphereGeometry(0.02, 8, 6), PAINT.night, FLAT, { at: [-0.14, 0.14, 0.05] })
  })

/** Something of the kit, made small enough to be held. */
function small(object: THREE.Object3D, size: number): THREE.Object3D {
  const g = new THREE.Group()
  object.scale.setScalar(size)
  g.add(object)
  return g
}

/** The decision of every story, set up beside the fire. */
export const TURNS: Record<StoryId, (ctx: SceneContext, told: Told) => Turn> = {
  // Somebody has planted a garden in the dry channel. Two gates: one leads into it, the small one past it.
  'first-water': (ctx, told) => {
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) ctx.set(plantPot({ seed: row * 4 + k + 1 }), 5.1 + k * 0.95, -9.4 - row * 1.25)
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * Math.PI * 0.62
      ctx.set({ object: made((s) => s.add(stone(k + 2, 0.8, 0.44, 0.6), PAINT.mauve)), solids: [{ x: 0, z: 0, radius: 0.36, top: 0.4 }] }, 10.4 + Math.sin(a) * 2.6, -8.2 - (1 - Math.cos(a)) * 5.4)
    }
    return hauls(told, [
      { way: 'through', build: (settled, done) => gate(ctx, 'through', 6.4, -7.4, 1.5, settled, done) },
      { way: 'round', build: (settled, done) => gate(ctx, 'round', 9.7, -7.4, 0.95, settled, done) },
    ])
  },
  // The bell can hang at the gate or at the spring.
  bell: (ctx, told) => {
    ctx.set(terrace({ radius: 0.7, height: 0.5, rim: PAINT.coral }), 6, -6.6)
    ctx.set(terrace({ radius: 0.7, height: 0.5, rim: PAINT.turquoise }), 10.2, -4.4)
    ctx.put(bellPost({ color: PAINT.coral }), 6, -8.4)
    for (const s of [-1, 1]) ctx.set(lanternPostStill(), 6 + s * 1.7, -7.2)
    ctx.set(jar({ shape: 'tall', color: PAINT.turquoise }), 11.4, -5)
    ctx.set(jar({ shape: 'round', color: PAINT.turquoise }), 11.2, -3.8)
    ctx.set(bowl({ color: PAINT.turquoise }), 10.9, -5.6)
    return either(ctx, told, { id: 'bell', kind: 'bell', object: sack({ color: PAINT.moss, trim: PAINT.gold }).object, carry: 'front', radius: 0.3, height: 0.8, stuff: 'cloth', weight: 0.7, x: 2.6, z: -2.4 }, [
      { way: 'gate', x: 6, z: -6.6, y: 0.5 },
      { way: 'spring', x: 10.2, z: -4.4, y: 0.5 },
    ])
  },
  // An empty cup stands in the margin of every page. Something could stand beside it.
  'missing-hour': (ctx, told) => {
    ctx.set(desk(), 5.6, -4.4, -0.5)
    ctx.set(bowl({ fill: 0, color: PAINT.bone }), 5.3, -4.2, 0, 0.78)
    return oneOf(
      ctx,
      told,
      [
        { way: 'cup', item: { id: 'cup', kind: 'cup', object: bowl({ fill: 0.8, color: PAINT.azure, contents: PAINT.sky }).object, carry: 'hand', radius: 0.14, height: 0.12, stuff: 'clay', weight: 0.1, x: 2.8, z: -3 } },
        { way: 'question', item: { id: 'pebble', kind: 'pebble', object: made((a) => a.add(stone(5, 0.26, 0.18, 0.22), PAINT.lavender, FLAT, { at: [0, 0.08, 0] })), carry: 'hand', radius: 0.14, height: 0.16, stuff: 'stone', weight: 0.1, x: 8, z: -2.6 } },
      ],
      { x: 5.9, z: -4.2, y: 0.78 },
    )
  },
  // The empty chair: at the end of the table or among the others.
  'long-table': (ctx, told) => {
    ctx.set(table({ width: 4.4, depth: 1.1, trim: PAINT.crimson }), 7, -5.4)
    for (const x of [5.4, 8.6]) for (const s of [-1, 1]) ctx.set(chair({ color: s > 0 ? PAINT.turquoise : PAINT.lemon }), x, -5.4 + s * 1.15, s > 0 ? 0 : Math.PI)
    return either(ctx, told, { id: 'chair', kind: 'chair', object: chair({ color: PAINT.crimson }).object, carry: 'front', radius: 0.34, height: 0.9, stuff: 'wood', weight: 0.35, x: 2.8, z: -2.6 }, [
      { way: 'middle', x: 7, z: -4.2 },
      { way: 'end', x: 10.1, z: -5.4, yaw: Math.PI / 2 },
    ])
  },
  // Oil for one lamp: at the door or up on the roof.
  'before-wind': (ctx, told) => {
    ctx.set(dwelling({ width: 5, depth: 4.4, height: 2.7, volumes: 1, roof: 'terrace', seed: 4 }), 8.4, -8.6)
    ctx.set(stairs({ width: 1.5, height: 2.7 }), 11.7, -8.4)
    ctx.set({ object: made((a) => a.add(rod([0, 0, 0], [0, 0.9, 0], 0.16, 0.2, 9), PAINT.bone)), solids: [{ x: 0, z: 0, radius: 0.2, top: 0.9 }] }, 6.6, -5.6)
    return either(ctx, told, { id: 'lamp', kind: 'lamp', object: lantern({ on: true }).object, carry: 'hand', radius: 0.16, height: 0.42, stuff: 'metal', weight: 0.2, x: 2.6, z: -2.6 }, [
      { way: 'door', x: 6.6, z: -5.6, y: 0.9 },
      { way: 'roof', x: 8.4, z: -7.6, y: 2.75 },
    ])
  },
  // Latch lays a hand on every gate, and always takes the long way round.
  handover: (ctx, told) => {
    const wing = made((a) => {
      a.add(board(1.5, 1, 0.1), PAINT.jade, TIMBER, { at: [0.75, 0.62, 0] })
      a.add(rod([0, 0, 0], [0, 1.4, 0], 0.08, 0.08, 9), PAINT.bark)
    })
    const [right, left] = [new THREE.Object3D(), new THREE.Object3D()]
    right.position.set(1.3, 1, 0.08)
    left.position.set(0.8, 1, 0.08)
    const swing = new THREE.Group()
    swing.add(wing, right, left)
    ctx.add(swing, 5, -5)
    ctx.set({ object: made((a) => a.add(rod([0, 0, 0], [0, 1.4, 0], 0.08, 0.08, 9), PAINT.bark)), solids: [{ x: 0, z: 0, radius: 0.1, top: 1.4 }] }, 6.7, -5)
    const lamps: Array<[number, number]> = [[8.6, -3.4], [11.2, -5], [12.2, -8], [10.4, -10.6]]
    for (const [x, z] of lamps) ctx.set(lanternPostStill(), x, z)
    const heading = swing.rotation.y
    return hauls(told, [
      {
        way: 'greeting',
        build: (settled, done) => {
          ctx.grip({
            id: 'wing', right, left, effort: 'push', value: 0, min: 0, max: 1.3, speed: 0.9, stuff: 'wood', weight: 0.3,
            stance: (v) => ({ x: 5 + Math.cos(v) * 1.05 + Math.sin(v) * 0.6, z: -5 - Math.sin(v) * 1.05 + Math.cos(v) * 0.6, yaw: 0 }),
            enabled: () => !settled(),
            moved: (v) => {
              swing.rotation.y = heading + v
            },
            arrived: (v, by) => {
              if (v > 1.2 && by === ctx.player) done()
            },
          })
          return { x: 5.8, z: -4.6, y: 1 }
        },
      },
      {
        way: 'detour',
        build: (settled, done) => {
          let passed = 0
          ctx.onTick(() => {
            const next = lamps[passed]
            if (settled() || !next || !ctx.near(next[0], next[1], 2.4)) return
            passed++
            if (passed === lamps.length) done()
          })
          return { x: 8.6, z: -3.4, y: 1 }
        },
      },
    ])
  },
  // One thing too many on board.
  barge: (ctx, told) => {
    ctx.set({ object: made((a) => a.add(board(7, 0.3, 3), PAINT.wood, TIMBER, { at: [0, -0.1, 0] })), solids: [{ x: 0, z: 0, half: [3.5, 1.5], top: 0.05, walkable: true }] }, 7.4, -5.2)
    return hauls(told, [
      { way: 'anchor', build: (settled, done) => push(ctx, 'anchor', anchor(), 5.6, -5.4, settled, done) },
      { way: 'piano', build: (settled, done) => push(ctx, 'piano', piano(), 9.2, -5.4, settled, done) },
    ])
  },
  // The map has a hole in the middle; something should live there.
  'blank-map': (ctx, told) => {
    ctx.set(terrace({ radius: 1.6, height: 0.55, rim: PAINT.rose }), 6, -5)
    ctx.set(rug({ width: 2, depth: 1.4, colors: [PAINT.bone, PAINT.sand, PAINT.cream, PAINT.bone] }), 6, -5, 0.2, 0.56)
    return oneOf(
      ctx,
      told,
      [
        { way: 'fish', item: { id: 'fish', kind: 'token', object: fish(), carry: 'hand', radius: 0.18, height: 0.2, stuff: 'wood', weight: 0.1, x: 2.8, z: -3 } },
        { way: 'chair', item: { id: 'little-chair', kind: 'token', object: small(chair({ color: PAINT.coral }).object, 0.34), carry: 'hand', radius: 0.16, height: 0.32, stuff: 'wood', weight: 0.1, x: 8.6, z: -2.8 } },
      ],
      { x: 6, z: -5, y: 0.6 },
    )
  },
}

/** A lamp post that stays as it is. */
function lanternPostStill(): { object: THREE.Object3D; solids: ReturnType<typeof lanternPost>['solids'] } {
  const { object, solids } = lanternPost({ on: true })
  return { object, solids }
}
