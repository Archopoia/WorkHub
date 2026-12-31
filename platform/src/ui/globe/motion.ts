import { after, by, from, type Triple, type Turn } from './turn'

/** How quickly things come to rest: they are there after about four of these, in seconds. */
const EASE = 0.21

/** Below this nobody sees a difference any more: a twentieth of a pixel on a large ball, and per second. */
const STILL = 1e-4

/**
 * How the ball moves: always towards an aim, on a spring that never swings over. Whoever pushes it
 * gives it speed, the spring takes that up and lets it settle.
 */
export class Motion {
  /** Radians per second, as an axis. */
  private speed: Triple = [0, 0, 0]
  private zoomSpeed = 0

  constructor(
    public turn: Turn,
    public zoom: number,
    public aim: Turn = turn,
    public zoomAim: number = zoom,
  ) {}

  /** Puts the ball somewhere at once, as a hand does that holds it. */
  hold(turn: Turn): void {
    this.turn = this.aim = turn
    this.speed = [0, 0, 0]
  }

  /** Lets go of it. It rolls on a little and stops where `rest` says. */
  release(speed: Triple, rest: (turn: Turn) => Turn): void {
    this.speed = speed
    this.aim = rest(after(by([speed[0] * EASE, speed[1] * EASE, speed[2] * EASE]), this.turn))
  }

  /** Everything where it is meant to be, without a way there. */
  arrive(): void {
    this.hold(this.aim)
    this.zoom = this.zoomAim
    this.zoomSpeed = 0
  }

  /** How fast it turns, in radians per second. */
  get pace(): number {
    return Math.hypot(...this.speed)
  }

  /** How far it still has to go, in radians. */
  get left(): number {
    return Math.hypot(...from(this.turn, this.aim)) + Math.abs(this.zoomAim - this.zoom)
  }

  /** Moves on by some seconds. Says whether it is still moving. */
  step(seconds: number): boolean {
    const way = from(this.turn, this.aim)
    const [x, y, z] = [ease(way[0], this.speed[0], seconds), ease(way[1], this.speed[1], seconds), ease(way[2], this.speed[2], seconds)]
    this.turn = after(by([x.moved, y.moved, z.moved]), this.turn)
    this.speed = [x.speed, y.speed, z.speed]
    const zoom = ease(this.zoomAim - this.zoom, this.zoomSpeed, seconds)
    this.zoom += zoom.moved
    this.zoomSpeed = zoom.speed
    if (this.left > STILL || this.pace + Math.abs(this.zoomSpeed) > STILL * 10) return true
    this.arrive()
    return false
  }
}

/** A critically damped spring, solved exactly, so that slow and fast computers see the same movement. */
function ease(way: number, speed: number, seconds: number): { moved: number; speed: number } {
  const w = 1 / EASE
  const fall = Math.exp(-w * seconds)
  const pull = w * -way + speed
  return { moved: way + (-way + pull * seconds) * fall, speed: (speed - w * pull * seconds) * fall }
}
