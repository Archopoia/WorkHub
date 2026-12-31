/** The part of meshoptimizer that the engine uses. three.js hands it out, but does not say what is in it. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  type Flag = 'ErrorAbsolute' | 'Sparse' | 'Permissive'

  export const MeshoptSimplifier: {
    readonly ready: Promise<void>
    simplify(indices: Uint32Array, positions: Float32Array, positionStride: number, targetIndices: number, targetError: number, flags: readonly Flag[]): [Uint32Array, number]
    simplifyWithAttributes(
      indices: Uint32Array,
      positions: Float32Array,
      positionStride: number,
      attributes: Float32Array,
      attributeStride: number,
      weights: readonly number[],
      locks: Uint8Array | null,
      targetIndices: number,
      targetError: number,
      flags: readonly Flag[],
    ): [Uint32Array, number]
  }
}
