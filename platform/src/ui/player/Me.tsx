import { useEffect, useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { said } from '@/core/schema'
import { day } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { newJourney } from '@/journey/journey'
import type { Journey } from '@/journey/model'
import { exchange, HUES, pinches } from '@/journey/purse'
import { playerSheet, type SkillEntry } from '@/journey/sheet'
import { dye, owns, PAINTS, PARTS, pricesOf, SHAPES, wear, type Part } from '@/journey/wardrobe'
import { placeCard } from '@/quests/catalogue'
import { DOMAIN_IDS, facet, type DomainId } from '@/science/taxonomy'
import { journeyFile } from '@/store/backup'
import { beyondReach, forgetEverything } from '@/store/forget'
import { journeyStore } from '@/store/journey'
import { useLang } from '@/ui/hooks'
import { KeepingNotice } from '@/ui/job/Keeping'
import { STATES } from '@/ui/job/labels'
import { OpenFile } from '@/ui/job/OpenFile'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Actions, Button } from '@/ui/kit/Button'
import { go, href, useHere } from '@/ui/kit/address'
import { Compass } from '@/ui/kit/compass/Compass'
import { SkillTree } from '@/ui/kit/compass/SkillTree'
import { Dialog } from '@/ui/kit/Dialog'
import { Empty } from '@/ui/kit/Empty'
import { SelectField } from '@/ui/kit/Field'
import { Page } from '@/ui/kit/Page'
import { Panel } from '@/ui/kit/Panel'
import { Table } from '@/ui/kit/Table'
import { Parts } from '@/ui/kit/Tabs'
import { SaveButton } from '@/ui/kit/take'
import { TickCards } from '@/ui/kit/TickCards'
import { useWords } from '@/ui/kit/words'
import '@/ui/job/job.css'
import './me.css'

const T = {
  title: { en: 'What is yours', fr: 'Ce qui est à vous' },
  lead: { en: 'Two sheets, kept apart. One is about you and what you did. The other is about your traveller, and changes nothing but looks.', fr: 'Deux fiches, bien séparées. L’une parle de vous et de ce que vous avez fait. L’autre parle de votre personnage et ne change que son apparence.' },
  parts: { en: 'Your pages', fr: 'Vos pages' },
  sheet: { en: 'You', fr: 'Vous' },
  roads: { en: 'Your applications', fr: 'Vos candidatures' },
  clothes: { en: 'Your traveller', fr: 'Votre personnage' },
  visits: { en: 'Your visits', fr: 'Vos visites' },
  data: { en: 'Your data', fr: 'Vos données' },
  none: { en: 'You have not visited a place yet', fr: 'Vous n’avez encore visité aucun lieu' },
  noneSays: { en: 'What you do in the places is written down here, for you first. It stays on this device until you send it.', fr: 'Ce que vous faites dans les lieux s’écrit ici, pour vous d’abord. Cela reste sur cet appareil tant que vous ne l’envoyez pas.' },
  noRoads: { en: 'You have not applied for a job yet', fr: 'Vous n’avez encore postulé à aucune offre' },
  noRoadsSays: { en: 'An application you begin can be left and taken up again from here.', fr: 'Une candidature commencée peut être laissée puis reprise d’ici.' },
  jobs: { en: 'See the open jobs', fr: 'Voir les offres d’emploi' },
  play: { en: 'Walk into the desert', fr: 'Entrer dans le désert' },
  skills: { en: 'Skill by skill', fr: 'Compétence par compétence' },
  next: { en: 'Where a visit would tell more', fr: 'Où une visite en dirait plus' },
  changes: { en: 'What has changed', fr: 'Ce qui a changé' },
  forecast: { en: 'How often we were right about you', fr: 'Combien de fois nous avons vu juste' },
  open: { en: 'Open', fr: 'Ouvrir' },
  pouch: { en: 'In the pouch', fr: 'Dans la bourse' },
  pouchSays: { en: 'Pigment comes from going to places, however they go. No piece of clothing helps with anything.', fr: 'Le pigment vient des lieux où l’on va, quoi qu’il s’y passe. Aucun vêtement n’aide à quoi que ce soit.' },
  change: { en: 'What do you want to change?', fr: 'Que voulez-vous changer ?' },
  nothing: { en: 'Nothing', fr: 'Rien' },
  lies: { en: 'Not found yet. {where}', fr: 'Pas encore trouvé. {where}' },
  worn: { en: 'Pieces', fr: 'Pièces' },
  colour: { en: 'Colours', fr: 'Couleurs' },
  free: { en: 'Costs nothing', fr: 'Ne coûte rien' },
  or: { en: ', or ', fr: ', ou ' },
  dyer: { en: 'At the dyer’s', fr: 'Chez la teinturière' },
  dyerSays: { en: 'She gives one pinch of any colour for two of another.', fr: 'Elle donne une pincée de n’importe quelle couleur contre deux d’une autre.' },
  give: { en: 'You give two pinches of', fr: 'Vous donnez deux pincées de' },
  get: { en: 'You get one pinch of', fr: 'Vous recevez une pincée de' },
  swap: { en: 'Exchange', fr: 'Échanger' },
  day: { en: 'Day', fr: 'Jour' },
  place: { en: 'Place', fr: 'Lieu' },
  counted: { en: 'Counted', fr: 'Comptée' },
  yes: { en: 'Yes', fr: 'Oui' },
  no: { en: 'No', fr: 'Non' },
  dataSays: { en: 'All of this lies in this browser and nowhere else, until you send an application. A file is the only copy there is.', fr: 'Tout cela se trouve dans ce navigateur et nulle part ailleurs, tant que vous n’envoyez pas de candidature. Un fichier en est la seule copie.' },
  save: { en: 'Save everything as a file', fr: 'Tout enregistrer dans un fichier' },
  forget: { en: 'Erase everything here', fr: 'Tout effacer ici' },
  forgetTitle: { en: 'Erase everything on this device?', fr: 'Tout effacer sur cet appareil ?' },
  forgetSays: { en: 'Your visits, your applications, your clothes and any House you keep here will be gone. Save a file first if you may want them again.', fr: 'Vos visites, vos candidatures, vos vêtements et toute Maison gardée ici disparaîtront. Enregistrez d’abord un fichier si vous pensez en avoir encore besoin.' },
  beyond: { en: 'This does not reach what has already been sent:', fr: 'Cela n’atteint pas ce qui est déjà parti :' },
} satisfies Record<string, Text>

