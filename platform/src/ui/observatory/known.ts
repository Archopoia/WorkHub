import hypotheses from '@/data/hypotheses.json'
import recovered from '@/data/recovered.json'
import { number } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { isFacetId, type FacetId } from '@/science/taxonomy'

/** The steps from an idea to something that may be relied on, lowest first. */
export const STEPS: ReadonlyArray<{ id: string; name: Text; may: Text; confirm: readonly Text[] }> = hypotheses.rungs

export interface Asked {
  id: string
  rung: string
  asks: Text
  how: Text
  expect: Text
  refuted: Text
  takes: number
  of: string
  on: string
  seal: string
}
export const QUESTIONS: readonly Asked[] = hypotheses.questions

/** How closely what a place shows of a skill follows the skill that was put into invented people. */
export interface Recovered {
  skill: FacetId
  people: number
  verdict: string
  follows: number | null
}
export function recoveredAt(station: StationId, edition: number): Recovered[] {
  return recovered.flatMap(({ skill, ...r }) => (r.station === station && r.edition === edition && isFacetId(skill) ? [{ skill, people: r.people, verdict: r.verdict, follows: r.follows }] : []))
}

export const two = (value: number): string => number(value, 2)
