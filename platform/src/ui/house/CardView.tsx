import { useState } from 'react'
import { said } from '@/core/schema'
import type { Card } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { placeCard } from '@/quests/catalogue'
import { facet } from '@/science/taxonomy'
import { useLang } from '@/ui/hooks'
import { Button } from '@/ui/kit/Button'
import { CountedLine } from '@/ui/kit/CountedLine'
import { TextField } from '@/ui/kit/Field'
import { Panel } from '@/ui/kit/Panel'
import { useWords } from '@/ui/kit/words'

const T = {
  notMeasured: { en: 'Not measured', fr: 'Non mesuré' },
  aside: { en: 'Set aside', fr: 'Mise de côté' },
  theirs: { en: 'Their own word: {words}', fr: 'Son mot : {words}' },
  otherwise: { en: 'What else could explain it', fr: 'Ce qui pourrait aussi l’expliquer' },
  setAside: { en: 'Set this card aside', fr: 'Mettre cette carte de côté' },
  reason: { en: 'Your reason', fr: 'Votre raison' },
} satisfies Record<string, Text>

/** What was counted about one skill, place by place. With `aside` it can be put aside, with a reason. */
export function CardView({ card, aside }: { card: Card; aside?: { busy: boolean; put: (reason: string) => void } }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const [reason, setReason] = useState('')
  return (
    <Panel tone={card.status === 'measured' ? 'paper' : 'bone'}>
      <h3>{words(facet(card.facet).name)}</h3>
      <p>{said(card.task, lang)}</p>
      {card.status !== 'measured' && (
        <p>
          <strong>{words(card.status === 'set-aside' ? T.aside : T.notMeasured)}</strong> {card.because && said(card.because, lang)}
        </p>
      )}
      {card.seen.map((s) => (
        <div key={s.station}>
          <h4>{words(placeCard(s.station).name)}</h4>
          {s.lines.map((line, i) => (
            <CountedLine key={i} line={line} />
          ))}
        </div>
      ))}
      <p>{words(card.silent)}</p>
      {card.otherwise && (
        <p>
          <strong>{words(T.otherwise)}</strong> {words(card.otherwise)}
        </p>
      )}
      {card.remark && <p>{words(T.theirs).replace('{words}', card.remark)}</p>}
      {aside && card.status !== 'set-aside' && (
        <details className="j-more">
          <summary>{words(T.setAside)}</summary>
          <TextField label={T.reason} value={reason} onChange={setReason} />
          <Button label={T.setAside} disabled={aside.busy} onClick={() => aside.put(reason)} />
        </details>
      )}
    </Panel>
  )
}
