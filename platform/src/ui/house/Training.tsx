import { useState } from 'react'
import type { Member } from '@/hiring/model'
import { answeredRight, finishTraining, TRAINING_CARDS, TRAINING_QUESTIONS, type TrainingAnswer } from '@/hiring/training'
import type { Text } from '@/i18n/text'
import type { DeskStore } from '@/store/house'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Button } from '@/ui/kit/Button'
import { Notice } from '@/ui/kit/Notice'
import { Panel } from '@/ui/kit/Panel'
import { TickCards } from '@/ui/kit/TickCards'
import { useWords } from '@/ui/kit/words'

const T = {
  title: { en: 'Before the first cards open: a quarter of an hour', fr: 'Avant d’ouvrir les premières cartes : un quart d’heure' },
  says: { en: 'Six short cards and five questions. Without them, a count is easily read as a grade.', fr: 'Six cartes brèves et cinq questions. Sans elles, on lit facilement un décompte comme une note.' },
  begin: { en: 'I have read them. Ask me.', fr: 'Je les ai lues. Posez les questions.' },
  answer: { en: 'This is my answer', fr: 'C’est ma réponse' },
  done: { en: '{name} has learned to read the cards.', fr: '{name} a appris à lire les cartes.' },
  again: { en: 'Begin the questions again', fr: 'Recommencer les questions' },
} satisfies Record<string, Text>

/** What everybody who decides learns once (hiring/training.ts): the cards, then the questions one by one. */
export function Training({ store, member }: { store: DeskStore; member: Member }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const [given, setGiven] = useState<TrainingAnswer[]>([])
  const [asking, setAsking] = useState(false)
  const [option, setOption] = useState<string | null>(null)
  if (member.trainedOn)
    return (
      <Notice kind="done">
        <p>{words(T.done).replace('{name}', member.name)}</p>
      </Notice>
    )
  // A question is over once it was answered rightly or asked both ways.
  const open = TRAINING_QUESTIONS.find((q) => {
    const tried = given.filter((a) => a.question === q.id)
    return !tried.some(answeredRight) && tried.length < 2
  })
  const missed = open ? given.some((a) => a.question === open.id) : false
  const way = missed ? 1 : 0
  const settle = (answers: TrainingAnswer[]): void => {
    setGiven(answers)
    setOption(null)
    const over = TRAINING_QUESTIONS.every((q) => answers.some((a) => a.question === q.id && answeredRight(a)) || answers.filter((a) => a.question === q.id).length === 2)
    if (!over) return
    run(async () => {
      const result = finishTraining(member, answers, new Date().toISOString())
      if (!result.ok) return result
      await store.change((h) => ({ ...h, members: h.members.map((m) => (m.name === member.name ? result.value : m)) }))
      return
    })
  }
  return (
    <section className="j-part">
      <h2>{words(T.title)}</h2>
      <p>{words(T.says)}</p>
      <div className="j-panels">
        {TRAINING_CARDS.map((card) => (
          <Panel key={card.id} tone="bone">
            <h3>{words(card.title)}</h3>
            <p>{words(card.text)}</p>
          </Panel>
        ))}
      </div>
      {!asking && (
        <div>
          <Button label={T.begin} onClick={() => setAsking(true)} />
        </div>
      )}
      {asking && open && (
        <div className="j-form">
          {missed && (
            <Notice kind="know">
              <p>{words(open.why)}</p>
            </Notice>
          )}
          <TickCards one legend={open.ways[way].ask} value={option} onChange={setOption} cards={open.ways[way].options.map((name, i) => ({ value: String(i), name }))} />
          <div>
            <Button label={T.answer} disabled={option === null || busy} onClick={() => settle([...given, { question: open.id, way, option: Number(option) }])} />
          </div>
        </div>
      )}
      <Trouble says={trouble} />
      {asking && !open && trouble && (
        <div>
          <Button label={T.again} onClick={() => setGiven([])} />
        </div>
      )}
    </section>
  )
}
