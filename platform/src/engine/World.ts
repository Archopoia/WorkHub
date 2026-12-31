import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import type { BakedWorld } from '@/world/bake'
import { LIFE_EXTENT, LIFE_SIZE, LifeField } from '@/world/LifeField'
import { SolidIndex, type Ground, type Solid } from './player/Mover'
import { Bundle } from './render/Bundle'
import type { Quality } from './render/Governor'
import { sunDirection } from './render/InkMaterial'
import type { Palette } from './render/palette'
import { SunShadow } from './render/SunShadow'
import { landNormalTexture, Terrain } from './render/Terrain'

/** The stage everything stands on: ground, sun, life, and what blocks the way. */
export class World implements Ground {
  readonly scene = new THREE.Scene()
  readonly solids = new SolidIndex()
  readonly life = new LifeField()
  readonly terrain: Terrain
  readonly sun = new SunLight(0xffffff, 1)
  /** Share of the plants and stones that are there only to be looked at, 0 to 1. Whatever strews them reads it. */
  plenty = 1
  private readonly shadow = SunShadow.of(this.sun)
  private readonly bundle = new Bundle()
  private readonly lifeTexture: THREE.DataTexture
  /** The graphics card has the whole field, so that from now on only rows that change have to be sent. */
  private lifeSent = false
  private growth = 0

  constructor(
    readonly baked: BakedWorld,
    regionTints: readonly string[],
  ) {
    this.lifeTexture = new THREE.DataTexture(this.life.now, LIFE_SIZE, LIFE_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType)
    this.lifeTexture.minFilter = THREE.LinearFilter
    this.lifeTexture.magFilter = THREE.LinearFilter
    this.lifeTexture.onUpdate = () => {
      this.lifeSent = true
    }
    this.lifeTexture.needsUpdate = true
    this.terrain = new Terrain({
      land: baked.land,
      far: baked.far,
      normals: landNormalTexture(baked.land, baked.track),
      life: this.lifeTexture,
      lifeExtent: LIFE_EXTENT,
      regionTints,
    })
    this.scene.add(this.terrain.mesh)
    this.sun.position.copy(sunDirection)
    this.sun.castShadow = true
    this.shadow.ground = (x, z) => this.heightAt(x, z)
    this.scene.add(this.sun, this.bundle.group)
    this.shadow.onMap = (off) => this.bundle.shade(off)
    this.scene.onBeforeRender = (renderer, scene, camera) => this.bundle.gather(scene, camera, renderer.getRenderTarget()?.height ?? renderer.domElement.height)
    this.scene.onAfterRender = () => this.bundle.release()
    LifeField.rehearse()
  }

  heightAt(x: number, z: number): number {
    return this.terrain.heightAt(x, z)
  }

  /** Adds an object standing on the ground at x, z; returns a function that takes it away. */
  add(object: THREE.Object3D, x?: number, z?: number, lift = 0): () => void {
    if (x !== undefined && z !== undefined) object.position.set(x, this.heightAt(x, z) + lift, z)
    this.scene.add(object)
    return () => {
      this.scene.remove(object)
    }
  }

  block(solid: Solid): () => void {
    return this.solids.add(solid)
  }

  /** Takes things out of the scene that never move, change or vanish, and draws them for nearly nothing. Returns what takes them away. */
  weld(objects: readonly THREE.Object3D[]): () => void {
    return this.bundle.weld(objects)
  }

  /** What stands in the land has been made ready to be seen from afar, so that pictures get no quicker by waiting. */
  get settled(): boolean {
    return this.bundle.settled
  }

  /** Shows changes of life that did not grow, such as a world that is made as it has become since the last visit. */
  refreshLife(): void {
    this.life.takeChanges((start, count) => {
      if (this.lifeSent) this.lifeTexture.addUpdateRange(start, count)
      this.lifeTexture.needsUpdate = true
    })
  }

  /** Hands the graphics card everything again that it was only sent once or in parts, after it has lost it. */
  resend(): void {
    this.shadow.renew()
    this.bundle.resend()
    this.lifeSent = false
    this.lifeTexture.clearUpdateRanges()
    this.lifeTexture.needsUpdate = true
  }

  /** How finely the land, its shadows and its plants are drawn. Nothing moves or stands elsewhere because of it. */
  setQuality({ shadow, reach, every, ground, plants }: Quality): void {
    this.shadow.mapSize.set(shadow, shadow)
    this.shadow.camera.far = reach
    this.shadow.every = every
    this.shadow.renew()
    this.terrain.refine(ground)
    this.plenty = plants
  }

  setPalette(palette: Palette): void {
    this.terrain.setPalette(palette)
  }

  /** Grows the land a little, ten times a second. */
  tick(dt: number): void {
    this.growth += dt
    if (this.growth < 0.1) return
    this.life.advance(this.growth)
    this.growth = 0
    this.refreshLife()
  }

  dispose(): void {
    this.bundle.dispose()
    this.terrain.dispose()
    this.lifeTexture.dispose()
    this.sun.dispose()
  }
}
