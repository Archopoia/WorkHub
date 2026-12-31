import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'

/** '/house/job/:id/:application': one application, read by one person. */
export default function ReadApplication({ id, application }: { id: string; application: string }): React.ReactElement {
  return (
    <Page title={{ en: 'This application is not in your House', fr: 'Cette candidature n’est pas dans votre Maison' }} lead={{ en: `${application} has not arrived on this device.`, fr: `${application} n’est pas arrivée sur cet appareil.` }}>
      <div>
        <Button label={{ en: 'Back to the job', fr: 'Revenir à l’offre' }} to={href('/house/job/:id', { id })} />
      </div>
    </Page>
  )
}
