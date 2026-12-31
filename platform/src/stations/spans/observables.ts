import type { Observable } from '@/science/evidence'

/**
 * Both are decisions and no feats: there is no right answer, so chance has no share in them. The starting
 * difficulties rest on what is assumed about ordinary people: most go back after a fall, a little less often
 * when the last go brought nothing new, and about a third choose the harder of two ways that lead to the same end.
 */

/** After a fall two kinds of work lie equally near. One willow is a break, a second one is not. */
export const back: Observable = {
  id: 'spans.back',
  name: { en: 'Goes back after a fall', fr: 'Y retourne après une chute' },
  counts: { en: 'Goes back to the span after a fall, at the latest after a short break.', fr: 'Retourne à la travée après une chute, au plus tard après une courte pause.' },
  loads: { persistence: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0,
  // 1: the go before had got farther than any other; 2: it had not; 3: the span before stayed open, and a new one begins.
  start: { slope: 0.5, difficulty: [-5.4, -3.9, -2.1] },
  sources: ['ventura2013', 'galla2014', 'meindl2019', 'dicerbo2014', 'agarwal2017', 'mchugh2011'],
}

/** Two ways over the same crack, with the same gutters ready and the same path behind them. */
export const harder: Observable = {
  id: 'spans.harder',
  name: { en: 'Starts at the wide end', fr: 'Commence par le côté large' },
  counts: { en: 'Lays the first gutter where the gap is widest.', fr: 'Pose la première rigole là où l’écart est le plus grand.' },
  loads: { challenge: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0,
  // 2: straight after a span that stayed open.
  start: { slope: 0.5, difficulty: [1.4, 2] },
  sources: ['porter2020', 'rege2021', 'embrey2024'],
}

export const observables: readonly Observable[] = [back, harder]
