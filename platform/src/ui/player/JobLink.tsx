import { useEffect, useMemo } from 'react'
import type { Text } from '@/i18n/text'
import { trBoth } from '@/i18n/text'
import { closed } from '@/journey/ledger'
import { Refusal } from '@/journey/refusal'
import { readJobCode } from '@/net/links'
import { boardStore } from '@/store/board'
import type { Offer } from '@/store/examples'
import { sought } from '@/store/sought'
import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'
import { OfferPage } from './OfferPage'

const T = {
  cannot: { en: 'This link does not open', fr: 'Ce lien ne s’ouvre pas' },
  from: {
    en: 'This job came by link. A link does not prove who made it. If you do not know {house}, find its telephone number yourself and ask before you write anything personal.',
    fr: 'Cette offre est arrivée par un lien. Un lien ne prouve pas qui l’a fait. Si vous ne connaissez pas {house}, cherchez vous-même son numéro et demandez avant d’écrire quoi que ce soit de personnel.',
  },
} satisfies Record<string, Text>

const drawsWorlds = (): boolean => document.createElement('canvas').getContext('webgl2') !== null

function open(code: string): { offer: Offer } | { why: Text } {
  try {
    return { offer: readJobCode(code) }
  } catch (error) {
    if (error instanceof Refusal) return { why: error.text }
    throw error
  }
}

/** '/q/:code': a job that travels inside its own link. */
export default function JobLink({ code }: { code: string }): React.ReactElement {
  const read = useMemo(() => open(code), [code])
  useEffect(() => {
    if (!('offer' in read) || closed(read.offer.job, new Date().toISOString())) return
    void boardStore.add(read.offer).then(() => {
      sought.set(read.offer.job.id)
      // The job is told in the world, by somebody who stands for its House.
      if (drawsWorlds()) window.location.replace(href('/play'))
    })
  }, [read])
  if ('offer' in read) return <OfferPage offer={read.offer} above={trBoth(T.from, { house: read.offer.house.name })} />
  return (
    <Page title={T.cannot} lead={read.why}>
      <div>
        <Button label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
      </div>
    </Page>
  )
}
