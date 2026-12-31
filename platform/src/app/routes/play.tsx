import { lazy, Suspense, type ComponentType } from 'react'
import { href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'
import { Landscape } from '@/ui/kit/landscape/Landscape'
import { Frame } from '@/ui/shell/Frame'

/*
 * The world is a file of its own, and it is the only place of the platform that brings three.js along.
 * Looking for it by pattern keeps this page honest while the file is not there: the door then says so.
 */
const [open] = Object.values(import.meta.glob<{ default: ComponentType }>('../../ui/play/World.tsx'))
const World = open ? lazy(open) : null

/** '/play': the world itself, or its closed door as long as no world has been built into this copy. */
export default function Play(): React.ReactElement {
  if (!World) return <Closed />
  return (
    <Suspense fallback={<Closed />}>
      <World />
    </Suspense>
  )
}

function Closed(): React.ReactElement {
  return (
    <Frame>
      <Page title={{ en: 'The world opens here', fr: 'Le monde s’ouvre ici' }} lead={{ en: 'Every place in it can also be crossed on a plain page, starting from a job.', fr: 'Chaque lieu peut aussi se traverser sur une simple page, à partir d’une offre.' }} picture={<Landscape seed="/play" hour="dusk" lush={0.5} />}>
        <div>
          <Button main label={{ en: 'See the open jobs', fr: 'Voir les offres d’emploi' }} to={href('/jobs')} />
        </div>
      </Page>
    </Frame>
  )
}
