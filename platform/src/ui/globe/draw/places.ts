import type { StationId } from '@/science/evidence'
import { aqueduct } from './places/aqueduct'
import { canyon } from './places/canyon'
import { caravan } from './places/caravan'
import { cistern } from './places/cistern'
import { crossing } from './places/crossing'
import { heliograph } from './places/heliograph'
import { herald } from './places/herald'
import { mast } from './places/mast'
import { oasis } from './places/oasis'
import { spans } from './places/spans'
import { storm } from './places/storm'
import { tales } from './places/tales'
import { treaty } from './places/treaty'
import { watch } from './places/watch'
import type { PlaceDrawing } from './places/kit'

/** The places as they look from above, after docs/places: each a small ruin of its own kind, one for each station that stands on the map. */
export const PLACE_DRAWINGS: Readonly<Partial<Record<StationId, PlaceDrawing>>> = { cistern, caravan, watch, aqueduct, treaty, storm, heliograph, mast, canyon, oasis, herald, crossing, tales, spans }
