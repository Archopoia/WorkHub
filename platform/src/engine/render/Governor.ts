import type * as THREE from 'three'

/**
 * What one level of drawing quality means. A level changes how finely the world is drawn, never what is in it:
 * whatever can be used, stands in the way or tells something looks the same at every level.
 */
export interface Quality {
  /** Share of the pixels along one side of the picture. */
  readonly scale: number
  /** Texels along one side of a shadow map, how far shadows reach in metres, and after how many pictures the far ones are drawn anew. */
  readonly shadow: number
  readonly reach: number
  readonly every: number
  /** Cells along one side of every ring of the ground. */
  readonly ground: number
  /** Share of the plants and stones that are there only to be looked at. */
  readonly plants: number
}

/** From the best picture to the cheapest. */
export const QUALITIES: readonly Quality[] = [
  { scale: 1, shadow: 2048, reach: 260, every: 2, ground: 96, plants: 1 },
  { scale: 0.85, shadow: 2048, reach: 260, every: 2, ground: 96, plants: 0.85 },
  { scale: 0.7, shadow: 1024, reach: 140, every: 3, ground: 64, plants: 0.65 },
  { scale: 0.55, shadow: 1024, reach: 90, every: 3, ground: 64, plants: 0.45 },
]

/** How the picture is drawn: with which quality, and whether only every second beat of the screen shows a new one. */
export interface Pace {
  readonly level: number
  readonly half: boolean
}

/** Longest time between two pictures that still counts as 60, and as an even 30 a second, milliseconds: between two and three beats of a common screen. */
const FULL = 18.5
const HALF = 41.5
/** Some screens beat more slowly than 60 times a second. That is so when even the slowest level takes hardly longer than the quickest, and both less than this. */
const SLUGGISH = { ms: 28, alike: 1.15 }
/** Pictures judged together, and the share of them that has to come in time. */
const WINDOW = 45
const SHARE = 0.8
/** A longer gap is a sleeping tab or something being loaded, and says nothing about drawing, unless there are so many on end. */
const HITCH = { ms: 250, most: 4 }
/** Time left out of account after a hitch, and after a change, when new sizes settle. */
const SETTLE = { hitch: 1500, change: 600 }
/** A level that has kept its pace for so long is trusted, and remembered for the next visit. */
const SURE = 4000
/** Waiting time before a better picture is tried: it doubles with every failure. */
const PATIENCE = { first: 8000, most: 300_000 }
/** After so long at half pace the full one is tried again: perhaps the machine was only saving its battery. Doubles every time. */
const RETRY = 120_000
/** Least time between two pictures: on screens with 120 beats a second and more, every second or third beat is plenty. */
const LEAST = { full: 9.5, half: 25.8 }
/** Pictures the usual pace is taken from. */
const MEMORY = 240

/**
 * Chooses the drawing quality from the pace of the pictures alone. Browsers lock drawing to the screen, so a
 * picture lasts one, two or three beats and never tells how much time was left: headroom is only found by trying.
 * The rule: the best picture that keeps 60 a second; when none does, the best picture that keeps an even 30.
 */
export class Governor implements Pace {
  level = 0
  half = false
  /** Slowest usual picture of every level at full pace, milliseconds; NaN where it is not known. */
  private readonly seen: number[]
  private readonly window: number[] = []
  /** Times between the last pictures, milliseconds; the oldest is overwritten first. */
  private readonly gaps: number[] = []
  private drawn = 0
  private full = FULL
  private hitches = 0
  private since = 0
  private hold = SETTLE.hitch
  private calm = 0
  private age = 0
  private patience = PATIENCE.first
  private retry = RETRY
  /** Level to go back to when a trial fails. */
  private trial: number | null = null
  private kept = true
  private holders = 0
  /** Times on end that the cheapest picture came too late. */
  private strikes = 0

  constructor(
    private readonly levels: number,
    /** Puts a level into effect. */
    private readonly apply: (pace: Pace) => void,
    /** Told once a level has proven itself. */
    private readonly keep: (pace: Pace) => void = () => {},
  ) {
    this.seen = Array.from({ length: levels }, () => Number.NaN)
  }

  /** Sets a level from outside; the governor goes on from there. */
  begin({ level, half }: Pace): void {
    this.trial = null
    this.go(Math.min(Math.max(0, level), this.levels - 1), half)
  }

  /** Median time between two pictures of late, seconds. */
  get pace(): number {
    const sorted = [...this.gaps].sort((a, b) => a - b)
    return (sorted[sorted.length >> 1] ?? 1000 / 60) / 1000
  }

  /** Something is being timed: nothing about the picture changes until the returned function is called. */
  steady(): () => void {
    // A trial whose outcome nobody knows yet is no ground to stand on.
    if (this.trial !== null) {
      const level = this.trial
      this.trial = null
      this.go(level, this.half)
    }
    this.holders++
    let held = true
    return () => {
      if (held) this.holders--
      held = false
    }
  }

