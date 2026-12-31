import * as THREE from 'three'
import { Nesters } from '@/engine/creatures/Nesters'
import { Turtles } from '@/engine/creatures/Turtles'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { steppedPool } from '@/engine/kit/terraces/pool'
import { gardenTerrace } from '@/engine/kit/terraces/terrace'
import { handTower } from '@/engine/kit/terraces/tower'
import { pipeTrench, roots } from '@/engine/kit/terraces/trench'
import { studio } from './viewer'

/**
 * Photo studio of the hanging garden.
 * ?show=pool&v=<0..8>&go=<0..8>      a stepped pool at level v, on its way to another
 * ?show=terrace&v=<0..8>&go=<0..8>   a terrace with three pools; &wet=<0..1> fills its channel and lets it pour
 * ?show=tower&v=<0..14>              the tower that holds the strokes
 * ?show=trench&v=<0..1>              a pipe laid bare along v of its length, and roots
 * ?show=animals&v=<0..1>             turtles and wagtails, dry at 0, with water around them at 1
 */
const EXHIBITS: Record<string, (v: number, go: number) => Prop> = {
  pool: (v, go) => {
    const pool = steppedPool()
    pool.show(v)
    pool.go(go)
    if (go >= 8) pool.spill(true)
    if (location.search.includes('drink')) pool.drink(true)
    pool.object.position.y = 2.1
    return pool
  },
  terrace: (v, go) => {
    const pools = [-11.2, 0, 11.2].map((x, i) => {
      const pool = steppedPool()
      pool.show(Math.max(0, v - i))
      pool.go(Math.max(0, go - i))
      return { x, pool }
    })
    const out = gardenTerrace({ half: 19.2, front: 11.5, back: 10.6, foot: 2.1, drop: 2.1, pools, sand: 4.9, gaps: [[16, 3.2]], taps: [-7.2, 0, 7.2], pours: [-3.6, 3.6], stones: [-11.2, 0, 11.2].map((x) => [x, -5.4]) })
    out.setChannel(room.num('wet', 0))
    out.setPour(room.num('wet', 0))
    out.object.position.y = 2.1
    return out
  },
  tower: (v) => {
    const out = handTower()
    out.setLevel(v)
    return out
  },
  trench: (v) => {
    const object = new THREE.Group()
    const a = pipeTrench({ from: [-4, -3], to: [3, 1], color: PAINT.crimson, seed: 2 })
    const b = pipeTrench({ from: [4, -3], to: [3.2, 1.4], color: PAINT.navy, seed: 3 })
    const r = roots({ from: [-2, 1.5], towards: 2 })
    a.dig(v)
    b.dig(v)
    r.grow(v)
    object.add(a.object, b.object, r.object)
    return { object, solids: [] }
  },
  animals: (v) => {
    const object = new THREE.Group()
    const at = (x: number, y: number): { at: THREE.Vector3; heading: number } => ({ at: new THREE.Vector3(x, y, 0), heading: x * 2 + 1 })
    const turtles = new Turtles([at(-1.6, 0), at(-0.6, 0)], 1)
    const birds = new Nesters([at(0.6, 0), at(1.7, 0)], 1)
    turtles.awake[0] = true
    turtles.water.fill(v > 0 ? 0.3 : -9)
    birds.water.fill(v > 0 ? 0.3 : -9)
    object.add(turtles.object, birds.object)
    return {
      object,
      solids: [],
      update(dt, time) {
        turtles.update(dt, time)
        birds.update(dt, time)
      },
    }
  },
}

const room = studio()
const v = room.num('v', 3)
const exhibit = (EXHIBITS[room.query.get('show') ?? 'pool'] as (v: number, go: number) => Prop)(v, room.num('go', v))
room.scene.add(exhibit.object)
if (room.query.has('person')) {
  const f = room.person(room.num('px', 3.2), room.num('pz', 5), room.num('pf', 200))
  f.object.position.y = 2.1
}
room.shoot((dt, time) => exhibit.update?.(dt, time))
