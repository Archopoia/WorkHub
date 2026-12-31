import type { Rng } from '@/core/rng'
import type { Light } from './hours'
import { mix } from './hours'
import { along, bend, type Point, type Sheet } from './ink'
import { metre } from './plain'
import { drawRock } from './rocks'

/** What can stand in a picture in the place of the great rock. */
export type Landmark = 'house' | 'observatory'

const CREAM = '#f1dcb6'
const TURQUOISE = '#4fb7b9'
const LAMP = '#ffe692'

/** Half the width of something round at a height, both in metres, from its foot to its top. */
type Profile = ReadonlyArray<readonly [half: number, up: number]>

/** One builder's place in the picture: where he stands, how long a metre is there, and the light. */
class Yard {
  readonly m: number
  private readonly thin: number

  constructor(
    private readonly sheet: Sheet,
    private readonly light: Light,
    private readonly x: number,
    private readonly base: number,
    private readonly rng: Rng,
  ) {
    this.m = metre(base)
    this.thin = Math.min(1.5, 0.4 + this.m * 0.06)
  }

  /** From metres beside and above the foot to the paper. */
  at(aside: number, up: number): Point {
    return [this.x + aside * this.m, this.base - up * this.m]
  }

  /** The colour of a thing at this hour. A lamp keeps its own. */
  dye(color: string): string {
    return color === LAMP ? color : mix(color, this.light.veil[0], this.light.veil[1])
  }

  /** Something turned on a lathe: a tower, a dome, a roof. Lit from the left, hatched on the right; `seams` run from its foot to its top. */
  turned(aside: number, profile: Profile, color: string, seams: readonly number[] = []): void {
    const lit = this.dye(color)
    const edge = (share: number): Point[] => profile.map(([half, up]) => this.at(aside + half * share, up))
    const contour = along([...edge(-1), ...edge(1).reverse()], 3)
    this.sheet.area(contour, lit)
    this.sheet.area(along([...edge(0.22), ...edge(1).reverse()], 3), mix(lit, this.light.rockShade, 0.42))
    const hatch: Point[][] = []
    const foot = profile[0]?.[1] ?? 0
    for (const [i, [half, up]] of profile.entries()) {
      const next = profile[i + 1]
      if (!next) break
      const rows = Math.round((Math.abs(next[1] - up) * this.m) / 2.7)
      for (let k = 0; k < rows; k++) {
        const share = (k + this.rng.range(0.2, 0.8)) / rows
        const wide = half + (next[0] - half) * share
        const high = up + (next[1] - up) * share
        hatch.push([this.at(aside + wide * 0.96, high), this.at(aside + wide * this.rng.range(0.3, 0.6), Math.max(foot + 0.06, high - wide * 0.16))])
      }
    }
    this.sheet.lines(hatch, 0.65)
    this.sheet.lines(seams.map((share) => along(edge(share), 4)), this.thin * 0.6)
    this.sheet.pen([...contour, ...contour.slice(0, 2)], this.thin * 1.25, this.rng)
  }

  /** The water-drop arch of the desert: straight sides, a round shoulder, a crown that comes to a soft point. */
  drop(aside: number, up: number, wide: number, high: number, color: string): void {
    const half = wide / 2
    const points = [[-half, 0], [-half, high * 0.55], [-half * 0.78, high * 0.78], [-half * 0.25, high * 0.9], [0, high], [half * 0.25, high * 0.9], [half * 0.78, high * 0.78], [half, high * 0.55], [half, 0]].map(([a = 0, b = 0]) => this.at(aside + a, up + b))
    this.sheet.block(points, this.dye(color))
    this.sheet.lines([along(points, 4)], this.thin * 0.8)
  }

  /** A disc: a round window, a ball on a roof. */
  disc(aside: number, up: number, radius: number, color: string): void {
    const ring = Array.from({ length: 12 }, (_, i): Point => this.at(aside + Math.sin((i * Math.PI) / 6) * radius, up + Math.cos((i * Math.PI) / 6) * radius))
    this.sheet.piece(ring, this.dye(color), this.thin * 0.8)
  }

  /** Any other flat piece, given in metres. */
  piece(points: ReadonlyArray<readonly [number, number]>, color: string): void {
    const placed = points.map(([a, b]) => this.at(a, b))
    this.sheet.block(placed, this.dye(color))
    this.sheet.lines([along([...placed, placed[0] ?? this.at(0, 0)], 4)], this.thin * 0.8)
  }

  /** The long shadow of the evening on the sand. */
  shade(from: number, to: number): void {
    this.sheet.area([this.at(from, 0.05), this.at(to, 0.1), this.at(to + 5, -0.25), this.at(to + 1, -0.45), this.at(from, -0.3)], this.light.shadow)
  }

  /** A cloth roof in two colours on two poles. */
  awning(aside: number, up: number, wide: number, colors: readonly [string, string]): void {
    const strips = 6
    for (let i = 0; i < strips; i++) {
      const a = aside + (wide * i) / strips
      const b = aside + (wide * (i + 1)) / strips
      this.piece([[a + 0.15, up + 0.75], [b + 0.15, up + 0.75], [b - 0.15, up], [(a + b) / 2 - 0.15, up - 0.22], [a - 0.15, up]], colors[i % 2 ? 1 : 0])
    }
    this.sheet.lines([[this.at(aside - 0.1, up), this.at(aside - 0.1, 0)], [this.at(aside + wide - 0.2, up), this.at(aside + wide - 0.2, 0)]], this.thin * 1.2)
  }

