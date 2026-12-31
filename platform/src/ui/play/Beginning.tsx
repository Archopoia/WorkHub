import { useRef } from 'react'
import { change } from '@/game/settings'
import type { Text } from '@/i18n/text'
import { Button } from '../kit/Button'
import { useWords } from '../kit/words'
import { useOpened } from './hooks'
import { usePadOnPage } from './padOnPage'
import picture from './pointing.webp'
import './sheet.css'
import './beginning.css'

export const BEGINNING = {
  question: { en: 'How would you like people to talk to you?', fr: 'Comment voulez-vous que l’on vous parle ?' },
  gestures: { en: 'With hands and voice', fr: 'Avec les mains et la voix' },
  words: { en: 'With hands, voice and written words', fr: 'Avec les mains, la voix et des mots écrits' },
  who: { en: 'Odile', fr: 'Odile' },
  says: { en: 'The water is behind that gate.', fr: 'L’eau est derrière cette porte.' },
  later: { en: 'You can change this at any time on the pause page.', fr: 'Vous pourrez changer cela à tout moment sur la page de pause.' },
  plain: { en: 'Every place also exists as a plain page, with text, tables and buttons. It counts the same.', fr: 'Chaque lieu existe aussi en page simple, avec du texte, des tableaux et des boutons. Il compte autant.' },
  toPlain: { en: 'Take the plain pages', fr: 'Prendre les pages simples' },
} satisfies Record<string, Text>

/**
 * The only question before the first step: the same moment twice, once as it is and once with the
 * words written beside it. The pictures are the answers. Everything else is learned by doing.
 */
export function Beginning({ onReady, onPlain }: { /** The question is answered; the world may open. */ onReady(): void; /** Everything on pages without a world; null where that is no choice. */ onPlain: (() => void) | null }): React.ReactElement {
  const words = useWords()
  const title = useOpened<HTMLHeadingElement>()
  const page = useRef<HTMLElement>(null)
  usePadOnPage(page)
  const choose = (read: boolean): void => {
    change({ words: read })
    onReady()
  }
  return (
    <main ref={page} className="sheet beginning">
      <h1 ref={title} tabIndex={-1}>
        {words(BEGINNING.question)}
      </h1>
      <div className="beginning-answers">
        {[false, true].map((read) => (
          <button key={String(read)} type="button" className="k-frame" onClick={() => choose(read)}>
            <span className="beginning-picture" aria-hidden="true">
              <img src={picture} alt="" width={960} height={720} />
              {read && (
                <span className="words">
                  <strong>{words(BEGINNING.who)}</strong> {words(BEGINNING.says)}
                </span>
              )}
            </span>
            <span className="beginning-name">{words(read ? BEGINNING.words : BEGINNING.gestures)}</span>
          </button>
        ))}
      </div>
      <p>{words(BEGINNING.later)}</p>
      {onPlain && (
        <footer>
          <p>{words(BEGINNING.plain)}</p>
          <Button label={BEGINNING.toPlain} onClick={onPlain} />
        </footer>
      )}
    </main>
  )
}
