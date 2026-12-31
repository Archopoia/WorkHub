import { said } from '@/core/schema'
import { EXAMPLE_NOTICES } from '@/data/examples'
import { WORK_FACT_IDS, type House, type Job } from '@/hiring/model'
import { day, durationFirst, money } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { catalogue } from '@/quests/catalogue'
import { STORIES } from '@/quests/stories'
import { facet } from '@/science/taxonomy'
import { useLang } from '@/ui/hooks'
import { Facts } from '@/ui/kit/Facts'
import { Panel, Strip } from '@/ui/kit/Panel'
import { PlacePicture } from '@/ui/kit/PlacePicture'
import { useWords } from '@/ui/kit/words'
import { CONTRACTS, LEVELS, WORK_FACTS } from './labels'
import './job.css'

const T = {
  contract: { en: 'Contract', fr: 'Contrat' },
  where: { en: 'Place', fr: 'Lieu' },
  start: { en: 'First day', fr: 'Premier jour' },
  soon: { en: 'As soon as possible', fr: 'Dès que possible' },
  pay: { en: 'Pay', fr: 'Salaire' },
  level: { en: 'Experience', fr: 'Expérience' },
  day: { en: 'An ordinary day', fr: 'Une journée ordinaire' },
  needs: { en: 'What the job needs', fr: 'Ce que le poste demande' },
  unseen: { en: 'The interview asks about this, the quest does not', fr: 'L’entretien parle de cela, pas la quête' },
  dayOne: { en: 'On the first day, this has to be true', fr: 'Le premier jour, ceci doit être vrai' },
  quest: { en: 'The quest', fr: 'La quête' },
  looks: { en: 'Looked at here: {skills}', fr: 'Ce que l’on y regarde : {skills}' },
  promise: { en: 'What the House promises', fr: 'Ce que la Maison promet' },
  closes: { en: 'You can apply until', fr: 'On peut postuler jusqu’au' },
  reads: { en: 'Applications are read from', fr: 'Les candidatures sont lues à partir du' },
  answers: { en: 'Everybody has an answer by', fr: 'Tout le monde a une réponse le' },
  meets: { en: 'People invited to an interview', fr: 'Personnes reçues en entretien' },
  decides: { en: 'Who decides', fr: 'Qui décide' },
  questions: { en: 'You also answer this in writing', fr: 'Vous répondez aussi à ceci par écrit' },
} satisfies Record<string, Text>

/** Everything a job says about itself, the same for the House that writes it and for whoever reads it. */
export function JobView({ house, job }: { house: House; job: Job }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { pledge, quest } = job
  const places = catalogue()
  return (
    <>
      <Strip split="3 2">
        <Panel tone="paper">
          <h2>{house.name}</h2>
          <p>{said(house.about, lang)}</p>
          {house.example && <p className="j-example">{words(EXAMPLE_NOTICES.house)}</p>}
          <Facts
            facts={[
              { name: T.pay, is: money(job.pay, lang) },
              { name: T.contract, is: words(CONTRACTS[job.contract]) },
              { name: T.where, is: said(job.place, lang) },
              { name: T.start, is: job.start ? day(job.start, {}, lang) : words(T.soon) },
              { name: T.level, is: words(LEVELS[job.level]) },
              ...WORK_FACT_IDS.flatMap((id) => (job.work[id] ? [{ name: WORK_FACTS[id], is: said(job.work[id], lang) }] : [])),
            ]}
          />
        </Panel>
        <Panel tone="sand">
          <h2>{words(T.day)}</h2>
          {job.ordinaryDay.map((sentence, i) => (
            <p key={i}>{said(sentence, lang)}</p>
          ))}
        </Panel>
      </Strip>
      <section className="j-part">
        <h2>{words(T.needs)}</h2>
        <ul className="j-needs">
          {job.needs.map((need) => (
            <li key={need.facet}>
              <strong>{words(facet(need.facet).name)}</strong>
              <span>{said(need.task, lang)}</span>
              {need.reason && <span>{said(need.reason, lang)}</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="j-part">
        <h2>{words(T.quest)}</h2>
        <p>
          {words(STORIES[quest.story].name)}. {words(STORIES[quest.story].opening)} {durationFirst(quest.minutes, lang)}.
        </p>
        <Strip>
          {quest.stops.map(({ station, about }, i) => {
            const place = places.find((p) => p.station === station)
            return (
              place && (
                <Panel key={i} picture={<PlacePicture station={station} />}>
                  <h3>{words(place.name)}</h3>
                  <p>{words(place.pitch)}</p>
                  <p>{words(T.looks).replace('{skills}', about.map((id) => words(facet(id).name)).join(', '))}</p>
                </Panel>
              )
            )
          })}
        </Strip>
      </section>
      <Strip>
        <Panel tone="bone">
          <h2>{words(T.promise)}</h2>
          <Facts
            facts={[
              { name: T.closes, is: day(pledge.closesOn, {}, lang) },
              { name: T.reads, is: day(pledge.readingOn, {}, lang) },
              { name: T.answers, is: day(pledge.answersBy, {}, lang) },
              { name: T.meets, is: String(pledge.interviews) },
              { name: T.decides, is: `${pledge.decider.name}, ${said(pledge.decider.role, lang)}` },
            ]}
          />
        </Panel>
        <Panel tone="paper">
          <h2>{words(T.questions)}</h2>
          <ul>
            {job.questions.map((q) => (
              <li key={q.id}>{said(q.ask, lang)}</li>
            ))}
          </ul>
          {job.dayOne.length > 0 && (
            <>
              <h2>{words(T.dayOne)}</h2>
              <ul>
                {job.dayOne.map((fact, i) => (
                  <li key={i}>{said(fact, lang)}</li>
                ))}
              </ul>
            </>
          )}
          {job.unseen.length > 0 && (
            <>
              <h2>{words(T.unseen)}</h2>
              <ul>
                {job.unseen.map((thing, i) => (
                  <li key={i}>{said(thing, lang)}</li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </Strip>
    </>
  )
}
