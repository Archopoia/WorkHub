import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { CameraRig } from '@/engine/CameraRig'
import { Figure } from '@/engine/figure/Figure'
import { strangerLook, TRAVELLER } from '@/engine/figure/look'
import { Input } from '@/engine/input/Input'
import { rockGeometry, type RockStyle } from '@/engine/kit/rocks'
import { Loop } from '@/engine/Loop'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { Player } from '@/engine/player/Player'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { ink, inkGlobals } from '@/engine/render/InkMaterial'
import { World } from '@/engine/World'
import { bakeWorld } from '@/world/bake'
import { trackMask, type LandPlan } from '@/world/heightfield'
import { DAMP, GRASS, BLOOM } from '@/world/LifeField'

/** A bare walkable desert for trying the engine by hand or from a script. */
const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
const canvas = document.getElementById('c') as HTMLCanvasElement
const pipeline = new InkPipeline(canvas, { preserveDrawingBuffer: true })
const plan: LandPlan = {
  seed: 7,
  radius: 900,
  clearings: [{ x: 0, z: 0, radius: 46, falloff: 60 }],
  tracks: Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2
    return { width: 3.2, points: [[0, 0], [Math.sin(a + 0.1) * 180, -Math.cos(a + 0.1) * 180], [Math.sin(a - 0.08) * 420, -Math.cos(a - 0.08) * 420], [Math.sin(a) * 700, -Math.cos(a) * 700]] as [number, number][] }
  }),
}
const baked = await bakeWorld(plan)
const world = new World(baked, ['#e9e2f4', '#f7e8cf', '#e6e8e6', '#f2cdbd', '#f8dfc0', '#e3efdf', '#f6d3da', '#dfe6f7'])
world.life.bloomAt(0, 0, 40, 60, { [GRASS]: 0.9, [DAMP]: 0.8, [BLOOM]: 0.6 })
world.life.settle()
world.refreshLife()
const rng = createRng(3)
const styles: RockStyle[] = ['mesa', 'needle', 'mushroom', 'mesa', 'fin', 'needle', 'boulder']
for (let i = 0; i < 46; i++) {
  const style = styles[i % styles.length] as RockStyle
  const a = rng.range(0, Math.PI * 2)
  const r = rng.range(90, 780)
  const x = Math.sin(a) * r
  const z = -Math.cos(a) * r
  if (trackMask(plan, x, z) > 0.05) continue
  const h = style === 'mesa' ? rng.range(26, 70) : style === 'needle' ? rng.range(30, 85) : style === 'mushroom' ? rng.range(14, 30) : style === 'fin' ? rng.range(20, 46) : rng.range(3, 7)
  const rad = style === 'mesa' ? rng.range(22, 46) : style === 'needle' ? rng.range(6, 12) : style === 'mushroom' ? rng.range(7, 13) : style === 'fin' ? rng.range(9, 15) : rng.range(2, 5)
  const m = new THREE.Mesh(rockGeometry({ seed: 100 + i, radius: rad, height: h, style }), ink({ color: ['#dd9a7c', '#c97f77', '#e8b48c', '#b97a86'][i % 4] as string, pattern: 'strata', scale: h / 12 }))
  m.rotation.y = rng.range(0, 6)
  m.castShadow = m.receiveShadow = true
  world.add(m, x, z)
  world.block({ x, z, radius: rad * 1.05, bottom: -50, top: 200 })
}
const people: Figure[] = []
for (let i = 0; i < 5; i++) {
  const f = new Figure(strangerLook(rng), i + 3)
  const a = i * 1.1
  const x = Math.sin(a) * 6
  const z = -12 - Math.cos(a) * 3
  f.place(new THREE.Vector3(x, world.heightAt(x, z), z), Math.PI + (i - 2) * 0.4)
  f.talking = i % 2 === 0
  world.scene.add(f.object)
  world.block({ x, z, radius: 0.35, bottom: -50, top: 60 })
  people.push(f)
}

const player = new Player(world, { figure: TRAVELLER, mount: { ...FIRST_MOUNT, style: (q.get('mount') as 'skiff' | 'ray' | 'board' | null) ?? 'skiff' } })
player.place(num('x', 0), num('z', 4), THREE.MathUtils.degToRad(num('yaw', 0)))
const input = new Input(canvas)
const rig = new CameraRig(world, world.solids)
rig.distance = num('dist', 6.2)
const subject = { position: player.shown, yaw: 0, speed: 0, skiffing: false }
subject.yaw = player.shownYaw
rig.snap(subject)
if (q.has('cam')) rig.yaw = THREE.MathUtils.degToRad(num('cam', 0))

const loop = new Loop()
let frame = input.poll(1 / 60)
let jumpQueued = false
input.onVerb((v) => {
  if (v === 'jump') jumpQueued = true
  if (v === 'skiff') player.mover.toggleSkiff()
})
loop.onTick((dt) => {
  const s = Math.sin(rig.yaw)
  const c = Math.cos(rig.yaw)
  player.tick(
    { x: s * frame.moveY + c * frame.moveX, z: -c * frame.moveY + s * frame.moveX, run: input.isHeld('run'), jump: jumpQueued, jumpHeld: input.isHeld('jump') },
    dt,
  )
  jumpQueued = false
  world.tick(dt)
})
const fit = (): void => {
  pipeline.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio, num('dpr', 1)))
  rig.resize(window.innerWidth, window.innerHeight)
}
window.addEventListener('resize', fit)
fit()
let draw = true
loop.onFrame((dt, alpha) => {
  frame = input.poll(dt)
  player.frame(dt, alpha)
  subject.yaw = player.shownYaw
  subject.speed = player.mover.speed
  subject.skiffing = player.mover.mode === 'skiff'
  rig.update(dt, subject, frame)
  for (const p of people) {
    p.gaze = player.shown
    p.update(dt)
  }
  world.terrain.follow(rig.camera.position.x, rig.camera.position.z)
  inkGlobals.uTime.value = loop.time
  pipeline.setUniform('uTime', loop.time)
  if (draw) pipeline.render(world.scene, rig.camera)
  input.endFrame()
})

const api = {
  loop,
  player,
  rig,
  input,
  world,
  pipeline,
  /** Advances the world by whole frames, drawing only the last one. */
  run(seconds: number): void {
    draw = false
    const n = Math.round(seconds * 60)
    for (let i = 0; i < n - 1; i++) loop.advance(1 / 60)
    draw = true
    loop.advance(1 / 60)
  },
}
declare global {
  interface Window {
    __wh: typeof api
  }
}
window.__wh = api
if (q.has('auto')) api.run(0.2)
else loop.start()
document.title = 'ready'
