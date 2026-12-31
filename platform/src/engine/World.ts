import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import type { BakedWorld } from '@/world/bake'
import { LIFE_EXTENT, LIFE_SIZE, LifeField } from '@/world/LifeField'
import { SolidIndex, type Ground, type Solid } from './player/Mover'
import { sunDirection } from './render/InkMaterial'
import type { Palette } from './render/palette'
import { landNormalTexture, Terrain } from './render/Terrain'

/** The stage everything stands on: ground, sun, life, and what blocks the way. */
export class World implements Ground {
  readonly scene = new THREE.Scene()
  readonly solids = new SolidIndex()
  readonly life = new LifeField()
  readonly terrain: Terrain
  readonly sun: InstanceType<typeof SunLight>
  private readonly lifeTexture: THREE.DataTexture
  private growth = 0

  constructor(
    readonly baked: BakedWorld,
    regionTints: readonly string[],
  ) {
    this.lifeTexture = new THREE.DataTexture(this.life.now, LIFE_SIZE, LIFE_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType)
    this.lifeTexture.minFilter = THREE.LinearFilter
    this.lifeTexture.magFilter = THREE.LinearFilter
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
    this.sun = new SunLight(0xffffff, 1)
    this.sun.position.copy(sunDirection)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.far = 260
    this.sun.shadow.bias = -0.0008
    this.sun.shadow.normalBias = 0.12
    this.scene.add(this.sun)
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

  /** Uploads life changes made outside the growth animation. */
  refreshLife(): void {
    this.lifeTexture.needsUpdate = true
  }

  setShadows(size: number, reach: number): void {
    const { shadow } = this.sun
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size)
      shadow.map?.dispose()
      shadow.map = null
    }
    shadow.camera.far = reach
  }

  setPalette(palette: Palette): void {
    this.terrain.setPalette(palette)
  }

  /** Grows the land a little; the texture is refreshed ten times a second while it does. */
  tick(dt: number): boolean {
    this.growth += dt
    if (this.growth < 0.1) return false
    const changed = this.life.advance(this.growth)
    this.growth = 0
    if (changed) this.lifeTexture.needsUpdate = true
    return changed
  }

  dispose(): void {
    this.terrain.dispose()
    this.lifeTexture.dispose()
    this.sun.dispose()
  }
}
