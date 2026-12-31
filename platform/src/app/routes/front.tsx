import type { Text } from '@/i18n/text'
import { href, type Way } from '@/ui/kit/address'
import { Drawing } from '@/ui/kit/landscape/Drawing'
import { Link } from '@/ui/kit/Link'
import { useArrival, useTitle } from '@/ui/kit/Page'
import { useWords } from '@/ui/kit/words'
import { LanguageSwitch } from '@/ui/shell/Header'
import { DESERT, drawDesert } from './desert'
import './front.css'

/** Who comes here is looking for work, or hiring, or curious. The first door is the main one. */
const DOORS: ReadonlyArray<{ to: Way; name: Text }> = [
  { to: href('/play'), name: { en: 'I am looking for work', fr: 'Je cherche un emploi' } },
  { to: href('/house'), name: { en: 'I am hiring', fr: 'Je recrute' } },
  { to: href('/observatory'), name: { en: 'I am curious', fr: 'Je viens par curiosité' } },
]

const DRAWN = drawDesert()

/**
 * The front door: a dark wall with three openings, and behind all three the same desert. One picture,
 * one sentence, three doors and the language.
 */
export default function Front(): React.ReactElement {
  const words = useWords()
  const title = useArrival<HTMLHeadingElement>()
  useTitle({ en: 'Apply by playing', fr: 'Postuler en jouant' })
  return (
    <div className="f-wall">
      <header>
        <p>WorkHub</p>
        <LanguageSwitch />
      </header>
      <main>
        <h1 ref={title} tabIndex={-1}>
          {words({ en: 'Here you apply for a job by playing.', fr: 'Ici, on postule en jouant.' })}
        </h1>
        <nav className="f-doors" aria-label={words({ en: 'Doors', fr: 'Portes' })}>
          <div className="f-desert">
            <Drawing shapes={DRAWN} {...DESERT} />
          </div>
          {DOORS.map((door) => (
            <Link key={door.to} to={door.to}>
              <span>{words(door.name)}</span>
            </Link>
          ))}
        </nav>
      </main>
      <footer>
        <a href="../">{words({ en: 'About WorkHub', fr: 'À propos de WorkHub' })}</a>
        <a href="./licences.txt">{words({ en: 'Licences', fr: 'Licences' })}</a>
      </footer>
    </div>
  )
}
