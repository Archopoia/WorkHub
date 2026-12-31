import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MOVEMENT } from '@/engine/player/Mover'

const SRC = resolve(__dirname, '../src')

function importsOf(file: string): string[] {
  const code = readFileSync(file, 'utf8')
  const found: string[] = []
  for (const m of code.matchAll(/(?:import|export)\s+(type\s+)?[^'"]*?from\s+['"]([^'"]+)['"]/g)) if (!m[1]) found.push(m[2] as string)
  for (const m of code.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) found.push(m[1] as string)
  const files: string[] = []
  for (const spec of found) {
    const base = spec.startsWith('@/') ? join(SRC, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(file), spec) : null
    if (!base) continue
    for (const candidate of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
      try {
        if (statSync(candidate).isFile()) files.push(candidate)
      } catch {
        // Not this one.
      }
    }
  }
  return files
}

/** Everything a module can reach through value imports. */
function reach(entry: string): Set<string> {
  const seen = new Set<string>()
  const todo = [entry]
  while (todo.length > 0) {
    const file = todo.pop() as string
    if (seen.has(file)) continue
    seen.add(file)
    todo.push(...importsOf(file))
  }
  return seen
}

function modulesUnder(dir: string): string[] {
  const found: string[] = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) found.push(...modulesUnder(path))
    else if (/\.tsx?$/.test(name)) found.push(path)
  }
  return found
}

const COSMETIC = /\/(engine\/figure|engine\/player\/Mount|player\/wardrobe|data\/cosmetics)/

/**
 * The promise the whole platform rests on: what a character wears, rides or owns can never
 * reach the code that moves the body, deals the challenges or scores the person.
 */
describe('the character never helps the player', () => {
  it('keeps movement constants frozen and equal for everybody', () => {
    expect(Object.isFrozen(MOVEMENT)).toBe(true)
  })

  it('keeps the movement code unaware of looks', () => {
    const seen = [...reach(join(SRC, 'engine/player/Mover.ts'))].map((f) => relative(SRC, f))
    expect(seen.filter((f) => COSMETIC.test(`/${f}`))).toEqual([])
  })

  it('keeps challenge logic and scoring unaware of looks', () => {
    const pure: string[] = []
    for (const dir of ['science', 'stations']) {
      for (const file of modulesUnder(join(SRC, dir))) if (dir === 'science' || /\/(rules|policy|observables)\.ts$/.test(file)) pure.push(file)
    }
    for (const file of pure) {
      // The worker of the laboratory opens every place to let invented people play it, and hands over nothing but their records.
      if (relative(SRC, file) === 'science/lab/worker.ts') continue
      const seen = [...reach(file)].map((f) => relative(SRC, f))
      expect(seen.filter((f) => COSMETIC.test(`/${f}`) || f.startsWith('engine/')), relative(SRC, file)).toEqual([])
    }
  })
})
