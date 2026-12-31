import { describe, expect, it } from 'vitest'
import roles from '@/data/roles.json'
import { direction, DOMAINS, FACETS, isFacetId, priorCorrelation, type FacetId } from '@/science/taxonomy'

describe('skills on the compass', () => {
  it('stand in eight directions, in order, with every facet inside its own domain', () => {
    expect(DOMAINS.map((d) => d.angle)).toEqual([0, 45, 90, 135, 180, 225, 270, 315])
    for (const f of FACETS) {
      const d = DOMAINS.find((x) => x.id === f.domain)
      expect(d?.facets).toContain(f.id)
      const off = Math.abs(((f.angle - (d?.angle ?? 0) + 540) % 360) - 180)
      expect(off, f.id).toBeLessThanOrEqual(22.5)
    }
    expect(new Set(DOMAINS.flatMap((d) => d.facets)).size).toBe(FACETS.length)
  })

  it('places a set of needs as the taxonomy report computed it', () => {
    const nurse = direction({ sharing: 1, support: 1, reliability: 1, judgement: 1 })
    expect(nurse.angle).toBeCloseTo(165.2, 1)
    expect(nurse.pull).toBeCloseTo(0.55, 2)
    const designer = direction({ ideas: 2, prioritising: 1, sharing: 1, improvising: 1 })
    expect(designer.angle).toBeCloseTo(310.6, 1)
    expect(designer.pull).toBeCloseTo(0.77, 2)
    expect(direction({ leading: 1 })).toEqual({ angle: expect.closeTo(240, 6) as number, pull: expect.closeTo(1, 6) as number })
    expect(direction({})).toEqual({ angle: 0, pull: 0 })
  })

  it('expects sensible, symmetric relations before any data', () => {
    for (const a of FACETS) for (const b of FACETS) expect(priorCorrelation(a.id, b.id)).toBe(priorCorrelation(b.id, a.id))
    expect(priorCorrelation('cause', 'systems')).toBe(0.75)
    expect(priorCorrelation('sequencing', 'prioritising')).toBeCloseTo(0.49, 6)
  })

  it('knows every skill a role speaks of', () => {
    expect(roles.length).toBeGreaterThanOrEqual(68)
    for (const r of roles) {
      for (const f of [...Object.keys(r.weights), ...r.suggested]) expect(isFacetId(f), `${r.id} ${f}`).toBe(true)
      for (const f of r.suggested) expect(['default', 'onRequest']).toContain(FACETS.find((x) => x.id === (f as FacetId))?.offer)
    }
  })
})
