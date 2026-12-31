import { useMemo, useState } from 'react'
import { understand } from '@/hiring/brief'
import { ask, greet, remarks, skillsIn, tick, write, type Turn } from '@/hiring/talk'
import type { FacetId } from '@/science/taxonomy'
import type { Text } from '@/i18n/text'
import { useLang } from '@/ui/hooks'
import { Button } from '@/ui/kit/Button'
import { LongField, TextField } from '@/ui/kit/Field'
import { TickCards } from '@/ui/kit/TickCards'
import { useWords } from '@/ui/kit/words'
import type { Draft } from './draft'

const T = {
  write: { en: 'What does the person do all day?', fr: 'Que fait la personne toute la journée ?' },
  read: { en: 'Read this', fr: 'Lire' },
  example: { en: 'Use this example', fr: 'Prendre cet exemple' },
  these: { en: 'Take these', fr: 'Retenir celles-ci' },
  pass: { en: 'None of these', fr: 'Aucune de celles-ci' },
  answer: { en: 'Your answer', fr: 'Votre réponse' },
  add: { en: 'Add something to the text', fr: 'Ajouter quelque chose au texte' },
  again: { en: 'Begin again', fr: 'Recommencer' },
} satisfies Record<string, Text>

/**
 * The conversation in which a House says what the work is like, in its own words. The answers come
 * from tables that anybody can read (hiring/words-*.ts); nothing leaves the browser.
 */
export function Brief({ draft, onChange, onAgain }: { draft: Draft; onChange: (draft: Draft) => void; onAgain: () => void }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const [text, setText] = useState('')
  const [inside, setInside] = useState<Turn | null>(null)
  const { brief, settled } = draft
  const understood = useMemo(() => (brief ? understand(brief, lang) : null), [brief, lang])
  const hello = greet(lang)
  const next = understood ? (inside ?? ask(understood, settled)) : null
  const say = (more: string): void => {
    onChange({ ...draft, brief: brief ? `${brief}\n${more}` : more })
    setText('')
  }
  const decide = (turn: Turn, ids: readonly FacetId[]): void => {
    setInside(null)
    onChange({ ...draft, settled: tick(settled, turn, ids) })
  }
  return (
    <div className="j-talk" aria-live="polite">
      <div className="j-ours">
        <p>{hello.say}</p>
        {!brief && hello.kind === 'greeting' && (
          <>
            <blockquote>{hello.example}</blockquote>
            <Button label={T.example} onClick={() => setText(hello.example)} />
          </>
        )}
      </div>
      {brief && <div className="j-theirs">{brief}</div>}
      {understood &&
        remarks(understood, null).map((turn, i) => (
          <div className="j-ours" key={i}>
            {turn.kind === 'remark' && turn.about && <blockquote>{turn.about}</blockquote>}
            <p>{turn.say}</p>
          </div>
        ))}
      {next && (
        <div className="j-ours">
          <Asked
            key={`${next.kind}/${next.say}/${'facet' in next ? next.facet : ''}/${'about' in next ? next.about : ''}/${settled.needs.length}`}
            turn={next}
            onTick={(ids) => decide(next, ids)}
            onWrite={(line) => onChange({ ...draft, settled: write(settled, next, line) })}
            onDirection={(turn) => {
              onChange({ ...draft, settled: tick(settled, next, []) })
              setInside(turn)
            }}
            lang={lang}
          />
        </div>
      )}
      <form
        className="j-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) say(text.trim())
        }}
      >
        <LongField label={brief ? T.add : T.write} rows={brief ? 2 : 5} value={text} onChange={setText} />
        <div className="j-row">
          <Button submit main={!brief} label={T.read} disabled={!text.trim()} />
          {brief && (
            <Button
              label={T.again}
              onClick={() => {
                setInside(null)
                setText('')
                onAgain()
              }}
            />
          )}
        </div>
      </form>
      <p className="visually-hidden">{next ? words({ en: 'There is a question above.', fr: 'Une question se trouve au-dessus.' }) : ''}</p>
    </div>
  )
}

/** One question of the conversation with whatever answers it. */
function Asked({ turn, onTick, onWrite, onDirection, lang }: { turn: Turn; onTick: (ids: FacetId[]) => void; onWrite: (line: string) => void; onDirection: (turn: Turn) => void; lang: 'en' | 'fr' }): React.ReactElement {
  const words = useWords()
  const [ticked, setTicked] = useState<FacetId[]>([])
  const [line, setLine] = useState('')
  if (turn.kind === 'skills' || turn.kind === 'too-many' || turn.kind === 'meaning')
    return (
      <>
        {turn.kind === 'meaning' && <blockquote>{turn.about}</blockquote>}
        <TickCards legend={turn.say} value={ticked} onChange={setTicked} cards={turn.offers.map((o) => ({ value: o.facet, name: o.name, says: o.task && o.task !== o.because ? `${o.because} ${o.task}` : o.because }))} />
        <div className="j-row">
          <Button label={ticked.length > 0 || turn.kind === 'too-many' ? T.these : T.pass} disabled={turn.kind === 'too-many' && ticked.length === 0} onClick={() => onTick(ticked)} />
        </div>
      </>
    )
  if (turn.kind === 'task' || turn.kind === 'reason')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onWrite(line)
        }}
      >
        <p>{turn.say}</p>
        <TextField label={T.answer} value={line} onChange={setLine} />
        <Button submit label={T.these} disabled={!line.trim()} />
      </form>
    )
  if (turn.kind === 'directions')
    return (
      <>
        {turn.about && <blockquote>{turn.about}</blockquote>}
        <p>{turn.say}</p>
        <div className="j-row">
          {turn.directions.map((d) => (
            <Button key={d.domain} label={d.say} onClick={() => onDirection(skillsIn(d.domain, lang, turn.about))} />
          ))}
        </div>
      </>
    )
  return <p>{words(turn.say)}</p>
}
