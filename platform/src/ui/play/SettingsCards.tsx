import { useId } from 'react'
import type { InputDevice } from '@/engine/input/Input'
import { change, isCalm, type Settings } from '@/game/settings'
import { setLang, type Lang, type Text } from '@/i18n/text'
import { useLang } from '../hooks'
import { TickCards } from '../kit/TickCards'
import { useWords } from '../kit/words'
import { useSettings } from './hooks'

/** What can be switched on and off. */
type Like = Extract<keyof Settings, 'words' | 'latch' | 'calm' | 'keys' | 'buttons' | 'invertY'>

export const LIKES: ReadonlyArray<{ value: Like; name: Text; says: Text }> = [
  { value: 'words', name: { en: 'Words for what people say', fr: 'Des mots pour ce que disent les gens' }, says: { en: 'What somebody says with hands and voice stands beside them in writing.', fr: 'Ce que quelqu’un dit avec les mains et la voix s’écrit à côté de lui.' } },
  { value: 'latch', name: { en: 'One press instead of holding', fr: 'Un appui au lieu de maintenir' }, says: { en: 'Hands close with one press and open with the next. Running, gliding and the spyglass go on without holding as well.', fr: 'Les mains se ferment au premier appui et s’ouvrent au suivant. Courir, planer et la longue-vue tiennent aussi sans maintenir.' } },
  { value: 'calm', name: { en: 'A steadier camera', fr: 'Une caméra plus stable' }, says: { en: 'The picture hardly ever moves by itself.', fr: 'L’image ne bouge presque jamais d’elle-même.' } },
  { value: 'keys', name: { en: 'The key beside things', fr: 'La touche à côté des choses' }, says: { en: 'Beside whatever is in reach stands its key and what it does.', fr: 'À côté de ce qui est à portée s’affichent sa touche et ce qu’elle fait.' } },
  { value: 'buttons', name: { en: 'Round buttons on the picture', fr: 'Des boutons ronds sur l’image' }, says: { en: 'For playing with nothing but a mouse, a pen or a pointer. The mouse stays free, and a click on the ground walks there.', fr: 'Pour jouer seulement avec une souris, un stylet ou un pointeur. La souris reste libre, et un clic sur le sol y conduit.' } },
  { value: 'invertY', name: { en: 'Up and down exchanged', fr: 'Haut et bas inversés' }, says: { en: 'To look up, you pull down.', fr: 'Pour regarder vers le haut, vous tirez vers le bas.' } },
]

export const ADJUST = {
  legend: { en: 'How you like to play', fr: 'Votre façon de jouer' },
  help: { en: 'Nothing here changes what a place asks of you, and no House is told.', fr: 'Rien ici ne change ce qu’un lieu vous demande, et aucune Maison n’en sait rien.' },
  sensitivity: { en: 'Speed of the view', fr: 'Vitesse de la vue' },
  volume: { en: 'Sound', fr: 'Son' },
  music: { en: 'Music', fr: 'Musique' },
  language: { en: 'Language', fr: 'Langue' },
  percent: { en: '{n}%', fr: '{n} %' },
} satisfies Record<string, Text>

/** Everything somebody can set for themselves. A change holds at once and is kept on the device. */
export function SettingsCards({ device }: { device: InputDevice }): React.ReactElement {
  const now = useSettings()
  const on = (like: Like): boolean => (like === 'calm' ? isCalm() : now[like])
  const cards = LIKES.filter((like) => device !== 'touch' || like.value !== 'buttons')
  return (
    <section className="adjust">
      <TickCards
        legend={ADJUST.legend}
        help={ADJUST.help}
        cards={cards}
        value={cards.map((like) => like.value).filter(on)}
        onChange={(liked) => change(Object.fromEntries(cards.filter(({ value }) => liked.includes(value) !== on(value)).map(({ value }) => [value, liked.includes(value)])))}
      />
      <div className="adjust-row">
        <Slider name={ADJUST.sensitivity} value={now.sensitivity} from={0.3} to={3} onChange={(sensitivity) => change({ sensitivity })} />
        <Slider name={ADJUST.volume} value={now.volume} from={0} to={1} onChange={(volume) => change({ volume })} />
        <Slider name={ADJUST.music} value={now.music} from={0} to={1} onChange={(music) => change({ music })} />
        <Languages />
      </div>
    </section>
  )
}

function Slider({ name, value, from, to, onChange }: { name: Text; value: number; from: number; to: number; onChange: (value: number) => void }): React.ReactElement {
  const words = useWords()
  const id = useId()
  const lang = useLang()
  const says = ADJUST.percent[lang].replace('{n}', String(Math.round(value * 100)))
  return (
    <div className="slider">
      <label htmlFor={id}>{words(name)}</label>
      {/* The slider tells its value itself; said here as well, every step would be heard twice. */}
      <span aria-hidden="true">{words(says)}</span>
      <input id={id} type="range" min={from} max={to} step={0.1} value={value} aria-valuetext={words(says)} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

const TONGUES: ReadonlyArray<{ lang: Lang; name: string }> = [
  { lang: 'en', name: 'English' },
  { lang: 'fr', name: 'Français' },
]

function Languages(): React.ReactElement {
  const words = useWords()
  const id = useId()
  const now = useLang()
  return (
    <div className="tongues" role="group" aria-labelledby={id}>
      <span id={id}>{words(ADJUST.language)}</span>
      {TONGUES.map(({ lang, name }) => (
        <button key={lang} type="button" lang={lang} className="k-button" aria-pressed={lang === now} onClick={() => setLang(lang)}>
          {name}
        </button>
      ))}
    </div>
  )
}
