import { useEffect } from 'react'
import { useStore } from 'zustand'
import { boardStore } from '@/store/board'
import { journeyStore } from '@/store/journey'
import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'
import { useWords } from '@/ui/kit/words'
import { OfferPage } from './OfferPage'

/** '/job/:id': one job, what it needs and what its House promises. */
export default function Job({ id }: { id: string }): React.ReactElement {
  const words = useWords()
  const { open, ready } = useStore(boardStore)
  // A job that has closed can still be read by whoever applied for it.
  const mine = useStore(journeyStore, (s) => s.journey?.candidacies.find((c) => c.job.id === id))
  useEffect(() => void boardStore.load(), [])
  const offer = open.find((o) => o.job.id === id) ?? mine
  if (offer) return <OfferPage offer={offer} />
  if (!ready) return <p role="status">{words({ en: 'One moment.', fr: 'Un instant.' })}</p>
  return (
    <Page title={{ en: 'This job is not here', fr: 'Cette offre n’est pas ici' }} lead={{ en: 'It may have closed, or it has not been opened on this device. Open the link the House sent you, and it will be here.', fr: 'Elle est peut-être close, ou n’a pas été ouverte sur cet appareil. Ouvrez le lien envoyé par la Maison, et elle sera ici.' }}>
      <div>
        <Button label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
      </div>
    </Page>
  )
}
