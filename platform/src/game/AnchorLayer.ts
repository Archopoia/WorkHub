import * as THREE from 'three'
import type { PointInWorld } from './hud'

interface Pin {
  el: HTMLElement
  at: PointInWorld
  /** Keep on screen when the point leaves it. */
  clamp: boolean
  /** The element hangs below its point instead of standing on it. */
  below: boolean
  margin: number
}

export type PinOptions = Partial<Pick<Pin, 'clamp' | 'below' | 'margin'>>

/** Height kept free at the bottom of the screen for the row of buttons, and at the top for the caption. */
const FOOT = 74
const HEAD = 34

const V = new THREE.Vector3()

/**
 * Keeps interface elements pinned to points of the world. Runs once per drawn frame and
 * writes transforms directly, so React never re-renders because the camera moved.
 */
export class AnchorLayer {
  private readonly pins = new Set<Pin>()
  private width = 1
  private height = 1

  resize(width: number, height: number): void {
    this.width = width
    this.height = height
  }

  pin(el: HTMLElement, at: PointInWorld, options: PinOptions = {}): () => void {
    const pin: Pin = { el, at, clamp: options.clamp ?? false, below: options.below ?? false, margin: options.margin ?? 16 }
    this.pins.add(pin)
    el.style.visibility = 'hidden'
    return () => {
      this.pins.delete(pin)
    }
  }

  /** Screen position in CSS pixels of a world point; `behind` when it is not in front of the camera. */
  project(point: THREE.Vector3, camera: THREE.PerspectiveCamera): { x: number; y: number; behind: boolean } {
    V.copy(point).applyMatrix4(camera.matrixWorldInverse)
    const behind = V.z > -camera.near
    V.applyMatrix4(camera.projectionMatrix)
    return { x: (V.x * 0.5 + 0.5) * this.width, y: (0.5 - V.y * 0.5) * this.height, behind }
  }

  update(camera: THREE.PerspectiveCamera): void {
    camera.updateMatrixWorld()
    for (const pin of this.pins) {
      const { x, y, behind } = this.project(pin.at(), camera)
      const { el, margin } = pin
      let px = x
      let py = y
      let visible = !behind && x > -80 && x < this.width + 80 && y > -80 && y < this.height + 80
      if (pin.clamp) {
        const hw = el.offsetWidth / 2
        const h = el.offsetHeight
        if (behind) {
          px = this.width - x
          py = this.height
        }
        px = Math.min(this.width - hw - margin, Math.max(hw + margin, px))
        py = pin.below ? Math.min(this.height - margin - FOOT - h, Math.max(margin + HEAD, py)) : Math.min(this.height - margin - FOOT, Math.max(h + margin + HEAD, py))
        visible = true
      }
      el.style.visibility = visible ? 'visible' : 'hidden'
      if (visible) el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`
    }
  }
}