/** '/me' and '/me/:part': what belongs to the person who plays. */
export default function Me(): React.ReactElement {
  const { params } = useHere()
  const { journey, ready } = useStore(journeyStore)
  const words = useWords()
  useEffect(() => void journeyStore.load(), [])
  const mine = useMemo(() => journey ?? newJourney(new Date().toISOString()), [journey])
  const part = params.part ?? 'you'
  return (
    <Page title={T.title} lead={T.lead} picture={null}>
      <KeepingNotice />
      <Parts
        label={T.parts}
        parts={[
          { name: T.sheet, to: href('/me') },
          { name: T.roads, to: href('/me/:part', { part: 'applications' }) },
          { name: T.clothes, to: href('/me/:part', { part: 'traveller' }) },
          { name: T.visits, to: href('/me/:part', { part: 'visits' }) },
          { name: T.data, to: href('/me/:part', { part: 'data' }) },
        ]}
      />
      {!ready ? <p role="status">{words({ en: 'One moment.', fr: 'Un instant.' })}</p> : part === 'applications' ? <Roads journey={mine} /> : part === 'traveller' ? <Traveller journey={mine} /> : part === 'visits' ? <Visits journey={mine} /> : part === 'data' ? <Data journey={mine} /> : <Sheet journey={mine} />}
    </Page>
  )
}

