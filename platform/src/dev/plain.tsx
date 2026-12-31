import { createRoot } from 'react-dom/client'
import { setLang } from '@/i18n/text'
import type { Band } from '@/stations/contract'
import { PlainVisit } from '@/ui/plain/PlainVisit'
import '@/ui/base.css'
import { placeById } from './place'

/**
 * A station without a world, for building and checking it.
 * plain.html?station=cistern&seed=4&band=2&family=0&lang=en (&known: somebody who has been here; &free)
 */
const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
setLang(q.get('lang') === 'fr' ? 'fr' : 'en')
const seed = num('seed', 4)
const place = await placeById(q.get('station') ?? 'cistern')
const api: { result: unknown } = { result: null }
declare global {
  interface Window {
    plain: typeof api
  }
}
window.plain = api
createRoot(document.getElementById('root') as HTMLElement).render(
  <PlainVisit
    station={place}
    deal={{ seed, band: num('band', 2) as Band, family: num('family', 0), free: q.has('free') }}
    tale={{ house: { en: 'House Aster', fr: 'la Maison Aster' }, role: { en: 'water engineer', fr: 'ingénierie de l’eau' }, act: 'middle', seed }}
    familiar={0}
    known={q.has('known')}
    counts={false}
    onDone={(record, reading) => {
      api.result = { record, reading }
      document.title = 'done'
    }}
  />,
)
const watch = setInterval(() => {
  if (!document.querySelector('[data-plain="open"]')) return
  clearInterval(watch)
  document.title = 'ready'
}, 50)
