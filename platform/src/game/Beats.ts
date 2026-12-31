interface Beat {
  /** Seconds until it begins, then how far it has run. */
  wait: number
  t: number
  over: boolean
  readonly lasts: number
  readonly step: (u: number) => void
}

/**
 * What follows what among the things of a place: the heron bows, then the channel fills, then the frogs
 * spit. Driven by the fixed clock, so it falls out the same on every machine and at any speed.
 */
export class Beats {
  private list: Beat[] = []

  /** Something happens once, so many seconds from now. */
  after(seconds: number, run: () => void): void {
    this.list.push({ wait: seconds, t: 0, over: false, lasts: 0, step: run })
  }

  /** Something moves from 0 to 1 within so many seconds, once a delay has passed. */
  over(seconds: number, step: (u: number) => void, delay = 0): void {
    this.list.push({ wait: delay, t: 0, over: false, lasts: seconds, step })
  }

  /** Nothing is waiting or moving. Never true within a step: that one is still under way. */
  get rest(): boolean {
    return this.list.length === 0
  }

  tick(dt: number): void {
    // Whatever a step sets going begins with the next tick.
    const due = this.list.length
    for (let i = 0; i < due; i++) {
      const b = this.list[i] as Beat
      let time = dt
      if (b.wait > 0) {
        b.wait -= dt
        if (b.wait > 1e-9) continue
        time = -b.wait
      }
      b.t += time
      const u = b.lasts === 0 ? 1 : Math.min(1, b.t / b.lasts)
      b.step(u)
      b.over = u === 1
    }
    if (due > 0) this.list = this.list.filter((b) => !b.over)
  }
}
