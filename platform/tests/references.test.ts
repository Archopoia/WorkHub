import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import crosswalk from '@/data/crosswalk.json'
import { allObservables } from '@/science/calibration'
import '@/stations'
import references from '../docs/science/references.json'

const known = new Set(references.map((r) => r.id))
const STATUS = ['confirmed', 'corrected', 'record-only', 'not-checked']

describe('the research library', () => {
  it('holds each work once, with who wrote it, what it found and how far it was checked', () => {
    expect(known.size).toBe(references.length)
    for (const { id, authors, year, title, finding, status, seenVia } of references) {
      for (const words of [authors, title, finding, seenVia]) expect(words.trim(), id).not.toBe('')
      // A page without a date says so.
      if (year !== null) expect(year, id).toBeGreaterThan(1900)
      expect(STATUS, id).toContain(status)
    }
  })

  it('knows every work that a counted thing leans on, and a second reader has seen it', () => {
    const cited = allObservables().flatMap((o) => o.sources.map((source) => [o.id, source] as const))
    expect(cited.length).toBeGreaterThan(0)
    for (const [observable, source] of cited) {
      expect(known.has(source), `${observable} leans on ${source}`).toBe(true)
      expect(references.find((r) => r.id === source)?.status, `${observable} leans on ${source}`).not.toBe('not-checked')
    }
  })

  it('knows every work behind the list of skills', () => {
    const cited = JSON.stringify(crosswalk).match(/"refs":\[[^\]]*\]/g)?.flatMap((list) => list.match(/[a-z]+\d{4}[a-z0-9-]*/g) ?? []) ?? []
    expect(cited.length).toBeGreaterThan(30)
    expect(cited.filter((id) => !known.has(id))).toEqual([])
  })

  it('knows every work that the design of a place names', () => {
    for (const file of readdirSync('docs/places')) {
      const lines = readFileSync(`docs/places/${file}`, 'utf8').split('\n').filter((line) => line.includes('Sources'))
      const cited = lines.flatMap((line) => line.slice(line.indexOf('Sources')).match(/\b[a-z]+(?:19|20)\d{2}[a-z]*\b/g) ?? [])
      expect(cited.filter((id) => !known.has(id)), file).toEqual([])
    }
  })
})
