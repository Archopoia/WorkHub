import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'

/** '/apply/:application': one application, from its notice to the answer. */
export default function Apply({ application }: { application: string }): React.ReactElement {
  return (
    <Page title={{ en: 'This application is not on this device', fr: 'Cette candidature n’est pas sur cet appareil' }} lead={{ en: `Applications stay on the device they were made on. ${application} is not one of those kept here.`, fr: `Une candidature reste sur l’appareil où elle a été faite. ${application} ne fait pas partie de celles gardées ici.` }}>
      <div>
        <Button label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
      </div>
    </Page>
  )
}
