import { useRef } from 'react'
import type { Text } from '@/i18n/text'
import { Actions, Button } from '../kit/Button'
import { Landscape } from '../kit/landscape/Landscape'
import { useWords } from '../kit/words'
import { useOpened } from './hooks'
import { usePadOnPage } from './padOnPage'
import './sheet.css'
import './lost.css'

/** 'gone': the machine took the picture away in the middle; 'none': it cannot draw the world at all. */
export type Loss = 'gone' | 'none'

export const LOST: Record<Loss, { title: Text; says: Text; tip: Text }> = {
  gone: {
    title: { en: 'The picture has gone', fr: 'L’image a disparu' },
    says: { en: 'This machine has stopped drawing. That happens when it has a lot to do at once, and it has nothing to do with you.', fr: 'Cet appareil a cessé de dessiner. Cela arrive quand il a beaucoup à faire en même temps, et vous n’y êtes pour rien.' },
    tip: { en: 'It often helps to close other windows first.', fr: 'Fermer d’abord d’autres fenêtres aide souvent.' },
  },
  none: {
    title: { en: 'This machine cannot draw the world', fr: 'Cet appareil ne peut pas dessiner le monde' },
    says: { en: 'The world needs graphics (WebGL 2) that this browser does not offer here.', fr: 'Le monde a besoin de graphismes (WebGL 2) que ce navigateur n’offre pas ici.' },
    tip: { en: 'Another browser, or another device, may be able to.', fr: 'Un autre navigateur ou un autre appareil le peut peut-être.' },
  },
}
export const WAYS_ON = {
  again: { en: 'Try again', fr: 'Réessayer' },
  plain: { en: 'Everything can be done on plain pages as well, with text, tables and buttons. It counts the same.', fr: 'Tout peut aussi se faire sur des pages simples, avec du texte, des tableaux et des boutons. Cela compte autant.' },
  toPlain: { en: 'Go on with the plain pages', fr: 'Continuer sur les pages simples' },
} satisfies Record<string, Text>

/** Shown instead of the world when there is nothing to draw it with: what happened, another try, and the way without it. */
export function Lost({ loss, onRetry, onPlain }: { loss: Loss; onRetry(): void; onPlain: (() => void) | null }): React.ReactElement {
  const words = useWords()
  const title = useOpened<HTMLHeadingElement>()
  const page = useRef<HTMLElement>(null)
  usePadOnPage(page)
  const { title: name, says, tip } = LOST[loss]
  // Where trying again will hardly help, the way without a world comes first.
  const without = loss === 'none' && onPlain !== null
  const again = <Button main={!without} label={WAYS_ON.again} onClick={onRetry} />
  const plain = onPlain && <Button main={without} label={WAYS_ON.toPlain} onClick={onPlain} />
  return (
    <main ref={page} className="sheet lost">
      <div className="lost-picture k-frame">
        <Landscape seed="lost" hour="night" lush={0} />
      </div>
      <h1 ref={title} tabIndex={-1}>
        {words(name)}
      </h1>
      <p className="lost-lead">{words(says)}</p>
      <p>{words(tip)}</p>
      {onPlain && <p>{words(WAYS_ON.plain)}</p>}
      <Actions main={without ? plain : again}>{without ? again : plain}</Actions>
    </main>
  )
}
