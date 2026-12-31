import type { Text } from '@/i18n/text'
import { useWords } from './words'
import './countedline.css'

/** A sentence with its count, as cards carry it. `low` and `high` are shares from `wilson(hits, of)`; `count` is null for a plain sentence. */
export interface Counted {
  text: Text
  count: { hits: number; of: number; low: number; high: number } | null
}

/** How far luck alone reaches, as counts: 14 of 18 with .55 to .91 gives 10 to 16. */
export function reachOf(count: NonNullable<Counted['count']>): { from: number; to: number } {
  return { from: Math.round(count.low * count.of), to: Math.round(count.high * count.of) }
}

/**
 * A counted sentence, a plain bar with one cell for each chance, and a line that shows how far luck
 * alone could have moved the count, said in words too. It never says whether a count is good.
 * Put one `LuckNote` under a group of them.
 */
export function CountedLine({ line }: { line: Counted }): React.ReactElement {
  const words = useWords()
  const { text, count } = line
  return (
    <div className="k-counted">
      <p>{words(text)}</p>
      {count && (
        <>
          <Bar {...count} />
          <p className="k-counted-luck">{words(luck(count))}</p>
        </>
      )}
    </div>
  )
}

function luck(count: NonNullable<Counted['count']>): Text {
  const { from, to } = reachOf(count)
  const of = Math.round(count.of)
  if (from === to) return { en: `With other luck that day it would still have been about ${from} of ${of}.`, fr: `Avec une autre chance ce jour-là, le compte serait resté près de ${from} sur ${of}.` }
  return { en: `With other luck that day it could have been anything from ${from} to ${to} of ${of}.`, fr: `Avec une autre chance ce jour-là, le compte aurait pu aller de ${from} à ${to} sur ${of}.` }
}

const WIDE = 360
const HIGH = 12

/* The sentence and the words below say everything the bar shows, so screen readers skip it. */
function Bar({ hits, of, low, high }: NonNullable<Counted['count']>): React.ReactElement {
  const cells = Number.isInteger(of) && of <= 30 ? of : 1
  const cell = WIDE / cells
  const gap = cells > 1 ? 2 : 0
  const full = (hits / of) * cells
  const from = Math.max(1, low * WIDE)
  const to = Math.min(WIDE - 1, high * WIDE)
  return (
    <svg className="k-counted-bar" viewBox={`0 0 ${WIDE} 30`} aria-hidden="true">
      {Array.from({ length: cells }, (_, i) => (
        <g key={i}>
          <rect x={i * cell + gap / 2 + 0.6} y={1} width={cell - gap - 1.2} height={HIGH} className="k-counted-cell" />
          {full > i && <rect x={i * cell + gap / 2 + 0.6} y={1} width={(cell - gap - 1.2) * Math.min(1, full - i)} height={HIGH} className="k-counted-hit" />}
        </g>
      ))}
      <path d={`M${from} 18V26M${from} 22H${to}M${to} 18V26`} className="k-counted-reach" />
    </svg>
  )
}

/** The one line that has to stand under every group of counts, because a range looks more certain than it is. */
export function LuckNote(): React.ReactElement {
  const words = useWords()
  return <p className="k-luck-note">{words({ en: 'Another place or another day can differ more than that. Ask about it when you meet.', fr: 'Un autre lieu ou un autre jour peut donner autre chose encore. Parlez-en quand vous vous verrez.' })}</p>
}
