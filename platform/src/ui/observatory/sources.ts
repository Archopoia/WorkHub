import { z } from 'zod'

const Raw = z.object({
  id: z.string(),
  authors: z.string().nullish(),
  year: z.union([z.number(), z.string()]).nullish(),
  title: z.string(),
  venue: z.string().nullish(),
  doi: z.string().nullish(),
  url: z.string().nullish(),
  finding: z.string().nullish(),
  constructs: z.array(z.string()),
  status: z.enum(['confirmed', 'corrected', 'record-only', 'not-checked']),
})

export interface Source {
  id: string
  authors: string
  year: string | null
  title: string
  venue: string
  finding: string
  status: z.infer<typeof Raw>['status']
  link: string | null
  /** Everything one may search for, in small letters. */
  search: string
}

/** The list of sources is long, so it is fetched only when somebody opens it. */
export async function loadSources(): Promise<Source[]> {
  const list = z.array(Raw).parse((await import('../../../docs/science/references.json')).default)
  return list.map((r) => {
    const [authors, venue, finding] = [r.authors ?? '', r.venue ?? '', r.finding ?? '']
    const link = r.doi ? `https://doi.org/${r.doi}` : r.url?.startsWith('https://') ? r.url : null
    return { id: r.id, authors, year: r.year ? String(r.year) : null, title: r.title, venue, finding, status: r.status, link, search: [authors, r.year, r.title, venue, finding, ...r.constructs].join(' ').toLowerCase() }
  })
}
