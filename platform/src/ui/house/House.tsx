import { Empty } from '@/ui/kit/Empty'
import { Page } from '@/ui/kit/Page'

/** '/house' and '/house/:part': the rooms of a House that hires. */
export default function House(): React.ReactElement {
  return (
    <Page title={{ en: 'Your House', fr: 'Votre Maison' }}>
      <Empty title={{ en: 'No job is open in your House', fr: 'Aucune offre n’est ouverte dans votre Maison' }} says={{ en: 'A job begins with three sentences about an ordinary day. They are enough to choose what people will play.', fr: 'Une offre commence par trois phrases sur une journée ordinaire. Elles suffisent pour choisir ce que les gens vont jouer.' }} />
    </Page>
  )
}
