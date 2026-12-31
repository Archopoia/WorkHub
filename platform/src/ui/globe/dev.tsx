import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang, type Text } from '@/i18n/text'
import { drawAtlas } from '@/quests/atlas'
import '@/ui/base.css'
import { useLang, useText } from '@/ui/hooks'
import { Button } from '@/ui/kit/Button'
import { openJobs } from './dev-jobs'
import { Globe } from './Globe'

/**
 * A page to look at the globe with few and with many jobs: globe.html?jobs=14&focus=2&wake=5&width=360.
 * The places are the planned ones, so that quests can run everywhere.
 */
const T = {
  jobs: { en: 'Jobs: {n}', fr: 'Postes : {n}' },
  publish: { en: 'Publish one more', fr: 'Publier un poste de plus' },
  release: { en: 'Follow no job', fr: 'Ne suivre aucun poste' },
  language: { en: 'En français', fr: 'In English' },
} satisfies Record<string, Text>

function Bench(): React.ReactElement {
  const t = useText()
  const lang = useLang()
  const query = new URLSearchParams(location.search)
  const [n, setN] = useState(Number(query.get('jobs') ?? 14))
  const jobs = useMemo(() => openJobs(n), [n])
  const atlas = useMemo(() => drawAtlas(jobs.map(({ job }) => ({ id: job.id, needs: job.needs, stops: job.quest.stops }))), [jobs])
  const pick = (key: string): string | null => (query.has(key) ? (jobs[Number(query.get(key))]?.job.id ?? null) : null)
  const [focus, setFocus] = useState(() => pick('focus'))
  const [wake, setWake] = useState(() => pick('wake'))
  const width = query.get('width')
  const mine = useMemo(() => new Map(jobs.slice(0, 2).map(({ job }, i) => [job.id, 3 + i * 8])), [jobs])
  return (
    <main style={{ width: width ? `${width}px` : 'min(75rem, 100%)', margin: '0 auto' }}>
      <Globe atlas={atlas} jobs={jobs} focus={focus} onPick={setFocus} wake={wake} arrived={mine} />
      {!query.has('bare') && (
        <p style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', padding: 'var(--space-4) 0' }}>
          {[0, 1, 14, 200].map((k) => (
            <Button key={k} label={t(T.jobs, { n: k })} disabled={k === n} onClick={() => setN(k)} />
          ))}
          <Button
            label={T.publish}
            onClick={() => {
              const job = openJobs(n + 1).at(-1)?.job.id ?? null
              setN(n + 1)
              setFocus(job)
              setWake(job)
            }}
          />
          <Button label={T.release} disabled={focus === null} onClick={() => setFocus(null)} />
          <Button label={T.language} onClick={() => setLang(lang === 'en' ? 'fr' : 'en')} />
        </p>
      )}
    </main>
  )
}

const root = document.getElementById('root')
if (root) createRoot(root).render(<Bench />)
