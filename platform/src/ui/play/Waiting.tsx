import { useMemo } from 'react'
import type { Text } from '@/i18n/text'
import { CUT, drawLand } from '../kit/landscape/draw'
import { Drawing } from '../kit/landscape/Drawing'
import { useWords } from '../kit/words'
import { useOpened } from './hooks'
import './sheet.css'
import './waiting.css'

export const WAITING = {
  says: { en: 'The desert is being drawn.', fr: 'Le désert se dessine.' },
} satisfies Record<string, Text>

/** Only its outlines, in one thin line. */
function pencilled(shapes: ReturnType<typeof drawLand>): ReturnType<typeof drawLand> {
  return shapes.map(({ d }) => ({ d, line: 'currentColor', width: 0.7 }))
}

/**
 * Seen while the world is made. A pencil drawing of a desert fills with ink and paint from left to
 * right, as far as the work has come (`progress` from 0 to 1). Nothing turns and nothing blinks.
 */
export function Waiting({ progress }: { progress: number }): React.ReactElement {
  const words = useWords()
  const says = useOpened<HTMLParagraphElement>()
  const land = useMemo(() => drawLand('waiting', 'dawn', 0.45, 'low'), [])
  const pencil = useMemo(() => pencilled(land), [land])
  const done = Math.min(1, Math.max(0, progress))
  const far: React.CSSProperties & { '--done': number } = { '--done': done }
  return (
    <main className="sheet waiting">
      <div className="waiting-picture k-frame" role="progressbar" aria-label={words(WAITING.says)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)} style={far}>
        <div className="waiting-pencil">
          <Drawing shapes={pencil} {...CUT.low} />
        </div>
        <div className="waiting-ink">
          <div>
            <Drawing shapes={land} {...CUT.low} />
          </div>
        </div>
      </div>
      <p ref={says} tabIndex={-1}>
        {words(WAITING.says)}
      </p>
    </main>
  )
}
