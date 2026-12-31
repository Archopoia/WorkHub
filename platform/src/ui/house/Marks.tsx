import { useState } from 'react'
import { said } from '@/core/schema'
import type { Anchors, Rating } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { useLang } from '@/ui/hooks'
import { Button } from '@/ui/kit/Button'
import { TextField } from '@/ui/kit/Field'
import { TickCards } from '@/ui/kit/TickCards'
import type { Words } from '@/ui/kit/words'

const T = {
  between: { en: 'Between the two', fr: 'Entre les deux' },
  none: { en: 'Not answered', fr: 'Sans réponse' },
  note: { en: 'What you heard or read, for the record', fr: 'Ce que vous avez entendu ou lu, pour le registre' },
  keep: { en: 'Keep this rating', fr: 'Garder cette note' },
  change: { en: 'Change this rating', fr: 'Changer cette note' },
} satisfies Record<string, Text>

type Value = Rating['value']

/** Rates one answer against its three descriptions. Nothing is chosen beforehand, and "not answered" is never a low rating. */
export function Marks({ legend, anchors, rating, onRate, busy }: { legend: Words; anchors: Anchors; rating: Rating | null; onRate: (value: Value, note: string) => void; busy: boolean }): React.ReactElement {
  const lang = useLang()
  const [value, setValue] = useState<string | null>(rating ? String(rating.value ?? 'none') : null)
  const [note, setNote] = useState(rating?.note ?? '')
  return (
    <div className="j-form">
      <TickCards
        one
        legend={legend}
        value={value}
        onChange={setValue}
        cards={[
          { value: '1', name: '1', says: said(anchors.low, lang) },
          { value: '2', name: '2', says: T.between },
          { value: '3', name: '3', says: said(anchors.middle, lang) },
          { value: '4', name: '4', says: T.between },
          { value: '5', name: '5', says: said(anchors.high, lang) },
          { value: 'none', name: T.none },
        ]}
      />
      <TextField label={T.note} value={note} onChange={setNote} most={2000} />
      <div>
        <Button label={rating ? T.change : T.keep} disabled={value === null || busy} onClick={() => onRate(value === 'none' ? null : (Number(value) as Value), note)} />
      </div>
    </div>
  )
}
