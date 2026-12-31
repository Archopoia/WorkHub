import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'

/** '/job/:id': one job, what it needs and what its House promises. */
export default function Job({ id }: { id: string }): React.ReactElement {
  return (
    <Page title={{ en: 'This job is not on this device', fr: 'Cette offre n’est pas sur cet appareil' }} lead={{ en: `No open job has the name ${id}. Open the link the House sent you, and it will be here.`, fr: `Aucune offre ouverte ne porte le nom ${id}. Ouvrez le lien envoyé par la Maison, et elle sera ici.` }}>
      <div>
        <Button label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
      </div>
    </Page>
  )
}
