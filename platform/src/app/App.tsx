import { Component, Suspense, type ComponentType, type ReactNode } from 'react'
import type { Text } from '@/i18n/text'
import { href, useHere } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'
import { useWords } from '@/ui/kit/words'
import { Frame } from '@/ui/shell/Frame'
import { PAGES } from './pages'
import './app.css'

/** Two addresses fill the whole window and bring their own way out; everything else stands in the frame. */
const WHOLE_WINDOW = new Set(['/', '/play'])

/** Finds the page for the address and keeps a page that breaks from taking the others with it. */
export function App(): React.ReactElement {
  const { address, params, path } = useHere()
  // The table in pages.ts ties every page to the names in its address, and readAddress fills exactly those.
  const Found = address ? (PAGES[address] as ComponentType<Readonly<Record<string, string>>>) : Nowhere
  const page = (
    <Guard key={path}>
      <Suspense fallback={<Waiting />}>
        <Found {...params} />
      </Suspense>
    </Guard>
  )
  return address && WHOLE_WINDOW.has(address) ? page : <Frame>{page}</Frame>
}

/** Nothing for the first moment, then a word. Most pages are there before anybody could read it. */
function Waiting(): React.ReactElement {
  const words = useWords()
  return (
    <p className="a-waiting" role="status">
      {words({ en: 'The page is on its way.', fr: 'La page arrive.' })}
    </p>
  )
}

function Nowhere(): React.ReactElement {
  return (
    <Page title={{ en: 'There is no page here', fr: 'Il n’y a pas de page ici' }} lead={{ en: 'The link may be cut short, or the page has gone. If somebody sent you a job, ask them for the whole link.', fr: 'Le lien est peut-être incomplet, ou la page n’existe plus. Si quelqu’un vous a envoyé une offre, demandez-lui le lien entier.' }}>
      <div>
        <Button main label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
      </div>
    </Page>
  )
}

/** Shown when a page cannot be loaded or breaks. What somebody has done so far is kept on their device and is not touched by it. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }

  static getDerivedStateFromError(): { broken: boolean } {
    return { broken: true }
  }

  override render(): ReactNode {
    return this.state.broken ? <Broken /> : this.props.children
  }
}

const BROKEN: Record<'title' | 'lead' | 'again', Text> = {
  title: { en: 'This page did not open', fr: 'Cette page ne s’est pas ouverte' },
  lead: { en: 'The mistake is ours, or the connection was lost. What you have done is kept on this device.', fr: 'L’erreur vient de nous, ou la connexion s’est coupée. Ce que vous avez fait est gardé sur cet appareil.' },
  again: { en: 'Open it again', fr: 'La rouvrir' },
}

function Broken(): React.ReactElement {
  return (
    <Page title={BROKEN.title} lead={BROKEN.lead}>
      <div>
        <Button main label={BROKEN.again} onClick={() => window.location.reload()} />
      </div>
    </Page>
  )
}
