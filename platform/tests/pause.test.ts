import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { InputDevice } from '@/engine/input/Input'
import { hud, resetHud, setHud } from '@/game/hud'
import { change, settings } from '@/game/settings'
import { langStore, setLang, spaced, type Lang } from '@/i18n/text'
import { station } from '@/stations'
import type { Station } from '@/stations/contract'
import { Beginning, BEGINNING } from '@/ui/play/Beginning'
import { DOES, HandsTable, HOW } from '@/ui/play/HandsTable'
import { Lost, LOST, WAYS_ON } from '@/ui/play/Lost'
import { PAUSE, PausePage, whatStays, type PausePageProps } from '@/ui/play/Pause'
import { ADJUST, LIKES, SettingsCards } from '@/ui/play/SettingsCards'
import { Waiting, WAITING } from '@/ui/play/Waiting'
import { faults, textsIn } from './fixtures/wording'

const nothing = (): void => {}
const cistern = station('cistern') as Station
const count = (page: string, piece: string): number => page.split(piece).length - 1
/** The words of a page as they are read, without its markup. */
const read = (page: string): string =>
  page
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
const paused = (props: Partial<PausePageProps> = {}): string =>
  renderToStaticMarkup(createElement(PausePage, { station: cistern, family: 0, counted: false, onResume: nothing, onPlain: nothing, onLeave: nothing, ...props }))
const table = (device: InputDevice): string => renderToStaticMarkup(createElement(HandsTable, { device }))
/** True if a text stands on the page in the way it is shown there. */
const says = (page: string, text: { en: string; fr: string }, lang: Lang = 'en'): boolean => read(page).includes(spaced(lang, text[lang]).replace(/\s+/g, ' '))

// Without a browser a page shows the state in which a store began; here it shows the present one.
hud.getInitialState = hud.getState
settings.getInitialState = settings.getState
langStore.getInitialState = langStore.getState

const asWas = settings.getState()

beforeEach(() => {
  setLang('en')
  resetHud()
  change(asWas)
})
afterEach(() => {
  setLang('en')
  change(asWas)
})

describe('the words of the pages around the world', () => {
  it('are typed and chosen as promised, in English and in French', () => {
    const all = textsIn({ PAUSE, DOES, HOW, LIKES, ADJUST, BEGINNING, WAITING, LOST, WAYS_ON })
    expect(all.length).toBeGreaterThan(90)
    expect(all.flatMap(({ at, text }) => faults(text).map((fault) => `${at}: ${fault}`))).toEqual([])
  })
})

describe('the pause page', () => {
  it('is a dialog that is named by its title, and ends with the main button', () => {
    const page = paused()
    const name = /aria-labelledby="([^"]+)"/.exec(page)?.[1]
    expect(page.startsWith('<dialog')).toBe(true)
    expect(page).toContain(`<h1 id="${name}" tabindex="-1">Paused</h1>`)
    expect(count(page, 'k-main')).toBe(1)
    expect([...page.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].at(-1)?.[1]).toBe('Go on')
  })

  it('says whether what is done right now is noted, and what is noted here', () => {
    const [noted, free] = [paused({ counted: true }), paused()]
    expect([says(noted, PAUSE.writing), says(noted, PAUSE.resting)]).toEqual([true, false])
    expect([says(free, PAUSE.writing), says(free, PAUSE.resting)]).toEqual([false, true])
    for (const page of [noted, free]) expect(says(page, cistern.notice)).toBe(true)
  })

  it('has the task of the set of rules that was dealt, behind one press', () => {
    for (const [family, rule] of cistern.rule.entries()) {
      const page = paused({ family })
      expect(page).toMatch(/<details[^>]*><summary>Read the task in writing<\/summary>/)
      expect(page).not.toMatch(/<details[^>]*open/)
      expect(says(page, rule)).toBe(true)
    }
  })

  it('promises nothing about a place where there is none', () => {
    const page = paused({ station: null, onPlain: null })
    expect(says(page, PAUSE.open)).toBe(true)
    expect(says(page, PAUSE.writing) || says(page, PAUSE.resting) || says(page, PAUSE.task) || says(page, PAUSE.plainTitle)).toBe(false)
  })

  it('offers the page without a world only where there is one', () => {
    expect(says(paused(), PAUSE.toPlain)).toBe(true)
    expect(says(paused({ onPlain: null }), PAUSE.toPlain)).toBe(false)
  })

  it('repeats what was said in the order in which it was said, the newest at once and the rest behind a press', () => {
    expect(says(paused(), PAUSE.silent)).toBe(true)
    const said = ['one', 'two', 'three', 'four', 'five', 'six'].map((n) => ({ speaker: { en: 'Ada', fr: 'Ada' }, text: { en: `line ${n}`, fr: `ligne ${n}` } }))
    setHud({ said: said.slice(0, 3) })
    expect(says(paused(), PAUSE.earlier)).toBe(false)
    setHud({ said })
    const page = paused()
    expect(says(page, PAUSE.silent)).toBe(false)
    expect([...page.matchAll(/line (\w+)/g)].map((m) => m[1])).toEqual(['one', 'two', 'three', 'four', 'five', 'six'])
    const folded = /<details[^>]*><summary>What was said before that<\/summary>(.*?)<\/details>/.exec(page)?.[1] ?? ''
    expect([...folded.matchAll(/line (\w+)/g)].map((m) => m[1])).toEqual(['one', 'two'])
  })

  it('says in one sentence what stays and what does not', () => {
    const three = [whatStays(true, true), whatStays(true, false), whatStays(false, false)]
    expect(new Set(three.map((t) => t.en)).size).toBe(3)
    for (const { en, fr } of three) {
      expect(en.match(/\./g)).toHaveLength(1)
      expect(fr.match(/\./g)).toHaveLength(1)
    }
    expect(whatStays(false, true)).toBe(whatStays(false, false))
  })

  it('reads the same in French, with signs that never stand alone on a line', () => {
    setLang('fr')
    const page = paused({ counted: true })
    expect(says(page, PAUSE.writing, 'fr')).toBe(true)
    expect(page).toContain('Plume\u00a0:')
    expect(read(page)).not.toMatch(/Go on|Paused|What is noted/)
  })
})

