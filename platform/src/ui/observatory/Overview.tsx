import type { Text } from '@/i18n/text'
import { catalogue } from '@/quests/catalogue'
import { rungOf } from '@/science/rungs'
import { Notice } from '@/ui/kit/Notice'
import { Table } from '@/ui/kit/Table'
import { useWords } from '@/ui/kit/words'
import { STEPS } from './known'

const T = {
  care: { en: 'Nobody has yet compared what people do in these places with what they later do at work. Until somebody has, a count is a reason to ask a question in an interview, and nothing more.', fr: 'Personne n’a encore comparé ce que les gens font dans ces lieux avec ce qu’ils font ensuite au travail. D’ici là, un décompte est une raison de poser une question en entretien, et rien de plus.' },
  steps: { en: 'From an idea to something one may rely on', fr: 'D’une idée à quelque chose de fiable' },
  stepsSay: { en: 'Every place climbs these steps on its own, and only with people who played it. When its rules change, it starts again from below.', fr: 'Chaque lieu gravit ces étapes pour lui-même, et seulement grâce aux personnes qui y ont joué. Quand ses règles changent, il repart du bas.' },
  step: { en: 'Step', fr: 'Étape' },
  may: { en: 'What it may be used for', fr: 'Ce à quoi il peut servir' },
  here: { en: 'Places that stand here', fr: 'Lieux arrivés là' },
  none: { en: 'None yet', fr: 'Aucun pour l’instant' },
  method: { en: 'How a visit becomes a sentence', fr: 'Comment une visite devient une phrase' },
  does: { en: 'What people do is kept as they did it. The rules of the place then count chances and hits, such as three of four leaks closed before the basin ran dry.', fr: 'Ce que font les gens est gardé tel quel. Les règles du lieu comptent ensuite des occasions et des réussites, par exemple trois fuites sur quatre bouchées avant que le bassin ne se vide.' },
  taken: { en: 'Before anything is said about a skill, we take off what comes from being used to games, from having been here before and from a good or a bad day, as far as we can estimate it. What stays uncertain is shown as a range.', fr: 'Avant de dire quoi que ce soit d’une compétence, nous retirons ce qui vient de l’habitude des jeux, des visites précédentes et d’un bon ou d’un mauvais jour, autant que nous pouvons l’estimer. Ce qui reste incertain est montré comme une fourchette.' },
  house: { en: 'A House reads what somebody did, in sentences with counts. It never sees a score, a rank or a recommendation, and people decide.', fr: 'Une Maison lit ce que quelqu’un a fait, dans des phrases avec des décomptes. Elle ne voit jamais de note, de classement ni de recommandation, et ce sont des personnes qui décident.' },
} satisfies Record<string, Text>

/** Where every place stands on the way from an idea to something one may rely on. */
export function Overview(): React.ReactElement {
  const words = useWords()
  const places = catalogue()
  return (
    <>
      <Notice kind="care">
        <p>{words(T.care)}</p>
      </Notice>
      <section className="j-part">
        <h2>{words(T.steps)}</h2>
        <p>{words(T.stepsSay)}</p>
        <Table
          caption={T.steps}
          columns={[T.step, T.may, T.here]}
          rows={STEPS.map((s) => {
            const here = places.filter((p) => rungOf(p.station, p.edition) === s.id).map((p) => words(p.name))
            return { key: s.id, cells: [words(s.name), words(s.may), here.join(', ') || words(T.none)] }
          })}
        />
      </section>
      <section className="j-part">
        <h2>{words(T.method)}</h2>
        <p>{words(T.does)}</p>
        <p>{words(T.taken)}</p>
        <p>{words(T.house)}</p>
      </section>
    </>
  )
}
