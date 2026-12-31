import type { Text } from '@/i18n/text'
import { href, useHere } from '@/ui/kit/address'
import { Page } from '@/ui/kit/Page'
import { Parts } from '@/ui/kit/Tabs'
import { Data } from './Data'
import { Library } from './Library'
import { Overview } from './Overview'
import { Places } from './Places'
import { Questions } from './Questions'
import '@/ui/job/job.css'
import './observatory.css'

const T = {
  title: { en: 'The Observatory', fr: 'L’Observatoire' },
  lead: { en: 'What we know about how well the places work, what we do not know, and how to find out whether we are wrong.', fr: 'Ce que nous savons du fonctionnement des lieux, ce que nous ignorons, et comment vérifier si nous avons tort.' },
  parts: { en: 'Rooms of the Observatory', fr: 'Pièces de l’Observatoire' },
} satisfies Record<string, Text>

const ROOMS = [
  { id: 'overview', to: href('/observatory'), name: { en: 'What is known', fr: 'Ce que l’on sait' }, Room: Overview },
  { id: 'places', to: href('/observatory/:part', { part: 'places' }), name: { en: 'Places', fr: 'Lieux' }, Room: Places },
  { id: 'questions', to: href('/observatory/:part', { part: 'questions' }), name: { en: 'Questions', fr: 'Questions' }, Room: Questions },
  { id: 'library', to: href('/observatory/:part', { part: 'library' }), name: { en: 'Library', fr: 'Bibliothèque' }, Room: Library },
  { id: 'data', to: href('/observatory/:part', { part: 'data' }), name: { en: 'Data and method', fr: 'Données et méthode' }, Room: Data },
] as const

/** '/observatory' and '/observatory/:part': what is known about how well any of this works. */
export default function Observatory(): React.ReactElement {
  const { params } = useHere()
  const { Room } = ROOMS.find((r) => r.id === params.part) ?? ROOMS[0]
  return (
    <Page title={T.title} lead={T.lead}>
      <Parts label={T.parts} parts={ROOMS.map(({ name, to }) => ({ name, to }))} />
      <Room />
    </Page>
  )
}
