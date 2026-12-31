import * as THREE from 'three'
import type { CameraRig } from '@/engine/CameraRig'
import { PAINT } from '@/engine/kit/paint'
import { Dust } from '@/engine/nature/Dust'
import type { World } from '@/engine/World'
import { BLOOM, GRASS } from '@/world/LifeField'
import type { Feel, Stuff } from './hands/reach'
import type { GameSound } from './sound'

/** Farther than this from the ears, a touch is seen but knocks nothing. */
const FELT = 9

/** What happens when two things meet: dust or drops, a sound, a small knock of the view. */
export class Contact implements Feel {
  readonly dust = new Dust()
  private readonly at = new THREE.Vector3()

  constructor(
    private readonly world: World,
    private readonly rig: CameraRig,
    private readonly sound: () => GameSound,
    private readonly ear: THREE.Vector3,
  ) {
    world.scene.add(this.dust.object)
  }

  contact(at: THREE.Vector3, { weight, stuff, lands = false }: { weight: number; stuff: Stuff; lands?: boolean }): void {
    if (stuff === 'water') this.dust.splash(at, 0.3 + weight)
    else if (lands) {
      const p = this.at.copy(at).setY(at.y + 0.05)
      const alive = this.world.life.at(p.x, p.z, GRASS)
      if (alive < 0.5) this.dust.puff(p, 0.06 + weight * 0.55)
      else if (this.world.life.at(p.x, p.z, BLOOM) > 0.5) this.dust.puff(p, weight * 0.4, PAINT.rose)
    }
    this.sound().play(`contact-${stuff}`, { x: at.x, y: at.y, z: at.z, strength: weight })
    const far = at.distanceTo(this.ear)
    if (weight > 0.2 && far < FELT) this.rig.kick(weight * (1 - far / FELT))
  }

  hear(name: string, at: THREE.Vector3, strength = 1): void {
    this.sound().play(name, { x: at.x, y: at.y, z: at.z, strength })
  }

  frame(dt: number): void {
    this.dust.update(dt)
  }

  dispose(): void {
    this.dust.dispose()
  }
}
