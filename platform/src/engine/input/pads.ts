/** What is down and how far the sticks are pushed, on all gamepads together. */
export interface Pads {
  down: Set<number>
  /** Left stick to the right and down, right stick to the right and down; -1 to 1. */
  axes: [number, number, number, number]
}

/**
 * Reads the gamepads; null when there is none. Only those count whose buttons are known to be where
 * we think they are. Several act as one: two hands may share two of them, and some machines name
 * one first that nobody holds.
 */
export function readPads(): Pads | null {
  const all = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []
  const known = Array.from(all).filter((p): p is Gamepad => p !== null && p.connected && p.mapping === 'standard')
  if (known.length === 0) return null
  const farthest = (axis: number): number => known.reduce((far, p) => (Math.abs(p.axes[axis] ?? 0) > Math.abs(far) ? (p.axes[axis] ?? 0) : far), 0)
  return { down: new Set(known.flatMap((p) => p.buttons.flatMap((b, i) => (b.pressed ? [i] : [])))), axes: [farthest(0), farthest(1), farthest(2), farthest(3)] }
}
