import { describe, expect, it } from 'vitest'
import { day, duration, money, number, percent } from '@/i18n/format'
import { plural, spaced, trIn } from '@/i18n/text'
import { wilson } from '@/science/interval'

const N = '\u202f'

describe('words and numbers', () => {
  it('puts French spaces where a line can never break', () => {
    expect(spaced('fr', 'Prêt ? Oui : « bien » !')).toBe(`Prêt${N}? Oui\u00a0: «${N}bien${N}»${N}!`)
    expect(spaced('en', 'Ready? Yes: fine.')).toBe('Ready? Yes: fine.')
    expect(trIn('fr', { en: '{n} left?', fr: 'Encore {n} ?' }, { n: 3 })).toBe(`Encore 3${N}?`)
  })

  it('counts nothing as one in French and as many in English', () => {
    expect(plural(0, 'place', 'places')).toBe('places')
    expect(plural(0, 'lieu', 'lieux', 'fr')).toBe('lieu')
    expect(plural(2, 'lieu', 'lieux', 'fr')).toBe('lieux')
  })

  it('writes money, days and lengths the way people do', () => {
    expect(money({ from: 6200, to: 7100, currency: 'CHF', per: 'month' }, 'en')).toBe('CHF\u00a06,200 to 7,100 a month')
    expect(money({ from: 24.5, to: 24.5, currency: 'EUR', per: 'hour' }, 'fr')).toMatch(/^24[.,]50\u00a0EUR l’heure$/)
    expect(day('2027-03-02', { year: 2027 }, 'en')).toBe('2 March')
    expect(day('2027-03-02', { weekday: true }, 'fr')).toBe('mardi 2 mars 2027')
    expect(duration(32, 'en')).toBe('about 32\u00a0minutes')
    expect(duration(70, 'fr')).toBe('environ 1\u00a0h\u00a010')
    expect(percent(0.62, 'en')).toBe('62%')
    expect(number(0.5, 1, 'en')).toBe('0.5')
  })

  it('gives the textbook interval for a share', () => {
    // Wilson 1927; checked by hand for 7 of 10.
    const { low, high } = wilson(7, 10)
    expect(low).toBeCloseTo(0.3968, 3)
    expect(high).toBeCloseTo(0.8922, 3)
    expect(wilson(0, 5).low).toBe(0)
    expect(wilson(5, 5).high).toBe(1)
    expect(wilson(0, 0)).toEqual({ low: 0, high: 1 })
  })
})