  /** Somebody standing there, too far away to have a face. */
  person(aside: number, robe: string, hat: string): void {
    this.piece([[aside - 0.36, 0], [aside - 0.2, 1.36], [aside + 0.2, 1.36], [aside + 0.36, 0]], robe)
    this.disc(aside, 1.56, 0.2, '#d99f78')
    this.piece([[aside - 0.34, 1.66], [aside, 2.35], [aside + 0.34, 1.66]], hat)
  }
}

const ONION: Profile = [[1.2, 0], [1.75, 0.55], [1.92, 1.2], [1.6, 2], [0.95, 2.75], [0.4, 3.5], [0.12, 4.3], [0, 4.9]]
const raise = (profile: Profile, by: number, size = 1): Profile => profile.map(([half, up]) => [half * size, up * size + by])
/** Half a ball on a short wall. */
const dome = (half: number, wall: number, flat = 1): Profile => [[half, 0], [half * 1.02, wall], [half * 1.02, wall], ...[0.3, 0.6, 0.9, 1.15, 1.35, 1.5].map((a) => [half * Math.cos(a), wall + half * flat * Math.sin(a)] as const), [0, wall + half * flat]]

/** A House of the desert: a watchtower with a roof like a drop of water, round rooms beside it, a door under a striped awning, and people who wait for hands. */
export function drawHouse(sheet: Sheet, light: Light, x: number, base: number, rng: Rng): void {
  const yard = new Yard(sheet, light, x, base, rng)
  yard.shade(-6, 9)

  yard.turned(7.4, dome(2.5, 1.7, 0.85), '#d98f74', [-0.5, 0])
  yard.drop(6.9, 0, 0.95, 1.9, '#2f4a6d')

  yard.turned(-4.6, [[2, 0], [1.6, 1], [1.3, 4], [1.2, 8], [1.35, 10], [2, 11.6]], CREAM)
  yard.turned(-4.6, [[2.25, 11.6], [2.25, 12.2]], '#d98f74')
  yard.turned(-4.6, [[1.35, 12.2], [1.35, 13.9]], CREAM)
  for (const aside of [-5.4, -4.6, -3.85]) yard.drop(aside, 12.35, 0.5, 1.2, LAMP)
  yard.turned(-4.6, raise(ONION, 13.9), TURQUOISE, [-0.55, 0, 0.5])
  yard.disc(-4.6, 18.9, 0.24, LAMP)
  yard.drop(-5, 3.6, 0.55, 1.15, '#2f4a6d')
  yard.drop(-4.7, 7.2, 0.5, 1.05, LAMP)

  yard.turned(1.2, dome(4.6, 2.3, 0.86), '#eebfb4', [-0.66, -0.25, 0.2])
  yard.turned(1.2, [[4.75, 2.1], [4.75, 2.45]], '#d98f74')
  yard.turned(1.2, raise(dome(0.85, 0.75, 1.2), 6.15), TURQUOISE)
  yard.disc(1.2, 8.15, 0.18, LAMP)
  yard.disc(1.5, 4, 0.75, LAMP)
  yard.drop(-0.4, 0, 1.25, 2.05, '#4a8fb5')
  yard.drop(3.1, 0.7, 0.75, 1.15, LAMP)
  yard.awning(-2.3, 2.1, 3.9, ['#ec8d7a', '#f4ead6'])

  yard.person(-2.75, '#c4343f', '#f0c04f')
  yard.person(4.2, '#7fa56f', '#b9a5cf')
  yard.person(5.05, '#f4ead6', '#4a8fb5')
}

/** The observatory: a round house with an open dome on a rock, and in it the long brass tube somebody looks through. It points to the left with -1, to the right with 1. */
export function drawObservatory(sheet: Sheet, light: Light, x: number, base: number, towards: number, rng: Rng): void {
  const ground = new Yard(sheet, light, x, base, rng)
  const { m } = ground
  const high = 4.2
  drawRock(sheet, light, { kind: 'mesa', x, base, width: 13 * m, height: high * m, near: base / 60 }, rng)
  const yard = new Yard(sheet, light, x, base, rng.fork('yard'))
  const up = (profile: Profile): Profile => raise(profile, high)

  // The tube leans out of the dome, so the half behind it comes first.
  yard.turned(0, up([[3.5, 0], [3.3, 0.4], [3.3, 2.7]]), CREAM)
  yard.turned(0, up([[3.6, 2.7], [3.6, 3.1]]), '#d98f74')
  yard.turned(0, raise(dome(3.3, 0.15, 1), high + 3.1), TURQUOISE, [-0.76, 0, 0.72])
  const out = (aside: number, above: number): Point => yard.at(aside * towards, high + above)
  const slit = [...bend([out(2.35, 5.2), out(1.9, 6.3), out(0.55, 6.75)], 8), ...bend([out(-0.35, 6.3), out(0.9, 5.6), out(1.25, 3.5)], 8), out(2.75, 3.5)]
  sheet.area(along(slit, 3), yard.dye('#2a2740'))
  sheet.lines([along([...slit, ...slit.slice(0, 1)], 4)], 0.9)

  const [fromA, fromB] = [0.9 * towards, high + 4.4]
  const [dx, dy] = [0.62 * towards, 0.785]
  const tube = (a: number, b: number, half: number, color: string): void =>
    yard.piece([[a, -half], [a, half], [b, half], [b, -half]].map(([along_ = 0, aside = 0]) => [fromA + dx * along_ + dy * aside, fromB + dy * along_ - dx * aside] as const), color)
  tube(0, 3.4, 0.42, '#dba65f')
  tube(3.1, 5.6, 0.55, '#f0c04f')
  tube(5.4, 5.95, 0.72, '#c08a5b')

  for (const aside of [-2, 0, 1.75]) yard.drop(aside, high + 0.55, 0.8, 1.5, aside === 0 ? '#2f4a6d' : LAMP)
}
