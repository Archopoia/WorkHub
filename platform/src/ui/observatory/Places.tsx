import { useState } from 'react'
import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { catalogue } from '@/quests/catalogue'
import { calibrationOf } from '@/science/calibration'
import type { StationId } from '@/science/evidence'
import { rungOf } from '@/science/rungs'
import { facet, isFacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'
import { Button } from '@/ui/kit/Button'
import { SelectField } from '@/ui/kit/Field'
import { Table } from '@/ui/kit/Table'
import { useWords } from '@/ui/kit/words'
import { recoveredAt, STEPS, two } from './known'
import { tryOut, type Tried } from './tryOut'

const T = {
  which: { en: 'Place', fr: 'Lieu' },
  stands: { en: 'Step reached: {step}.', fr: 'Étape atteinte : {step}.' },
  counts: { en: 'What is counted here', fr: 'Ce qui est compté ici' },
  thing: { en: 'What is counted', fr: 'Ce qui est compté' },
  when: { en: 'It counts when', fr: 'Cela compte quand' },
  skills: { en: 'Skills', fr: 'Compétences' },
  chance: { en: 'Hits by chance', fr: 'Réussites par hasard' },
  numbers: { en: 'Difficulty learned from', fr: 'Difficulté tirée de' },
  assumed: { en: 'a first guess', fr: 'une première estimation' },
  simulated: { en: '{n} invented people', fr: '{n} personnes inventées' },
  human: { en: '{n} people', fr: '{n} personnes' },
  logged: { en: 'none, kept for research', fr: 'aucune, gardé pour la recherche' },
  found: { en: 'Does it find a skill that was put in?', fr: 'Retrouve-t-il une compétence qu’on y a mise ?' },
  foundSays: { en: 'Invented people with a known amount of each skill played these rules once. The number says how closely the counts followed that amount, where 1 would be perfect, and it takes 0.75. It shows that the rules work, and nothing about real people.', fr: 'Des personnes inventées, dont chaque compétence est connue, ont joué une fois selon ces règles. Le nombre dit à quel point les décomptes l’ont suivie : 1 serait parfait, et il faut 0,75. Cela montre que les règles fonctionnent, et rien des personnes réelles.' },
  skill: { en: 'Skill', fr: 'Compétence' },
  follows: { en: 'Followed at', fr: 'Suivi à' },
  people: { en: 'Invented people', fr: 'Personnes inventées' },
  enough: { en: 'Enough', fr: 'Suffisant' },
  open: { en: 'Not settled', fr: 'Pas tranché' },
  weak: { en: 'Too weak', fr: 'Trop faible' },
  not: { en: 'Not tried yet.', fr: 'Pas encore essayé.' },
  result: { en: 'Result', fr: 'Résultat' },
  try: { en: 'Try it yourself, here and now', fr: 'Essayez vous-même, ici et maintenant' },
  trySays: { en: 'Your browser invents 300 new people and lets them play this place. Everybody gets different ones, so the numbers move a little each time.', fr: 'Votre navigateur invente 300 nouvelles personnes et les fait jouer dans ce lieu. Chacun en reçoit d’autres, et les nombres bougent donc un peu à chaque essai.' },
  go: { en: 'Invent 300 people', fr: 'Inventer 300 personnes' },
  going: { en: '{n} of 300 have played.', fr: '{n} sur 300 ont joué.' },
  most: { en: 'Hits of the third with least of the skill', fr: 'Réussites du tiers qui en a le moins' },
  least: { en: 'Hits of the third with most of it', fr: 'Réussites du tiers qui en a le plus' },
  shows: { en: 'What a visit can show', fr: 'Ce qu’une visite peut montrer' },
  silent: { en: 'What it cannot show', fr: 'Ce qu’elle ne peut pas montrer' },
} satisfies Record<string, Text>

/** Everything one place counts, and whether its rules find what they look for. */
export function Places(): React.ReactElement {
  const words = useWords()
  const places = catalogue()
  const [open, setOpen] = useState<StationId>(places[0]?.station ?? 'cistern')
  const place = places.find((p) => p.station === open)
  const station = STATIONS[open]
  if (!place || !station) return <p>{words(T.not)}</p>
  const step = STEPS.find((s) => s.id === rungOf(place.station, place.edition))
  const from = (id: string): Text => {
    const c = calibrationOf(id)
    return trBoth(T[c.source], { n: bothWays((l) => number(c.n, 0, l)) })
  }
  const verdict = (v: string): Text => (v === 'fine' ? T.enough : v === 'act' ? T.weak : T.open)
  const found = recoveredAt(place.station, place.edition)
  return (
    <>
      <SelectField label={T.which} value={open} onChange={(v) => setOpen(places.find((p) => p.station === v)?.station ?? open)} choices={places.map((p) => ({ value: p.station, name: p.name }))} />
      <section className="j-part">
        <h2>{words(place.name)}</h2>
        {step && <p>{words(trBoth(T.stands, { step: step.name }))}</p>}
        <h3>{words(T.shows)}</h3>
        <p>{words(place.shows)}</p>
        <h3>{words(T.silent)}</h3>
        <p>{words(place.silent)}</p>
        <Table
          caption={T.counts}
          columns={[T.thing, T.when, T.skills, T.chance, T.numbers]}
          rows={station.observables.map((o) => ({
            key: o.id,
            cells: [words(o.name), words(o.counts), o.use === 'logged' ? words(T.logged) : Object.keys(o.loads).filter(isFacetId).map((f) => words(facet(f).name)).join(', '), two(o.guess), words(from(o.id))],
          }))}
        />
      </section>
      <section className="j-part">
        <h2>{words(T.found)}</h2>
        <p>{words(T.foundSays)}</p>
        <Table caption={T.found} columns={[T.skill, T.follows, T.people, T.result]} rows={found.map((r) => ({ key: r.skill, cells: [words(facet(r.skill).name), r.follows === null ? '' : two(r.follows), number(r.people), words(verdict(r.verdict))] }))} empty={T.not} />
      </section>
      <TryOut key={open} station={open} />
    </>
  )
}

function TryOut({ station }: { station: StationId }): React.ReactElement {
  const words = useWords()
  const [played, setPlayed] = useState<number | null>(null)
  const [tried, setTried] = useState<Tried[]>([])
  const go = (): void => {
    setPlayed(0)
    void tryOut(station, 300, setPlayed).then((rows) => {
      setTried(rows)
      setPlayed(null)
    })
  }
  const share = (v: number): string => two(v)
  return (
    <section className="j-part">
      <h2>{words(T.try)}</h2>
      <p>{words(T.trySays)}</p>
      <div>
        <Button label={T.go} onClick={go} disabled={played !== null} />
      </div>
      <p role="status">{played !== null && words(T.going).replace('{n}', String(played))}</p>
      {tried.length > 0 && <Table caption={T.try} columns={[T.thing, T.skill, T.most, T.least]} rows={tried.map((t) => ({ key: t.observable, cells: [words(t.name), words(facet(t.skill).name), share(t.low), share(t.high)] }))} />}
    </section>
  )
}
