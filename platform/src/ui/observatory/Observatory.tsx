import { Page } from '@/ui/kit/Page'
import { Notice } from '@/ui/kit/Notice'
import { useWords } from '@/ui/kit/words'

/** '/observatory' and '/observatory/:part': what is known about how well any of this works. */
export default function Observatory(): React.ReactElement {
  const words = useWords()
  return (
    <Page title={{ en: 'The Observatory', fr: 'L’Observatoire' }} lead={{ en: 'Here we show how well the places do their work, and where they do not. Everybody may look and everybody may correct us.', fr: 'Ici, nous montrons ce que les lieux font bien, et ce qu’ils ne font pas. Tout le monde peut regarder, et tout le monde peut nous corriger.' }}>
      <Notice>
        <p>{words({ en: 'Nobody has yet compared what people do in these places with what they later do at work. Until somebody has, a count is a reason to ask a question, and nothing more.', fr: 'Personne n’a encore comparé ce que les gens font dans ces lieux avec ce qu’ils font ensuite au travail. D’ici là, un compte est une raison de poser une question, et rien de plus.' })}</p>
      </Notice>
    </Page>
  )
}
