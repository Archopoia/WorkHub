import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'

/** '/q/:code': a job that travels inside its own link. */
export default function JobLink({ code }: { code: string }): React.ReactElement {
  return (
    <Page title={{ en: 'This link carries a job', fr: 'Ce lien contient une offre' }} lead={{ en: `It holds ${code.length} signs, and this copy of WorkHub cannot read them.`, fr: `Il contient ${code.length} signes, et cette copie de WorkHub ne sait pas les lire.` }}>
      <div>
        <Button label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
      </div>
    </Page>
  )
}
