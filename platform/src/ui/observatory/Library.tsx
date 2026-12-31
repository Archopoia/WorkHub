import { useEffect, useMemo, useState } from 'react'
import { number } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { Button } from '@/ui/kit/Button'
import { SelectField, TextField } from '@/ui/kit/Field'
import { useWords } from '@/ui/kit/words'
import { loadSources, type Source } from './sources'

const T = {
  title: { en: 'What we read', fr: 'Ce que nous avons lu' },
  says: { en: 'Studies, laws and tools behind the choices made here. Each one was looked up again after it was first cited, and we say what came of that.', fr: 'Études, lois et outils derrière les choix faits ici. Chaque référence a été recherchée une deuxième fois après avoir été citée, et nous disons ce qu’il en est ressorti.' },
  english: { en: 'Findings are noted in English.', fr: 'Les résultats sont notés en anglais.' },
  find: { en: 'Find an author, a subject or a word', fr: 'Chercher un auteur, un sujet ou un mot' },
  status: { en: 'What came of the second look', fr: 'Résultat de la deuxième vérification' },
  all: { en: 'All', fr: 'Toutes' },
  confirmed: { en: 'Confirmed', fr: 'Confirmée' },
  corrected: { en: 'Corrected', fr: 'Corrigée' },
  'record-only': { en: 'It exists, the finding could not be read', fr: 'Elle existe, le résultat n’a pas pu être lu' },
  'not-checked': { en: 'Not looked up a second time', fr: 'Pas vérifiée une deuxième fois' },
  found: { en: '{n} found', fr: '{n} trouvées' },
  more: { en: 'Show more', fr: 'En montrer davantage' },
  loading: { en: 'Fetching the shelves.', fr: 'Nous apportons les rayonnages.' },
  source: { en: 'Go to the source', fr: 'Aller à la source' },
} satisfies Record<string, Text>

const STATUSES = ['confirmed', 'corrected', 'record-only', 'not-checked'] as const
const PAGE = 25

/** Every source, searchable, with what a second look found. */
export function Library(): React.ReactElement {
  const words = useWords()
  const [sources, setSources] = useState<readonly Source[] | null>(null)
  const [asked, setAsked] = useState('')
  const [status, setStatus] = useState<'all' | Source['status']>('all')
  const [shown, setShown] = useState(PAGE)
  useEffect(() => {
    let here = true
    void loadSources().then((list) => here && setSources(list))
    return () => {
      here = false
    }
  }, [])
  const found = useMemo(() => {
    const wanted = asked.toLowerCase().split(/\s+/).filter(Boolean)
    return (sources ?? []).filter((s) => (status === 'all' || s.status === status) && wanted.every((w) => s.search.includes(w)))
  }, [sources, asked, status])
  return (
    <section className="j-part">
      <h2>{words(T.title)}</h2>
      <p>{words(T.says)} {words(T.english)}</p>
      <TextField label={T.find} kind="search" value={asked} onChange={(v) => (setAsked(v), setShown(PAGE))} />
      <SelectField label={T.status} value={status} onChange={(v) => setStatus(STATUSES.find((s) => s === v) ?? 'all')} choices={[{ value: 'all', name: T.all }, ...STATUSES.map((s) => ({ value: s, name: T[s] }))]} />
      <p role="status">{sources === null ? words(T.loading) : words(T.found).replace('{n}', number(found.length))}</p>
      <ul className="o-shelf">
        {found.slice(0, shown).map((s) => (
          <li key={s.id}>
            <h3 lang="en">{s.title}</h3>
            <p lang="en">
              {s.authors} ({s.year ?? 'n.d.'}). {s.venue}
            </p>
            <p lang="en">{s.finding}</p>
            <p>
              {words(T[s.status])}
              {s.link && (
                <>
                  {'. '}
                  <a href={s.link} rel="noreferrer">
                    {words(T.source)}
                  </a>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
      {found.length > shown && <Button label={T.more} onClick={() => setShown(shown + PAGE)} />}
    </section>
  )
}
