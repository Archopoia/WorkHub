import calibration from '@/data/calibration.json'
import { calibrate, declareObservables, type Calibration } from '@/science/calibration'
import type { StationId } from '@/science/evidence'
import { baseline } from './baseline'
import { cistern } from './cistern'
import { watch } from './watch'
import { aqueduct } from './aqueduct'
import { storm } from './storm'
import { heliograph } from './heliograph'
import { mast } from './mast'
import { canyon } from './canyon'
import { oasis } from './oasis'
import { herald } from './herald'
import { spans } from './spans'
import { tales } from './tales'
import type { Station } from './contract'

/** Every place that can be part of a quest. */
export const STATIONS = { baseline, cistern, watch, aqueduct, storm, heliograph, mast, canyon, oasis, herald, spans, tales } as unknown as Record<StationId, Station>

export function station(id: StationId): Station {
  const s = STATIONS[id]
  if (!s) throw new Error(`no such station: ${id}`)
  return s
}

for (const s of Object.values(STATIONS)) declareObservables(s.observables)
// What invented people taught us about difficulty takes the place of the first guesses (tools/calibrate.ts), until people do better.
calibrate(calibration as Calibration[])
