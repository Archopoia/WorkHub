import * as THREE from 'three'
import { vi } from 'vitest'
import { TRAVELLER } from '@/engine/figure/look'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { World } from '@/engine/World'
import { Game } from '@/game/Game'
import type { SceneContext } from '@/game/stage'
import type { Scene } from '@/game/StageRunner'
import { atmosphereOf, facing } from '@/world/atmosphere'
import type { BakedWorld } from '@/world/bake'

/*
 * The whole game without a screen: the same body, hands, herd, people and scenes as in the browser,
 * only nobody draws them. Import this before anything that imports the pipeline.
 */
vi.mock('@/engine/render/InkPipeline', () => ({
  InkPipeline: class {
    scale = 1
    renderer = null
    onLost = (): void => {}
    setPalette(): void {}
    setUniform(): void {}
    resize(): void {}
    render(): void {}
    dispose(): void {}
  },
}))

const SCREEN = { left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 }

/** Level sand to the horizon. */
export function flatLand(): BakedWorld {
  const land = (size: number, cell: number): BakedWorld['land'] => ({ size, cell, origin: -((size - 1) * cell) / 2, heights: new Float32Array(size * size) })
  return { plan: { seed: 1, radius: 900, clearings: [], tracks: [] }, land: land(512, 2), far: land(64, 100), track: new Float32Array(512 * 512) }
}

export function unseenGame(baked: BakedWorld = flatLand(), yaw = 0): Game {
  const page = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('navigator', { language: 'en-GB', getGamepads: () => [] })
  const canvas = Object.assign(new EventTarget(), { getBoundingClientRect: () => SCREEN }) as unknown as HTMLCanvasElement
  const game = new Game({ canvas, world: new World(baked, []), look: { figure: TRAVELLER, mount: FIRST_MOUNT } })
  game.setAir(facing(atmosphereOf('noon', null), yaw), 0)
  game.resize(SCREEN.width, SCREEN.height)
  return game
}

/** A scene in the middle of the land, seen from the road, with the tools that built it. */
export function openScene(game: Game, build: (ctx: SceneContext) => void = () => {}): { ctx: SceneContext; scene: Scene } {
  let tools: SceneContext | null = null
  const scene = game.open('test', { x: 0, z: 0, yaw: 0 }, (ctx) => {
    tools = ctx
    build(ctx)
  })
  return { ctx: tools as unknown as SceneContext, scene }
}

/** Has the traveller go in a direction as with a stick, for so long. The camera looks along -z. */
export async function lean(game: Game, x: number, z: number, seconds: number): Promise<void> {
  const s = Math.sin(game.rig.yaw)
  const c = Math.cos(game.rig.yaw)
  game.input.lean(x * c + z * s, x * s - z * c)
  await game.run(seconds)
  game.input.lean(0, 0)
  // The hand is off the stick from the next picture on.
  await game.run(1 / 60)
}

export const flat = (a: THREE.Vector3, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z)
