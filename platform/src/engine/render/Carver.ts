import type * as THREE from 'three'
import type { Carving, Shape } from './carve'

/** Has simpler shapes carved in a worker. Where there is no worker nothing ever comes back, and everything is drawn as it was built. */
export class Carver {
  private worker: Worker | null = null
  private readonly waiting = new Map<number, (carving: Carving) => void>()
  private orders = 0

  constructor() {
    if (typeof Worker === 'undefined') return
    try {
      this.worker = new Worker(new URL('./chisel.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = ({ data: { id, carving } }: MessageEvent<{ id: number; carving: Carving | null }>) => {
        const done = this.waiting.get(id)
        this.waiting.delete(id)
        if (carving) done?.(carving)
        else this.dispose()
      }
      this.worker.onerror = () => this.dispose()
    } catch {
      this.worker = null
    }
  }

  /** Orders simpler versions of a shape, whose lists are given away with it. `done` runs between two pictures, or never. */
  order(shape: Shape, done: (carving: Carving) => void): void {
    if (!this.worker) return
    const id = ++this.orders
    this.waiting.set(id, done)
    const lists = [shape.position, shape.normal, shape.color, shape.part, shape.index, ...(shape.pull ? [shape.pull] : [])]
    this.worker.postMessage({ id, shape }, { transfer: lists.map((list) => list.buffer) })
  }

  /** Everything that was ordered has come back, or never will. */
  get idle(): boolean {
    return this.waiting.size === 0
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.waiting.clear()
  }
}

/** The corners of a geometry, or null when it has none that can be carved. */
export function shapeOf(geometry: THREE.BufferGeometry, dyed: boolean, scale: number): Shape | null {
  const { position: at, normal, color, part, skinIndex, skinWeight } = geometry.attributes
  if (!at || !normal) return null
  const { count } = at
  const own = geometry.getIndex()
  const index = Uint32Array.from({ length: own?.count ?? count }, (_, i) => own?.getX(i) ?? i)
  const shape = { position: new Float32Array(count * 3), normal: new Int8Array(count * 4), color: new Uint8Array(count * 4).fill(255), part: new Float32Array(count), pull: skinIndex && skinWeight ? new Float32Array(count * 3) : null, index, scale }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      shape.position[i * 3 + k] = at.getComponent(i, k)
      shape.normal[i * 4 + k] = Math.round(normal.getComponent(i, k) * 127)
      if (dyed && color) shape.color[i * 4 + k] = Math.min(255, Math.round(color.getComponent(i, k) * 255))
    }
    if (part) shape.part[i] = part.getX(i)
    if (!shape.pull || !skinIndex || !skinWeight) continue
    // Every bone has a point of its own somewhere in a cube of a metre; a corner lies between those of the bones it follows.
    for (let w = 0; w < 4; w++) {
      for (let k = 0; k < 3; k++) shape.pull[i * 3 + k] = (shape.pull[i * 3 + k] as number) + skinWeight.getComponent(i, w) * (((skinIndex.getComponent(i, w) * 0.618 + 0.37) * (3 + 4 * k)) % 1)
    }
  }
  return shape
}
