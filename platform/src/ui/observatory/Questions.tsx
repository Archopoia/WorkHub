import hypotheses from '@/data/hypotheses.json'
import { day, number } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { Facts } from '@/ui/kit/Facts'
import { useWords } from '@/ui/kit/words'
import { QUESTIONS, STEPS } from './known'

const T = {
  lead: { en: 'Questions we asked before the first player came', fr: 'Les questions posées avant l’arrivée du premier joueur' },
  says: { en: 'For each of them we wrote down what we expect and what would prove us wrong. The question is sealed, so nobody can change it quietly once the answers come in. A new thought becomes a new question, and the old one stays with its answer.', fr: 'Pour chacune, nous avons noté ce que nous attendons et ce qui nous donnerait tort. La question est scellée : personne ne peut la modifier en silence une fois les réponses arrivées. Une nouvelle idée devient une nouvelle question, et l’ancienne reste, avec sa réponse.' },
  how: { en: 'How we find out', fr: 'Comment le savoir' },
  expect: { en: 'We expect', fr: 'Nous attendons' },
  wrong: { en: 'We are wrong if', fr: 'Nous avons tort si' },
  takes: { en: 'It takes', fr: 'Il faut' },
  people: { en: '{n} people', fr: '{n} personnes' },
  pairs: { en: '{n} observations', fr: '{n} observations' },
  now: { en: 'Answer so far', fr: 'Réponse à ce jour' },
  open: { en: 'Open. Nobody has played yet.', fr: 'Ouverte. Personne n’a encore joué.' },
  invented: { en: 'Answered with invented people, place by place, in the room about places.', fr: 'Répondue avec des personnes inventées, lieu par lieu, dans la pièce sur les lieux.' },
  sealed: { en: 'Sealed on', fr: 'Scellée le' },
  seal: { en: 'How to check a seal', fr: 'Comment vérifier un sceau' },
} satisfies Record<string, Text>

/** Every question that was decided before anybody played, with what would prove us wrong. */
export function Questions(): React.ReactElement {
  const words = useWords()
  return (
    <>
      <section className="j-part">
        <h2>{words(T.lead)}</h2>
        <p>{words(T.says)}</p>
      </section>
      {STEPS.map((step) => {
        const asked = QUESTIONS.filter((q) => q.rung === step.id)
        if (asked.length === 0) return null
        return (
          <section key={step.id} className="j-part">
            <h2>{words(step.name)}</h2>
            {asked.map((q) => (
              <details key={q.id}>
                <summary>{words(q.asks)}</summary>
                <Facts
                  facts={[
                    { name: T.how, is: words(q.how) },
                    { name: T.expect, is: words(q.expect) },
                    { name: T.wrong, is: words(q.refuted) },
                    { name: T.takes, is: words(q.of === 'people' ? T.people : T.pairs).replace('{n}', number(q.takes)) },
                    { name: T.now, is: words(q.rung === 'E1' ? T.invented : T.open) },
                    { name: T.sealed, is: <>{day(q.on)} <code className="o-seal">{q.seal}</code></> },
                  ]}
                />
              </details>
            ))}
          </section>
        )
      })}
      <section className="j-part">
        <h2>{words(T.seal)}</h2>
        <p lang="en">{hypotheses.note}</p>
      </section>
    </>
  )
}