  /** One beat of the screen, `ms` after the last one. Says whether it should show a new picture. */
  beat(ms: number): boolean {
    this.since += ms
    if (this.since < (this.half ? LEAST.half : LEAST.full)) return false
    this.judge(this.since)
    this.since = 0
    return true
  }

  private judge(ms: number): void {
    this.hitches = ms > HITCH.ms ? this.hitches + 1 : 0
    if (this.hitches > 0) {
      this.window.length = 0
      if (this.hitches <= HITCH.most) {
        this.hold = SETTLE.hitch
        return
      }
      // Pictures that come so slowly need no second look.
      for (let i = 1; i < WINDOW; i++) this.window.push(ms)
    }
    this.gaps[this.drawn++ % MEMORY] = ms
    if (this.hold > 0) {
      this.hold -= ms
      return
    }
    this.age += ms
    this.calm += ms
    if (this.holders > 0) {
      this.window.length = 0
      return
    }
    this.window.push(ms)
    if (this.window.length < WINDOW) return
    const usual = this.window.sort((a, b) => a - b)[Math.floor(WINDOW * SHARE)] as number
    this.window.length = 0
    if (this.half) {
      this.atHalf(usual)
      return
    }
    this.seen[this.level] = usual
    if (usual <= this.full) this.rest()
    else this.miss()
  }

  /** The level does not keep 60. */
  private miss(): void {
    if (this.trial !== null) {
      this.back()
      return
    }
    for (let level = this.level + 1; level < this.levels; level++) {
      if ((this.seen[level] as number) > this.full) continue
      this.go(level, false)
      return
    }
    const known = this.seen.filter((ms) => !Number.isNaN(ms))
    const least = Math.min(...known)
    if (known.length > 1 && least < SLUGGISH.ms && Math.max(...known) < least * SLUGGISH.alike) {
      this.full = least * SLUGGISH.alike
      this.go(0, false)
      return
    }
    if (++this.strikes < 2) return
    // Nothing keeps 60: the machine is slow, or it holds the pace down on purpose to save its battery.
    const best = this.seen.findIndex((ms) => ms <= HALF)
    this.age = 0
    this.go(best < 0 ? this.levels - 1 : best, true)
  }

  private atHalf(usual: number): void {
    if (usual > HALF) {
      if (this.trial !== null) this.back()
      else if (this.level < this.levels - 1) this.go(this.level + 1, true)
    } else if (this.age > this.retry) {
      this.retry *= 2
      this.trial = null
      this.seen.fill(Number.NaN)
      this.go(this.level, false)
    } else this.rest()
  }

  /** The level keeps its pace: after a while a better one is tried. */
  private rest(): void {
    this.strikes = 0
    if (this.calm > SURE) {
      if (this.trial !== null) this.patience = PATIENCE.first
      this.trial = null
      if (!this.kept) this.keep(this)
      this.kept = true
    }
    if (this.trial !== null || this.level === 0 || this.calm < this.patience) return
    this.trial = this.level
    this.go(this.level - 1, this.half)
  }

  private back(): void {
    const level = this.trial ?? this.level
    this.trial = null
    this.patience = Math.min(PATIENCE.most, this.patience * 2)
    this.go(level, this.half)
  }

  private go(level: number, half: boolean): void {
    this.level = level
    this.half = half
    this.kept = false
    this.strikes = 0
    this.calm = 0
    this.since = 0
    this.hold = SETTLE.change
    this.window.length = 0
    this.apply(this)
  }
}

/** Renderers that draw with the processor alone. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|warp/i

/** What a machine calls the card, or the program, that draws for it. */
export function cardOf(renderer: THREE.WebGLRenderer): string {
  const gl = renderer.getContext()
  const names = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
}

const KEY = 'workhub.quality'

/** Where to begin: as the last visit ended, or carefully on machines that draw with a small card or with none. */
export function firstPace(renderer: THREE.WebGLRenderer): Pace {
  try {
    const kept = /^([0-9])(h?)$/.exec(localStorage.getItem(KEY) ?? '')
    if (kept) return { level: Number(kept[1]), half: kept[2] === 'h' }
  } catch {
    // Storage is closed in some private windows: then every visit begins anew.
  }
  if (SOFTWARE.test(cardOf(renderer))) return { level: QUALITIES.length - 1, half: false }
  return { level: globalThis.matchMedia?.('(pointer: coarse)').matches ? 1 : 0, half: false }
}

/** Remembers on this machine how well it draws. */
export function keepPace({ level, half }: Pace): void {
  try {
    localStorage.setItem(KEY, `${level}${half ? 'h' : ''}`)
  } catch {
    // See above.
  }
}
