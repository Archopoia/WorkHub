import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAINT } from '@/engine/kit/paint'

describe('the paint box', () => {
  it('has the same colours on the pages as in the world', () => {
    const css = readFileSync(new URL('../src/ui/base.css', import.meta.url), 'utf8')
    const onPages = Object.fromEntries([...css.matchAll(/--paint-(\w+): (#[0-9a-f]{6});/g)].map(([, name, color]) => [name, color]))
    expect(onPages).toEqual({ ...PAINT })
  })
})
