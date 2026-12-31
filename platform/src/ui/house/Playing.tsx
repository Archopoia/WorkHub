import { said } from '@/core/schema'
import { EXPLORATORY } from '@/hiring/cards'
import type { Job, Player } from '@/hiring/model'
import { moment } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { placeCard } from '@/quests/catalogue'
import { facet } from '@/science/taxonomy'
import { useLang } from '@/ui/hooks'
import { Button } from '@/ui/kit/Button'
import { href } from '@/ui/kit/address'
import { LuckNote } from '@/ui/kit/CountedLine'
import { Facts } from '@/ui/kit/Facts'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel } from '@/ui/kit/Panel'
import { useWords } from '@/ui/kit/words'
import { CardView } from './CardView'

const T = {
  title: { en: 'On the road for this job', fr: 'En route pour ce poste' },
  now: { en: 'Playing now', fr: 'Joue en ce moment' },
  last: { en: 'Last there on {when}', fr: 'Dernier passage le {when}' },
  at: { en: '{place}, place {n} of {all}', fr: '{place}, lieu {n} sur {all}' },
  writing: { en: 'All places done, writing the application', fr: 'Tous les lieux terminés, rédige sa candidature' },
  see: { en: 'See their profile so far', fr: 'Voir son profil à ce stade' },
  back: { en: 'Back to the desk', fr: 'Revenir au bureau' },
  where: { en: 'Where they are', fr: 'Où en est cette personne' },
  began: { en: 'Began', fr: 'Début' },
  state: { en: 'Last seen', fr: 'Vu' },
  road: { en: 'The places of the quest', fr: 'Les lieux de la quête' },
  done: { en: 'Done', fr: 'Terminé' },
  here: { en: 'Here now', fr: 'En cours' },
  ahead: { en: 'Still ahead', fr: 'À venir' },
  profile: { en: 'The profile so far', fr: 'Le profil à ce stade' },
  grows: { en: 'It fills up by itself as the person goes on. The program checks it once more when the application is sent.', fr: 'Il se remplit tout seul au fil de la quête. Le programme le vérifie encore une fois à l’envoi de la candidature.' },
  notYet: { en: 'Nothing has been counted about this skill yet.', fr: 'Rien n’a encore été compté sur cette compétence.' },
} satisfies Record<string, Text>

/** A sign of life comes every minute while somebody plays; after two that were missed they are taken to have gone. */
const HERE = 150_000

const isHere = ({ seenOn }: Player): boolean => Date.now() - Date.parse(seenOn) < HERE

function whereabouts({ quest }: Job, { done }: Player): Text {
  const at = done.indexOf(false)
  const stop = quest.stops[at]
  return stop ? trBoth(T.at, { place: placeCard(stop.station).name, n: at + 1, all: quest.stops.length }) : T.writing
}

function useSeen(): (player: Player) => string {
  const words = useWords()
  const lang = useLang()
  return (player) => (isHere(player) ? words(T.now) : words(T.last).replace('{when}', moment(player.seenOn, lang)))
}

/** Everybody who is playing for a job and has not sent an application yet, in the order in which they began. Nobody is sorted by what they have done. */
export function Playing({ job, players }: { job: Job; players: readonly Player[] }): React.ReactElement | null {
  const words = useWords()
  const seen = useSeen()
  if (players.length === 0) return null
  return (
    <section className="j-part" aria-live="polite">
      <h2>{words(T.title)}</h2>
      <div className="j-panels">
        {players.toSorted((a, b) => Date.parse(a.startedOn) - Date.parse(b.startedOn)).map((player) => (
          <Panel key={player.application} tone={isHere(player) ? 'lemon' : 'paper'}>
            <h3>{player.name}</h3>
            <p>
              <strong>{seen(player)}</strong>
            </p>
            <p>{words(whereabouts(job, player))}</p>
            <Button label={T.see} to={href('/house/job/:id/:application', { id: job.id, application: player.application })} />
          </Panel>
        ))}
      </div>
    </section>
  )
}

/** One person who is still playing: where they are, what lies behind them, and what has been counted so far. */
export function OnTheRoad({ job, player }: { job: Job; player: Player }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const seen = useSeen()
  const at = player.done.indexOf(false)
  return (
    <Page title={player.name} lead={said(job.title, lang)} picture={null}>
      <div>
        <Button label={T.back} to={href('/house/job/:id', { id: job.id })} />
      </div>
      <Facts facts={[{ name: T.state, is: seen(player) }, { name: T.where, is: words(whereabouts(job, player)) }, { name: T.began, is: moment(player.startedOn, lang) }]} />
      <section className="j-part">
        <h2>{words(T.road)}</h2>
        <ol>
          {job.quest.stops.map(({ station }, i) => (
            <li key={i}>
              {words(placeCard(station).name)}: <strong>{words(player.done[i] ? T.done : i === at ? T.here : T.ahead)}</strong>
            </li>
          ))}
        </ol>
      </section>
      <section className="j-part">
        <h2>{words(T.profile)}</h2>
        <p>{words(T.grows)}</p>
        <Notice>
          <p>{words(EXPLORATORY)}</p>
        </Notice>
        <div className="j-panels">
          {job.needs.map((need) => {
            const card = player.cards.find((c) => c.facet === need.facet)
            return card ? (
              <CardView key={need.facet} card={card} />
            ) : (
              <Panel key={need.facet} tone="bone">
                <h3>{words(facet(need.facet).name)}</h3>
                <p>{said(need.task, lang)}</p>
                <p>{words(T.notYet)}</p>
              </Panel>
            )
          })}
        </div>
        {player.cards.length > 0 && <LuckNote />}
      </section>
    </Page>
  )
}
