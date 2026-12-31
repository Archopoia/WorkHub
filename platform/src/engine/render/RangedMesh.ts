import * as THREE from 'three'

/** Gaps up to this many corners are drawn along: that costs less than starting anew. */
const BRIDGE = 384

/**
 * A mesh of which any stretches can be drawn in one call. The list of stretches is made anew for every
 * picture, so what nobody can see costs nothing. three.js hands the list over as it does for its own
 * batches, or stretch by stretch where a graphics card cannot take several at once.
 */
export class RangedMesh<M extends THREE.Material = THREE.Material> extends THREE.Mesh<THREE.BufferGeometry, M> {
  readonly isBatchedMesh = true
  _multiDrawStarts: Int32Array
  _multiDrawCounts: Int32Array
  _multiDrawCount = 0
  readonly _matricesTexture = null
  readonly _indirectTexture = null
  readonly _colorsTexture = null

  constructor(geometry: THREE.BufferGeometry, material: M) {
    super(geometry, material)
    this.frustumCulled = false
    this._multiDrawStarts = new Int32Array(16)
    this._multiDrawCounts = new Int32Array(16)
  }

  /** Begins a new list. */
  begin(): void {
    this._multiDrawCount = 0
  }

  /** Adds a stretch of the index list. Stretches that follow closely upon the last one are drawn together with it. */
  stretch(start: number, count: number, bridge = BRIDGE): void {
    if (count <= 0) return
    if (this._multiDrawCount === this._multiDrawStarts.length) this.widen()
    const { _multiDrawStarts: starts, _multiDrawCounts: counts } = this
    const wide = this.geometry.index?.array.BYTES_PER_ELEMENT ?? 1
    const last = this._multiDrawCount - 1
    if (last >= 0) {
      const from = (starts[last] as number) / wide
      const gap = start - from - (counts[last] as number)
      if (gap >= 0 && gap <= bridge) {
        counts[last] = start + count - from
        return
      }
    }
    starts[last + 1] = start * wide
    counts[last + 1] = count
    this._multiDrawCount++
  }

  /** Makes room for twice as many stretches. */
  private widen(): void {
    const [starts, counts] = [this._multiDrawStarts, this._multiDrawCounts]
    this._multiDrawStarts = new Int32Array(starts.length * 2)
    this._multiDrawStarts.set(starts)
    this._multiDrawCounts = new Int32Array(counts.length * 2)
    this._multiDrawCounts.set(counts)
  }
}
