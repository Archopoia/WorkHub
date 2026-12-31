import { declareObservables } from '@/science/calibration'
import type { StationId } from '@/science/evidence'
import { cistern } from './cistern'
import type { Station } from './contract'

/** Every place that can be part of a quest. */
export const STATIONS = { cistern } as unknown as Record<StationId, Station>

export function station(id: StationId): Station {
  const s = STATIONS[id]
  if (!s) throw new Error(`no such station: ${id}`)
  return s
}

for (const s of Object.values(STATIONS)) declareObservables(s.observables)
