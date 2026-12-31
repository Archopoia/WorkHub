import type { Text } from '@/i18n/text'
import skills from '@/data/skills.json'

/** The eight directions of the compass, clockwise from north. The order is a map convention, not a theory: never tell anybody that neighbours are related. */
export const DOMAIN_IDS = ['reasoning', 'planning', 'rigour', 'tenacity', 'cooperation', 'influence', 'adaptability', 'creativity'] as const
export type DomainId = (typeof DOMAIN_IDS)[number]

export const FACET_IDS = [
  'cause', 'systems', 'judgement',
  'sequencing', 'prioritising', 'resources',
  'precision', 'vigilance', 'reliability',
  'persistence', 'challenge', 'initiative',
  'fairness', 'support', 'empathy', 'sharing',
  'briefing', 'negotiation', 'leading',
  'pressure', 'flexibility', 'learning',
  'improvising', 'ideas', 'curiosity',
] as const
export type FacetId = (typeof FACET_IDS)[number]

/**
 * Whether a recruiter may ask for a skill: suggested freely, only when the brief clearly calls for it,
 * only after confirming that the job really consists of it, or never.
 */
export type Offer = 'default' | 'onRequest' | 'conditional' | 'no'

/**
 * How a skill is told. 'value': counted facts for everybody, and an estimate with its range on the
 * player's own sheet once the evidence allows it. 'facts': counted facts only. 'player': the player alone.
 */
export type Report = 'value' | 'facts' | 'player'

export interface Domain {
  id: DomainId
  index: number
  /** Degrees clockwise from north. */
  angle: number
  color: string
  name: Text
  subtitle: Text
  definition: Text
  facets: FacetId[]
}

export interface Facet {
  id: FacetId
  index: number
  domain: DomainId
  angle: number
  offer: Offer
  report: Report
  /** Tells the same story as another facet until a pilot separates them. */
  mergedWith: FacetId | null
  name: Text
  definition: Text
  /** Expected share of the facet that belongs to its domain, before any data. */
  loading: number
  /** Words recruiters use for it. */
  searchTerms: { en: string[]; fr: string[] }
}

export const DOMAINS: readonly Domain[] = DOMAIN_IDS.map((id, index) => {
  const d = skills.domains.find((x) => x.id === id)
  if (!d) throw new Error(`skills.json lacks the domain ${id}`)
  return { id, index, angle: d.angle, color: d.color, name: d.name, subtitle: d.subtitle, definition: d.definition, facets: d.facets as FacetId[] }
})

export const FACETS: readonly Facet[] = FACET_IDS.map((id, index) => {
  const f = skills.facets.find((x) => x.id === id)
  if (!f) throw new Error(`skills.json lacks the facet ${id}`)
  return {
    id, index, domain: f.domain as DomainId, angle: f.angle, offer: f.offer as Offer, report: f.report as Report,
    mergedWith: ('mergedWith' in f ? f.mergedWith : null) as FacetId | null,
    name: f.name, definition: f.definition, loading: f.loading, searchTerms: f.searchTerms,
  }
})

const DOMAIN_BY_ID = new Map(DOMAINS.map((d) => [d.id, d]))
const FACET_BY_ID = new Map(FACETS.map((f) => [f.id, f]))

export function domain(id: DomainId): Domain {
  return DOMAIN_BY_ID.get(id) as Domain
}

export function facet(id: FacetId): Facet {
  return FACET_BY_ID.get(id) as Facet
}

export function isFacetId(value: string): value is FacetId {
  return FACET_BY_ID.has(value as FacetId)
}

/** Unit vector of a compass angle in degrees: north is -z, east is +x. */
export function heading(degrees: number): [x: number, z: number] {
  const a = (degrees * Math.PI) / 180
  return [Math.sin(a), -Math.cos(a)]
}

/** Weights of facets asked for; absent means not asked. A main skill counts 2: it moves a place on the map and changes no result. */
export type Needs = Partial<Record<FacetId, number>>

/**
 * Where a set of needs points on the compass. `pull` is 0 for a perfectly balanced profile
 * and 1 when everything lies in one direction; it decides how far from the centre a place lies.
 * Skills of the best represented domain count more.
 */
export function direction(needs: Needs): { angle: number; pull: number } {
  const perDomain = new Map<DomainId, number>()
  for (const f of FACETS) perDomain.set(f.domain, (perDomain.get(f.domain) ?? 0) + (needs[f.id] ?? 0))
  let e = 0
  let n = 0
  let sum = 0
  for (const f of FACETS) {
    const v = (needs[f.id] ?? 0) * (perDomain.get(f.domain) as number)
    const a = (f.angle * Math.PI) / 180
    e += v * Math.sin(a)
    n += v * Math.cos(a)
    sum += v
  }
  if (sum === 0) return { angle: 0, pull: 0 }
  const angle = ((Math.atan2(e, n) * 180) / Math.PI + 360) % 360
  return { angle, pull: Math.hypot(e, n) / sum }
}

/** Correlation expected between two facets before any human data, from the literature strand. */
export function priorCorrelation(a: FacetId, b: FacetId): number {
  if (a === b) return 1
  for (const o of skills.prior.overrides) if ((o.a === a && o.b === b) || (o.a === b && o.b === a)) return o.r
  const fa = facet(a)
  const fb = facet(b)
  const row = skills.prior.domains.indexOf(fa.domain)
  const column = skills.prior.domains.indexOf(fb.domain)
  const between = row === column ? 1 : (skills.prior.matrix[row]?.[column] ?? 0)
  return fa.loading * fb.loading * between
}
