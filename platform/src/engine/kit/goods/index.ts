import { bedFrame, carpet, mattress } from './bedding'
import { parasol, umbrella } from './canopy'
import { blanket, chamberPot, loaf, palmFan, pillow, ragCamel, waterJar } from './comforts'
import type { Thing } from './thing'
import { garment, GARMENTS } from './washing'
import { burntPot, cockerel, crab, holedStone, leakyBucket, oldFish, seal, thornBranch } from './troubles'

export { bedFrame, carpet, mattress, type Carpet } from './bedding'
export { parasol, umbrella, type Shade, type UmbrellaPose } from './canopy'
export { blanket, chamberPot, loaf, palmFan, pillow, ragCamel, waterJar } from './comforts'
export { hold, hung, sized, type InHand, type Stance, type Thing, type Way } from './thing'
export { burntPot, cockerel, crab, holedStone, leakyBucket, oldFish, seal, thornBranch } from './troubles'

export { dress, garment, GARMENTS, type Garment, type GarmentName, type Worn } from './washing'

const spoiled = { spoiled: true }

/** Every thing of the store by its name, shelf by shelf, as it comes without options. */
export const SHELVES: Record<string, Record<string, () => Thing>> = {
  troubles: { thornBranch, crab, oldFish, leakyBucket, holedStone, cockerel, seal, burntPot },
  comforts: { pillow, blanket, waterJar, parasol, palmFan, chamberPot, ragCamel, loaf },
  spoiled: {
    'pillow:spoiled': () => pillow(spoiled),
    'blanket:spoiled': () => blanket(spoiled),
    'waterJar:spoiled': () => waterJar(spoiled),
    'parasol:spoiled': () => parasol(spoiled),
    'palmFan:spoiled': () => palmFan(spoiled),
    'chamberPot:spoiled': () => chamberPot(spoiled),
    'ragCamel:spoiled': () => ragCamel(spoiled),
    'loaf:spoiled': () => loaf(spoiled),
  },
  bedding: { bedFrame, mattress, carpet, umbrella, 'umbrella:raised': () => umbrella({ pose: 'raised' }), 'umbrella:furled': () => umbrella({ pose: 'furled' }) },
  washing: Object.fromEntries(GARMENTS.map((name, i) => [name, () => garment(name, { phase: i * 1.3, pegged: true })])),
}
