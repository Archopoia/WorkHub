import type { Lang } from '@/i18n/text'
import { setLang } from '@/i18n/text'
import { useLang } from '@/ui/hooks'
import { href, useHere } from '@/ui/kit/address'
import { Link } from '@/ui/kit/Link'
import { ROOM_IDS, ROOMS, roomOf } from '@/ui/kit/rooms'
import { useWords } from '@/ui/kit/words'
import './header.css'

const LANGUAGES: ReadonlyArray<{ lang: Lang; name: string }> = [
  { lang: 'en', name: 'English' },
  { lang: 'fr', name: 'Français' },
]

/** Changes the language of everything. The one that is not on is a button, written in its own language. */
export function LanguageSwitch(): React.ReactElement {
  const now = useLang()
  return (
    <div className="s-languages">
      {LANGUAGES.map(({ lang, name }) => (
        <button key={lang} type="button" lang={lang} aria-pressed={lang === now} aria-label={name} onClick={() => setLang(lang)}>
          {lang === 'en' ? 'EN' : 'FR'}
        </button>
      ))}
    </div>
  )
}

/** WorkHub's name, three doors and the language. Nothing else ever goes in here. */
export function Header(): React.ReactElement {
  const words = useWords()
  const { address } = useHere()
  const room = roomOf(address)
  return (
    <header className="s-header">
      <Link to={href('/')} className="s-name">
        WorkHub
      </Link>
      <nav aria-label={words({ en: 'Doors', fr: 'Portes' })}>
        {ROOM_IDS.map((id) => (
          <a key={id} href={ROOMS[id].door} data-here={id === room} aria-current={id === room ? 'true' : undefined}>
            {words(ROOMS[id].name)}
          </a>
        ))}
      </nav>
      <LanguageSwitch />
    </header>
  )
}
