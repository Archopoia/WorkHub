/**
 * Where things stand, in metres on the ground of the hub: x east, z south, the middle of the star at (0, 0).
 * These few are needed to deal visits of equal length. The landscape adds the rest.
 */
export type Place = readonly [x: number, z: number]

/** Where Saucer holds out her arm, between the star and the fire. */
export const ARM: Place = [4.2, 10.9]

/** Where somebody with a jar over the eyes gets lost and stands still. All six can be seen from her arm. */
export const LOST: readonly Place[] = [[18.5, -7.7], [18.5, 7.7], [-8.6, 20.8], [-18.5, 7.7], [-18.5, -7.7], [0, -17]]

/** The way from each of them to her arm. */
export const WAY: readonly number[] = LOST.map(([x, z]) => Math.hypot(x - ARM[0], z - ARM[1]))
