/** Raised inside a scene when the player walks away for good; never shown. */
export class SceneLeft extends Error {
  constructor() {
    super('scene left')
    this.name = 'SceneLeft'
  }
}

export function isSceneLeft(e: unknown): boolean {
  return e instanceof SceneLeft
}

interface Alarm {
  left: number
  ring: () => void
}

/**
 * World time for stories: waits, conditions and cancellation.
 * Nothing here looks at the wall clock, so a scene plays the same on any machine
 * and can be run faster than life by tests.
 */
export class Clockwork {
  /** Seconds of world time. */
  time = 0
  private readonly alarms: Alarm[] = []
  private readonly watches: Array<{ test: () => boolean; ring: () => void }> = []

  tick(dt: number): void {
    this.time += dt
    for (let i = this.alarms.length - 1; i >= 0; i--) {
      const a = this.alarms[i] as Alarm
      a.left -= dt
      if (a.left <= 1e-9) {
        this.alarms.splice(i, 1)
        a.ring()
      }
    }
    for (let i = this.watches.length - 1; i >= 0; i--) {
      const w = this.watches[i]
      if (w?.test()) {
        this.watches.splice(i, 1)
        w.ring()
      }
    }
  }

  wait(seconds: number, signal?: AbortSignal): Promise<void> {
    return this.until0(signal, (resolve) => {
      const alarm: Alarm = { left: seconds, ring: resolve }
      this.alarms.push(alarm)
      return () => drop(this.alarms, alarm)
    })
  }

  until(test: () => boolean, signal?: AbortSignal): Promise<void> {
    if (test()) return signal?.aborted ? Promise.reject(new SceneLeft()) : Promise.resolve()
    return this.until0(signal, (resolve) => {
      const watch = { test, ring: resolve }
      this.watches.push(watch)
      return () => drop(this.watches, watch)
    })
  }

  private until0(signal: AbortSignal | undefined, start: (resolve: () => void) => () => void): Promise<void> {
    return pending<void>(signal, (resolve) => start(() => resolve()))
  }
}

function drop<T>(list: T[], item: T): void {
  const i = list.indexOf(item)
  if (i >= 0) list.splice(i, 1)
}

/** A promise that gives up, and cleans up, when the scene is left. */
export function pending<T>(signal: AbortSignal | undefined, start: (resolve: (value: T) => void) => () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new SceneLeft())
      return
    }
    let undo: () => void = () => {}
    const leave = (): void => {
      undo()
      reject(new SceneLeft())
    }
    undo = start((value) => {
      signal?.removeEventListener('abort', leave)
      undo()
      resolve(value)
    })
    signal?.addEventListener('abort', leave, { once: true })
  })
}
