import { STATIONS } from '@/stations'
import type { LabReport } from './report'
import { run, type Order, type Progress } from './run'

/**
 * The laboratory away from the page, so that nothing on screen ever waits for it. The page sends one
 * order, hears how far the run has come, and gets the report at the end. To stop a run, it ends the
 * worker.
 */

/** What the worker sends back: how far it has come, many times, and then the report, once. */
export type Answer = ({ kind: 'progress' } & Progress) | { kind: 'report'; report: LabReport }

/** A page cannot show more than a few steps a second, and every message costs it something. */
const PAUSE = 200

self.onmessage = (event: MessageEvent<Order>) => {
  const send = (answer: Answer): void => self.postMessage(answer)
  const trial = run(Object.values(STATIONS), event.data)
  let told = Number.NEGATIVE_INFINITY
  let step = trial.next()
  while (!step.done) {
    if (performance.now() - told > PAUSE) {
      told = performance.now()
      send({ kind: 'progress', ...step.value })
    }
    step = trial.next()
  }
  send({ kind: 'report', report: step.value })
}