/** The player sheet: the person, never the character. */
function Sheet({ journey }: { journey: Journey }): React.ReactElement {
  const words = useWords()
  const sheet = useMemo(() => playerSheet(journey), [journey])
  if (journey.visits.length === 0) return <Empty title={T.none} says={T.noneSays} action={<Button label={T.play} to={href('/play')} />} />
  const skills = sheet.facets.map(({ facet: id, state, places, band, seen }: SkillEntry) => ({ facet: id, state, places, band, seen: seen.map(({ place, lines }) => ({ place, lines })) }))
  return (
    <>
      <p className="m-says">{words(sheet.says)}</p>
      <Compass skills={skills} />
      <section className="j-part">
        <h2>{words(T.skills)}</h2>
        <SkillTree skills={skills} />
      </section>
      {sheet.offers.length > 0 && (
        <section className="j-part">
          <h2>{words(T.next)}</h2>
          <ul>
            {sheet.offers.map((o) => (
              <li key={`${o.facet}/${o.station}`}>{words(o.says)}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="j-part">
        <h2>{words(T.changes)}</h2>
        <p>{words(sheet.changes.says)}</p>
        <h2>{words(T.forecast)}</h2>
        <p>{words(sheet.forecasts.says)}</p>
      </section>
      <Actions main={<Button main label={T.play} to={href('/play')} />} />
    </>
  )
}

function Roads({ journey }: { journey: Journey }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  if (journey.candidacies.length === 0) return <Empty title={T.noRoads} says={T.noRoadsSays} action={<Button label={T.jobs} to={href('/jobs')} />} />
  return (
    <div className="j-panels">
      {journey.candidacies.toReversed().map((c) => (
        <Panel key={c.id}>
          <h2>{said(c.job.title, lang)}</h2>
          <p>{c.house.name}</p>
          <p>
            <strong>{words(STATES[c.state])}</strong>
          </p>
          <Button label={T.open} to={href('/apply/:application', { application: c.id })} />
        </Panel>
      ))}
    </div>
  )
}

/** The character sheet. Nothing on it reaches a place, a rule or a count. */
function Traveller({ journey }: { journey: Journey }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const standing = PARTS.filter((p) => p.of === null)
  const [open, setOpen] = useState(standing[0]?.id ?? '')
  const [give, setGive] = useState<DomainId>(DOMAIN_IDS[0])
  const [get, setGet] = useState<DomainId>(DOMAIN_IDS[1])
  const pots = HUES.map((h) => ({ value: h.id, name: h.name }))
  const about = PARTS.filter((p) => p.id === open || p.of === open)
  return (
    <>
      <Panel tone="lemon">
        <h2>{words(T.pouch)}</h2>
        <p>{words(pinches(journey.belongings.purse))}</p>
        <p>{words(T.pouchSays)}</p>
      </Panel>
      <div className="j-form">
        <SelectField label={T.change} value={open} onChange={setOpen} choices={standing.map((p) => ({ value: p.id, name: p.name }))} />
        <Trouble says={trouble} />
        {about.map((part) => (
          <Rack key={part.id} part={part} journey={journey} busy={busy} run={run} />
        ))}
      </div>
      <Panel tone="sand">
        <h2>{words(T.dyer)}</h2>
        <p>{words(T.dyerSays)}</p>
        <div className="j-pair">
          <SelectField label={T.give} value={give} onChange={setGive} choices={pots} />
          <SelectField label={T.get} value={get} onChange={setGet} choices={pots} />
        </div>
        <Button label={T.swap} disabled={busy} onClick={() => run(() => journeyStore.change((j) => ({ ...j, belongings: exchange(j.belongings, give, get) })))} />
      </Panel>
    </>
  )
}

/** Everything one part of the outfit can be. */
function Rack({ part, journey, run }: { part: Part; journey: Journey; busy: boolean; run: (step: () => Promise<unknown>) => void }): React.ReactElement {
  const words = useWords()
  const worn = journey.outfit[part.id] ?? null
  if (part.kind === 'paint')
    return (
      <TickCards
        one
        legend={part.name}
        value={worn}
        onChange={(paint) => run(() => journeyStore.change((j) => dye(j, part.id, paint)))}
        cards={PAINTS.flatMap((p) => {
          const ways = pricesOf(part.id, p.id)
          if (ways.length === 0) return []
          const free = ways.some((w) => Object.keys(w).length === 0)
          return [{ value: p.id, name: p.name, says: free ? T.free : ways.map((w) => words(pinches(w))).join(words(T.or)), picture: <span className="m-paint" style={{ background: p.hex }} /> }]
        })}
      />
    )
  const shapes = SHAPES.filter((s) => s.part === part.id)
  return (
    <TickCards
      one
      legend={part.name}
      value={worn ?? 'nothing'}
      onChange={(id) => run(() => journeyStore.change((j) => wear(j, part.id, id === 'nothing' ? null : id)))}
      cards={[
        ...(shapes.some((s) => s.id === 'none' || s.region === null) ? [] : [{ value: 'nothing', name: T.nothing }]),
        ...shapes.map((s) => ({ value: s.id, name: s.name, ...(owns(journey.belongings, s) || !s.lies ? {} : { says: words(T.lies).replace('{where}', words(s.lies)) }) })),
      ]}
    />
  )
}

function Visits({ journey }: { journey: Journey }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const sheet = useMemo(() => playerSheet(journey), [journey])
  return (
    <>
      <Table
        caption={T.visits}
        columns={[T.day, T.place, T.counted]}
        empty={T.noneSays}
        rows={journey.visits.toReversed().map((v) => ({ key: v.id, cells: [day(v.startedOn, {}, lang), words(placeCard(v.station).name), words(v.counted ? T.yes : T.no)] }))}
      />
      {sheet.facets
        .filter((f) => f.seen.length > 0)
        .map((f) => (
          <section key={f.facet} className="j-part">
            <h2>{words(facet(f.facet).name)}</h2>
            <p>{words(f.says)}</p>
            {f.seen.map((s) => (
              <div key={s.visit}>
                <h3>{words(s.place)}</h3>
                <ul>
                  {s.lines.map((line) => (
                    <li key={line.en}>{words(line)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
    </>
  )
}

function Data({ journey }: { journey: Journey }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const [asked, setAsked] = useState<Text[] | null>(null)
  return (
    <>
      <p className="m-says">{words(T.dataSays)}</p>
      <OpenFile />
      <Actions main={<SaveButton main label={T.save} file={() => journeyFile(journey, new Date().toISOString())} />}>
        <Button label={T.forget} onClick={() => setAsked(beyondReach())} />
      </Actions>
      {asked && (
        <Dialog
          title={T.forgetTitle}
          onClose={() => setAsked(null)}
          main={
            <Button
              main
              label={T.forget}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await forgetEverything()
                  setAsked(null)
                  go(href('/'))
                })
              }
            />
          }
        >
          <p>{words(T.forgetSays)}</p>
          {asked.length > 0 && (
            <>
              <p>{words(T.beyond)}</p>
              <ul>
                {asked.map((line) => (
                  <li key={line.en}>{words(line)}</li>
                ))}
              </ul>
            </>
          )}
          <Trouble says={trouble} />
        </Dialog>
      )}
    </>
  )
}
