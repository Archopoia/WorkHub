import * as THREE from 'three'
import { TRAVELLER } from '@/engine/figure/look'
import { basin, sluice } from '@/engine/kit/works'
import { jar } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import type { Item } from '@/game/hands/Item'
import type { Stage, StageContext } from '@/game/stage'
import type { Station } from '@/stations/contract'

/**
 * A test ground for everything hands can do, dressed up as a station: a rope to haul, a beam
 * to swing, jars to carry, a ring to roll, ropes to tie, a trough for the herd, people to lead.
 */

const STEPS = ['gate', 'beam', 'jar', 'ring', 'rope', 'herd', 'lead', 'give'] as const
type Step = (typeof STEPS)[number]
interface Form {
  steps: readonly Step[]
}
type State = readonly Step[]

function mesh(g: THREE.BufferGeometry, color: string, hatch = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(g, ink({ color, hatch }))
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function build(ctx: StageContext<Form, State, Step>): Stage {
  const { story } = ctx
  const did = (s: Step): void => {
    if (!ctx.state().includes(s)) ctx.act(s)
  }

  // A gate on a long rope: walking backwards with the handle lifts it.
  const gate = ctx.put(sluice({ color: PAINT.azure }), -9, -8)
  const handle = new THREE.Group()
  const bar = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8).rotateZ(Math.PI / 2), PAINT.bark)
  handle.add(bar)
  const right = new THREE.Object3D()
  right.position.set(0.2, 0, 0)
  const left = new THREE.Object3D()
  left.position.set(-0.2, 0, 0)
  handle.add(right, left)
  ctx.add(handle, -9, -6, 1.02)
  const ropeEnd = ctx.at(-9, -7.4, 1.5)
  const rope = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2), PAINT.sand)
  ctx.add(rope, -9, -7.4, 1.5)
  ctx.grip({
    id: 'gate',
    stance: (v) => ({ x: -9, z: -5.4 + v * 1.6, yaw: 0 }),
    right,
    left,
    effort: 'pull',
    value: 0,
    min: 0,
    max: 2,
    notches: [0, 1, 2],
    speed: 0.95,
    stuff: 'wood',
    weight: 0.7,
    moved: (v) => {
      gate.prop.setOpen(v / 2)
      handle.position.copy(ctx.at(-9, -6 + v * 1.6, 1.02))
      const d = handle.position.distanceTo(ropeEnd)
      rope.scale.set(1, 1, d)
      rope.lookAt(handle.position)
    },
    arrived: (v, by) => {
      if (v === 2 && by === ctx.player) did('gate')
    },
  })

  // A beam that swings around its post while one walks with it.
  const beam = new THREE.Group()
  beam.add(mesh(new THREE.BoxGeometry(3.4, 0.16, 0.18), PAINT.bark), mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.15, 10).translate(0, -0.5, 0), PAINT.slate))
  const br = new THREE.Object3D()
  br.position.set(1.42, 0, 0.1)
  const bl = new THREE.Object3D()
  bl.position.set(1.05, 0, 0.1)
  beam.add(br, bl)
  ctx.add(beam, 0, -8, 1.05)
  ctx.grip({
    id: 'beam',
    stance: (v) => ({ x: Math.cos(-v) * 1.22 + Math.sin(-v) * 0.6, z: -8 - Math.sin(-v) * 1.22 + Math.cos(-v) * 0.6, yaw: v }),
    right: br,
    left: bl,
    effort: 'push',
    value: 0,
    min: 0,
    max: Math.PI / 2,
    speed: 0.9,
    stuff: 'wood',
    weight: 0.5,
    moved: (v) => {
      beam.rotation.y = ctx.turn(-v)
    },
    arrived: (v, by) => {
      if (v > 1 && by === ctx.player) did('beam')
    },
  })

  // Jars and two flat stones they belong on.
  const jars: Item[] = [0, 1].map((i) => {
    const p = jar({ shape: 'round', height: 0.62, color: [PAINT.coral, PAINT.ochre][i] as string })
    return ctx.item({ id: `jar${i}`, kind: 'jar', object: p.object, carry: 'front', radius: 0.26, height: 0.62, stuff: 'clay', x: 7 + i * 0.9, z: -3 })
  })
  for (const i of [0, 1]) {
    ctx.set({ object: mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.4, 16).translate(0, 0.2, 0), PAINT.bone), solids: [{ x: 0, z: 0, radius: 0.5, top: 0.4, walkable: true }] }, 9 + i * 1.6, -9)
    ctx.socket({ id: `stone${i}`, x: 9 + i * 1.6, z: -9, y: 0.4, accepts: (it) => it.kind === 'jar', placed: (_, by) => by === ctx.player && did('jar') })
  }

  // A stone ring that is rolled like a wheel and laid around a spring.
  const ring = new THREE.Group()
  ring.add(mesh(new THREE.TorusGeometry(0.44, 0.13, 10, 26).rotateY(Math.PI / 2), PAINT.bone, 0.8))
  ctx.item({ id: 'ring', kind: 'ring', object: ring, carry: 'roll', radius: 0.57, height: 1.14, stuff: 'stone', weight: 0.9, x: 5, z: 4 })
  ctx.set({ object: mesh(new THREE.CylinderGeometry(0.9, 1, 0.12, 20).translate(0, 0.06, 0), PAINT.azure), solids: [] }, 11, 3)
  ctx.socket({ id: 'spring', x: 11, z: 3, accepts: (it) => it.kind === 'ring', placed: (_, by) => by === ctx.player && did('ring') })

  // Ropes between a coil and two posts.
  const posts = [ctx.post({ id: 'post0', x: -8, z: 9 }), ctx.post({ id: 'post1', x: -3, z: 12 })]
  ctx.coil({ id: 'coil', color: PAINT.crimson, x: -11, z: 3, count: 2, accepts: () => true, changed: (tied, by) => tied.length === posts.length && by === ctx.player && did('rope') })

  // A trough for the herd.
  const pool = ctx.put(basin({ radius: 1.5, height: 0.42 }), 3, 12)
  pool.prop.setLevel(0.8)
  ctx.fold({ id: 'trough', x: 3, z: 12, radius: 2.15, manner: 'drink', changed: (n) => n >= 3 && did('herd') })

  // Somebody to lead to a lookout, and somebody with open hands.
  const ada = ctx.cast({ id: 'ada', name: { en: 'Ada', fr: 'Ada' }, look: { ...TRAVELLER, garmentColor: PAINT.leaf, headwear: 'turban', cape: null }, x: 1, z: 2, face: [1, 9] })
  ctx.companion(ada)
  ctx.watch({ id: 'lookout', x: -2, z: -14, spots: [{ x: -2, z: -14, face: [-2, -30] }], changed: (p) => p.length > 0 && did('lead') })
  ctx.set({ object: mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.2, 9).translate(0, 0.1, 0), PAINT.terracotta), solids: [] }, -2, -14)
  const bo = ctx.cast({ id: 'bo', name: { en: 'Bo', fr: 'Bo' }, look: { ...TRAVELLER, garment: 'robe', garmentColor: PAINT.rose, headwear: 'brim', cape: null }, x: 6, z: -12, face: [6, 0] })
  ctx.receiver(bo, (it) => it.kind === 'jar', () => {
    bo.gesture('bow')
    did('give')
  })
  ctx.perch({ x: -4, z: -4, y: 1.7 })
  ctx.set({ object: mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.7, 8).translate(0, 0.85, 0), PAINT.bone), solids: [{ x: 0, z: 0, radius: 0.14, top: 1.7 }] }, -4, -4)
  ctx.herd.scent = ctx.at(0, -80, 1)

  return {
    play: async () => {
      void story.say(ada, { en: 'Everything here can be touched.', fr: 'Ici, tout peut se prendre en main.' }, { gesture: 'wave' })
      ctx.lead({ x: -9, z: -6, y: 1 })
      await story.until(() => STEPS.every((s) => ctx.state().includes(s)))
      void jars
      await story.wait(2)
    },
    awake: () => gate.prop.setOpen(1),
  }
}

