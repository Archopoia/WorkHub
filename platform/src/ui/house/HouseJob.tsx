import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'

/** '/house/job/:id': one job on the House's side, with everybody who applied. */
export default function HouseJob({ id }: { id: string }): React.ReactElement {
  return (
    <Page title={{ en: 'This job is not in your House', fr: 'Cette offre n’est pas dans votre Maison' }} lead={{ en: `No job named ${id} is kept on this device.`, fr: `Aucune offre du nom de ${id} n’est gardée sur cet appareil.` }}>
      <div>
        <Button label={{ en: 'Back to your House', fr: 'Revenir à votre Maison' }} to={href('/house')} />
      </div>
    </Page>
  )
}
