import { drawLetter, type Panel as Picture } from '@/journey/letter'
import type { Candidacy } from '@/journey/model'
import { Caption } from '@/ui/kit/Caption'
import { Landscape } from '@/ui/kit/landscape/Landscape'
import { Panel } from '@/ui/kit/Panel'
import { PlacePicture } from '@/ui/kit/PlacePicture'
import { useWords } from '@/ui/kit/words'

const LIGHT = { departure: 'dawn', way: 'noon', place: 'noon', night: 'night', water: 'dusk', arrival: 'dusk' } as const satisfies Record<Picture['scene'], React.ComponentProps<typeof Landscape>['hour']>
const GREEN = { departure: 0.1, way: 0, place: 0.3, night: 0.3, water: 0.7, arrival: 0.9 } as const satisfies Record<Picture['scene'], number>

/** The comic page that the scribe draws of a road once it has been travelled. A souvenir; no House is sent it. */
export function LetterView({ candidacy }: { candidacy: Candidacy }): React.ReactElement {
  const words = useWords()
  const { title, panels } = drawLetter(candidacy)
  return (
    <section className="j-part">
      <h2>{words(title)}</h2>
      <div className="j-panels">
        {panels.map((panel, i) => (
          <Panel key={i} picture={panel.station ? <PlacePicture station={panel.station} label={panel.seen} /> : <Landscape seed={`${candidacy.id}/${i}`} hour={LIGHT[panel.scene]} lush={GREEN[panel.scene]} label={panel.seen} />}>
            <Caption who={panel.where}>{panel.caption}</Caption>
          </Panel>
        ))}
      </div>
    </section>
  )
}