export const yard: Station<Form, State, Step> = {
  id: 'baseline',
  edition: 1,
  name: { en: 'The yard', fr: 'La cour' },
  pitch: { en: 'Try everything.', fr: 'Tout essayer.' },
  notice: { en: 'Nothing is observed here.', fr: 'Rien n’est observé ici.' },
  shows: { en: 'Nothing.', fr: 'Rien.' },
  silent: { en: 'Everything.', fr: 'Tout.' },
  claims: {},
  onlyIf: null,
  memory: 'hand',
  families: [{ en: 'Only one', fr: 'Une seule' }],
  rule: [{ en: 'Try everything.', fr: 'Essayez tout.' }],
  echo: { line: { en: 'Nothing.', fr: 'Rien.' }, values: [], plain: { en: 'Nothing.', fr: 'Rien.' }, seen: { en: 'A yard.', fr: 'Une cour.' }, of: () => null },
  minutes: [3, 3, 3],
  observables: [],
  yields: () => [],
  rules: {
    deal: () => ({ steps: STEPS }),
    begin: () => [],
    act: (_, state, action) => (state.includes(action) ? state : [...state, action]),
    over: (form, state) => state.length === form.steps.length,
    progress: (form, state) => state.length / form.steps.length,
    read: () => ({ evidence: [], facts: [], flags: [], commitments: [], measures: {} }),
  },
  policy: (form) => form.steps.map((a, i) => ({ t: i, a })),
  stage: () => Promise.resolve(build),
  plain: () => Promise.reject(new Error('the yard has no page')),
  pilot: () =>
    Promise.resolve({
      act: async (step, hands, _form, { at }) => {
        const go = async (x: number, z: number): Promise<void> => {
          const p = at(x, z)
          await hands.walk(p.x, p.z)
        }
        if (step === 'gate') {
          await hands.haul('gate', 1)
          await hands.haul('gate', 2)
        } else if (step === 'beam') {
          await go(0, -5.5)
          await hands.haul('beam', Math.PI / 2)
        } else if (step === 'jar') {
          await go(5.5, -5.5)
          await hands.bring('jar0', 'stone0')
        } else if (step === 'ring') {
          await hands.bring('ring', 'spring')
        } else if (step === 'rope') {
          await go(2, 6)
          await go(-8, 4)
          await hands.touch('coil')
          await go(-9.5, 6)
          await hands.touch('post0')
          await go(-10.4, 4.6)
          await hands.touch('coil')
          await go(-6.5, 6.2)
          await go(-4, 10)
          await hands.touch('post1')
        } else if (step === 'herd') {
          await go(1, 9.6)
          await hands.leave(3)
        } else if (step === 'lead') {
          await hands.touch('ada')
          await go(-3, -3)
          await go(-3, -11.5)
          await hands.touch('ada')
        } else {
          await go(5, -4)
          await hands.touch('jar1')
          await hands.touch('bo.hands')
        }
      },
    }),
}
