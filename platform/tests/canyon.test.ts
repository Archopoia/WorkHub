import { describe, expect, it } from 'vitest'
import { rules } from '@/stations/canyon/rules'
import type { Band } from '@/stations/contract'

describe('canyon rocks', () => {
  for (const family of [0, 1]) for (const band of [1, 2, 3] as Band[]) {
    it(`deals 500 ${family} ${band}`, () => {
      const from = process.cpuUsage().user
      for (let seed = 0; seed < 500; seed++) expect(rules.deal({ seed, band, family, free: true }).legs.length).toBeGreaterThan(4)
      console.log(family, band, ((process.cpuUsage().user - from) / 500000).toFixed(1))
    })
  }
})