describe('how the hands work', () => {
  const deeds = Object.keys(DOES).length

  it('lists every deed for the device in use, and only for that one', () => {
    const [keys, touch, pad] = [table('keyboard'), table('touch'), table('gamepad')]
    expect([keys, touch, pad].map((page) => count(page, 'scope="row"'))).toEqual([deeds, deeds, deeds])
    expect([keys, touch, pad].map((page) => count(page, 'scope="col"'))).toEqual([3, 2, 2])
    expect([keys, touch, pad].map((page) => page.includes('<kbd'))).toEqual([true, false, false])
  })

  it('says for every deed how it is done, in words as well as in a drawing', () => {
    for (const device of ['keyboard', 'touch', 'gamepad'] as const)
      for (const row of table(device).split('<tr>').slice(2)) {
        const ways = row.split('<td>').slice(1)
        for (const way of ways) expect(read(way).trim(), `${device}: ${read(row)}`).not.toBe('')
      }
  })

  it('changes its words with one press instead of holding', () => {
    for (const device of ['keyboard', 'touch', 'gamepad'] as const) {
      const hold = device === 'touch' ? HOW.holdThumb : HOW.hold
      change({ latch: false })
      expect([says(table(device), hold), says(table(device), HOW.latch)]).toEqual([true, false])
      change({ latch: true })
      expect([says(table(device), hold), says(table(device), HOW.latch)]).toEqual([false, true])
    }
  })
})

describe('the settings', () => {
  const cards = (device: InputDevice): string => renderToStaticMarkup(createElement(SettingsCards, { device }))

  it('show what is set, and offer round buttons where there are none', () => {
    change({ words: true, latch: false, keys: true, buttons: false, invertY: false, calm: false })
    expect(count(cards('keyboard'), 'type="checkbox"')).toBe(LIKES.length)
    expect(count(cards('keyboard'), 'checked=""')).toBe(2)
    expect(count(cards('touch'), 'type="checkbox"')).toBe(LIKES.length - 1)
  })

  it('has a name and a value in words on every slider, and says which language is in use', () => {
    const page = cards('keyboard')
    for (const [, id] of page.matchAll(/<input id="([^"]+)" type="range"/g)) expect(page).toContain(`<label for="${id}">`)
    expect(count(page, 'aria-valuetext=')).toBe(3)
    expect(page).toMatch(/lang="en"[^>]*aria-pressed="true"[^>]*>English/)
    expect(page).toMatch(/lang="fr"[^>]*aria-pressed="false"[^>]*>Français/)
  })
})

describe('before and instead of the world', () => {
  it('asks one question with two answers', () => {
    const page = renderToStaticMarkup(createElement(Beginning, { onReady: nothing, onPlain: null }))
    expect(count(page, '<h1')).toBe(1)
    expect(count(page, '<button')).toBe(2)
    expect(count(page, '<img')).toBe(2)
    expect(renderToStaticMarkup(createElement(Beginning, { onReady: nothing, onPlain: nothing }))).toContain(BEGINNING.toPlain.en)
  })

  it('shows how far the drawing has come, and never more than all of it', () => {
    const at = (progress: number): string => renderToStaticMarkup(createElement(Waiting, { progress }))
    expect(at(0.42)).toContain('role="progressbar"')
    expect([-1, 0, 0.42, 1, 7].map((p) => /aria-valuenow="(\d+)"/.exec(at(p))?.[1])).toEqual(['0', '0', '42', '100', '100'])
  })

  it('puts first what helps more: another try, or the pages without a world where nothing can be drawn', () => {
    const main = (loss: 'gone' | 'none', onPlain: (() => void) | null): string | undefined => /k-main"[^>]*>([^<]+)</.exec(renderToStaticMarkup(createElement(Lost, { loss, onRetry: nothing, onPlain })))?.[1]
    expect([main('gone', nothing), main('none', nothing), main('none', null)]).toEqual([WAYS_ON.again.en, WAYS_ON.toPlain.en, WAYS_ON.again.en])
  })
})
