import { describe, expect, it } from 'vitest'
import { STATION_IDS } from '@/science/evidence'
import { ARMS, course, SPOTS, spot, way } from '@/world/land'

describe('the map of the land', () => {
  it('has a spot for every station but the first steps, which are made at the hub', () => {
    for (const id of STATION_IDS) if (id !== 'baseline') expect(SPOTS.some((s) => s.station === id), id).toBe(true)
  })

  it('joins every spot to the hub', () => {
    for (const s of SPOTS) if (s.id !== 'hub') expect(way('hub', s.id).length).toBeGreaterThan(40)
  })

  it('keeps places apart, so that none can be seen working in another', () => {
    for (const a of SPOTS) for (const b of SPOTS) if (a.id < b.id && a.kind !== 'fork' && b.kind !== 'fork') expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} ${b.id}`).toBeGreaterThan(a.room + b.room)
  })

  it('walks a course through several places without a gap', () => {
    const c = course(['hub', 'cistern-a', 'treaty-a', 'spring-22'])
    expect(c.spots[0]).toBe('hub')
    expect(c.spots.at(-1)).toBe('spring-22')
    for (let i = 1; i < c.points.length; i++) {
      const [ax, az] = c.points[i - 1] as readonly [number, number]
      const [bx, bz] = c.points[i] as readonly [number, number]
      expect(Math.hypot(bx - ax, bz - az)).toBeLessThan(60)
    }
    const end = c.points.at(-1) as readonly [number, number]
    expect(Math.hypot(end[0] - spot('spring-22').x, end[1] - spot('spring-22').z)).toBeLessThan(0.2)
  })

  it('goes the same way back', () => {
    expect(way('spring-5', 'hub').length).toBe(way('hub', 'spring-5').length)
    expect(ARMS.length).toBeGreaterThan(SPOTS.length)
  })
})
