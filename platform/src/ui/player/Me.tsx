import { Empty } from '@/ui/kit/Empty'
import { Page } from '@/ui/kit/Page'

/** '/me' and '/me/:part': what belongs to the person who plays. */
export default function Me(): React.ReactElement {
  return (
    <Page title={{ en: 'What is yours', fr: 'Ce qui est à vous' }}>
      <Empty title={{ en: 'You have not visited a place yet', fr: 'Vous n’avez encore visité aucun lieu' }} says={{ en: 'What you do in the places is written down here, for you first. It stays on this device until you send it.', fr: 'Ce que vous faites dans les lieux s’écrit ici, pour vous d’abord. Cela reste sur cet appareil tant que vous ne l’envoyez pas.' }} />
    </Page>
  )
}
