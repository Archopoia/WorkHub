import { BLOOM, DAMP, GRASS, type LifeField } from '@/world/LifeField'
import { ARMS, armId, bed, ringOf, spot } from '@/world/land'
import type { Chart } from './chart'

/** Metres of green on each side of a stretch that open jobs have made damp, and how softly it ends. */
const YOUNG_BANK = 6
const YOUNG_FALL = 14

/**
 * What the land looks like before this visitor takes a step: damp, young green along every stretch
 * that leads to somebody who is looking for somebody, and full bloom round the places they have woken
 * themselves. The banks beside running water turn green with the water (see River).
 */
export function grow(life: LifeField, { young, places, camps }: Chart): void {
  for (const arm of ARMS) {
    const level = young.get(armId(arm)) ?? 0
    if (level > 0) life.bloomAlong(bed(arm), YOUNG_BANK, YOUNG_FALL, { [GRASS]: level, [DAMP]: level * 0.45, [BLOOM]: level * 0.5 })
  }
  for (const [id, roads] of camps) {
    const { x, z } = spot(id)
    life.bloomAt(x, z, 16, 24, { [GRASS]: 0.45 + 0.1 * Math.min(3, roads.length), [DAMP]: 0.3, [BLOOM]: 0.3 })
  }
  for (const { spot: id, awake } of places.values()) {
    if (!awake) continue
    const { x, z, room } = spot(id)
    life.bloomAt(x, z, ringOf(spot(id)), room * 0.6, { [GRASS]: 0.95, [DAMP]: 0.9, [BLOOM]: 0.75 })
  }
  life.settle()
}
