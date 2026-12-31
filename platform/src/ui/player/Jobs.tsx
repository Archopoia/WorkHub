import { Empty } from '@/ui/kit/Empty'
import { Page } from '@/ui/kit/Page'

/** '/jobs': every open job in a plain list. */
export default function Jobs(): React.ReactElement {
  return (
    <Page title={{ en: 'Open jobs', fr: 'Offres d’emploi' }}>
      <Empty title={{ en: 'No job is open here yet', fr: 'Aucune offre n’est encore ouverte ici' }} says={{ en: 'A job appears as soon as a House opens one, or when you open the link of a job that somebody sent you.', fr: 'Une offre apparaît dès qu’une Maison en ouvre une, ou quand vous ouvrez le lien d’une offre qu’on vous a envoyé.' }} />
    </Page>
  )
}
