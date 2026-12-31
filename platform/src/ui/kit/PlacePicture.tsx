import type { StationId } from '@/science/evidence'
import { Landscape } from './landscape/Landscape'
import { useWords, type Words } from './words'
import './placepicture.css'

/* Pictures taken in the world itself. A place whose picture has not been taken yet gets a drawn one. */
const PICTURES = import.meta.glob<string>('../../assets/places/*.webp', { eager: true, query: '?url', import: 'default' })

/**
 * A picture of a place, three units wide and two high. The name of the place normally stands beside
 * it, so it is decoration; give a `label` where the picture has to speak for itself.
 */
export function PlacePicture({ station, label }: { station: StationId; label?: Words }): React.ReactElement {
  const words = useWords()
  const address = PICTURES[`../../assets/places/${station}.webp`]
  return (
    <span className="k-place">
      {address ? <img src={address} alt={label === undefined ? '' : words(label)} loading="lazy" decoding="async" /> : <Landscape seed={station} hour="noon" lush={0.35} label={label} />}
    </span>
  )
}
