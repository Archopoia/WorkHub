import { createRng } from '@/core/rng'
import { drawHouse, drawObservatory, type Landmark } from './buildings'
import { crestOf, drawDune, type Dune } from './dunes'
import { LIGHT, type Hour } from './hours'
import { Sheet, wobble, type Point, type Shape } from './ink'
import { metre } from './plain'
import { drawPlant, type PlantKind } from './plants'
import { drawMeadow, drawRiver, layRiver } from './river'
import { drawRock, type RockKind } from './rocks'
import { drawCloud, drawMoon, drawSky, drawStars } from './sky'
import { drawTravellers } from './travellers'

/** Every picture is this wide. The horizon is the line 0. */
export const WIDTH = 1600

/** What part of the land is on the paper: a wide low panel, or a whole page with a high sky and the ground at our feet. */
export const CUT = {
  low: { top: -190, bottom: 110 },
  high: { top: -640, bottom: 260 },
} as const
export type Cut = keyof typeof CUT

/**
 * Draws a desert with a river from a seed. The same seed always gives the same land; `lush` lets the
 * river come back and the plants grow without moving anything else. With a landmark the travellers
 * are on their way to it, without one they leave a great rock behind.
 */
export function drawLand(seed: string, hour: Hour, lush: number, cut: Cut, landmark: Landmark | null = null): Shape[] {
  const light = LIGHT[hour]
  const { top, bottom } = CUT[cut]
  const rng = createRng(`landscape:${seed}`)
  const sheet = new Sheet(light.ink, top, bottom)
  const high = cut === 'high'
  const green = Math.max(0, Math.min(1, lush))

  const place = rng.fork('place')
  // The big rock stands on one side, the moon on the other, the travellers between them. A landmark changes the sides.
  const side = landmark ? 1 : -1
  // A landmark stands near enough to the middle to be seen on a phone, which shows half of the picture.
  const rockX = 800 + side * (landmark ? place.range(275, 315) : place.range(290, 420))
  const moonX = 800 - side * place.range(210, 330)
  const springX = 800 + place.range(210, 330)

  const sky = rng.fork(`sky ${cut}`)
  drawSky(sheet, light, top, sky)
  if (hour === 'night') drawStars(sheet, light, top, sky)
  drawMoon(sheet, light, moonX, high ? -270 : -66, high ? 185 : 106, sky)
  const clouds = high ? 9 : 4
  for (let i = 0; i < clouds; i++) {
    const y = high ? -70 - (i / clouds) * 480 + sky.range(-20, 20) : [-28, -58, -104, -146][i] ?? -50
    const width = sky.range(150, 420) * (high ? 1.15 : 0.95)
    drawCloud(sheet, light, sky.range(60, 1540), y, width, Math.min(width * 0.13, high ? 46 : 24), sky)
  }

  const far = rng.fork('far')
  for (let i = 0; i < 9; i++) {
    const x = (i + far.range(0.1, 0.9)) * (WIDTH / 9)
    const kind = far.pick<RockKind>(['mesa', 'mesa', 'steps', 'spire'])
    const height = far.range(12, 40)
    drawRock(sheet, light, { kind, x, base: 3, height, width: kind === 'spire' ? height * 0.45 : height * far.range(1.8, 4), near: 0.05 }, far)
  }

  const [horizon, middle, near] = light.ground
  sheet.block([[0, 0], [WIDTH, 0], [WIDTH, bottom], [0, bottom]], horizon)
  const swell = wobble(rng.fork('ground'), 900)
  for (const [y, color] of [[22, middle], [70, near]] as const) {
    const edge = Array.from({ length: 21 }, (_, i): Point => [i * 80, y + swell(i * 80 + y * 9) * y * 0.16])
    sheet.area([[0, bottom], [0, bottom], ...edge, [WIDTH, bottom], [WIDTH, bottom]], color)
  }

  const river = layRiver([
    [springX + 60, 4],
    [springX + 250, 11],
    [springX + 330, 24],
    [springX + 200, 46],
    [springX - 40, 66],
    [700, 78],
    [300, 92],
    [60, 128],
    [230, 182],
    [640, 232],
    [1080, 300],
    [1500, 380],
  ])
  drawRiver(sheet, light, river, green, rng.fork('river'))
  drawMeadow(sheet, light, river, green, rng.fork('meadow'))

  // Everything that stands on the plain, from far to near.
  const things: Array<{ base: number; draw: () => void }> = []
  const dunes = rng.fork('dunes')
  const dune = (d: Dune): Dune => {
    things.push({ base: d.base, draw: () => drawDune(sheet, light, d, dunes.fork(d.base)) })
    return d
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 300 + dunes.range(-60, 120)
    const wide = dunes.range(150, 260)
    dune({ base: 9 + i * 1.7, near: 0.1 + i * 0.02, humps: [{ x, height: dunes.range(9, 18), left: wide, right: wide * dunes.range(0.6, 0.9) }] })
  }
  for (const [x, base, height] of [[190, 38, 24], [500, 33, 15], [1030, 30, 14], [1400, 44, 27]] as const) {
    const wide = dunes.range(180, 250)
    const there = x + dunes.range(-50, 50)
    dune({ base, near: 0.32, humps: [{ x: there, height, left: wide, right: wide * 0.8 }, { x: there + wide * 0.8, height: height * dunes.range(0.45, 0.7), left: wide * 0.7, right: wide * 0.6 }] })
  }
  // One dune right in front of us, cut off by the edge of the picture.
  const corner = place.range(1420, 1520)
  dune({ base: bottom + 66, near: 1, humps: [{ x: corner, height: place.range(82, 96), left: 330, right: 420 }] })
  // Some have only just set out, others are nearly across.
  const drift = place.range(-120, 40)
  const walk = dune({
    base: 62,
    near: 0.55,
    humps: [
      { x: 520 + drift + place.range(-40, 40), height: place.range(38, 52), left: 250, right: 230 },
      { x: 800 + drift + place.range(-30, 30), height: place.range(48, 60), left: 240, right: 260 },
      { x: 1090 + drift * 0.5 + place.range(-20, 20), height: place.range(32, 44), left: 220, right: 230 },
    ],
  })
  const crest = crestOf(walk)
  things.push({ base: 62.1, draw: () => drawTravellers(sheet, light, crest, 965 + drift + place.range(-20, 20), metre(62) * 1.75) })

  const rocks = rng.fork('rocks')
  const hero = rocks.pick(['mushroom', 'arch', 'spire', 'mesa'] as const)
  const stand = (kind: RockKind, x: number, base: number, width: number, height: number): void => {
    things.push({ base, draw: () => drawRock(sheet, light, { kind, x, base, width, height, near: base / 60 }, rocks.fork(x)) })
  }
  if (landmark === 'house') things.push({ base: 36, draw: () => drawHouse(sheet, light, rockX, 36, rocks.fork('house')) })
  else if (landmark === 'observatory') things.push({ base: 36, draw: () => drawObservatory(sheet, light, rockX, 36, -side, rocks.fork('observatory')) })
  else if (hero === 'arch') stand('arch', rockX, 27, 230, 128)
  else if (hero === 'mesa') stand('mesa', rockX - 20, 24, 260, 104)
  else stand(hero, rockX, 27, hero === 'spire' ? 74 : 116, hero === 'spire' ? 158 : 122)
  stand('spire', rockX + side * rocks.range(150, 200), 22, 34, rocks.range(70, 100))
  stand(rocks.pick(['mushroom', 'steps'] as const), rockX + side * rocks.range(260, 330), 19, 70, rocks.range(44, 70))
  stand('spire', moonX - side * rocks.range(200, 330), 20, 30, rocks.range(50, 84))

  const plants = rng.fork('plants')
  for (let i = 0; i < 34; i++) {
    const kind = plants.pick<PlantKind>(['palm', 'umbrella', 'reeds', 'reeds'])
    const at = river.beside(plants.range(0.06, 0.98), plants.pick([1, -1] as const), kind === 'reeds' ? plants.range(0.2, 1.4) : plants.range(3, 14))
    const wakes = plants.range(0.08, 0.6)
    const own = plants.fork(`plant ${i}`)
    // Nothing tall in front of the travellers, and nothing in the water of the next bend.
    const tall = kind !== 'reeds'
    if (river.wet(at, 0.1) || (tall && at[1] > 40 && Math.abs(at[0] - 800) < 430) || (tall && at[1] > (kind === 'palm' ? 84 : 70))) continue
    things.push({ base: at[1], draw: () => drawPlant(sheet, light, kind, at, Math.min(1, (green - wakes) / 0.4), own) })
  }
  for (let i = 0; i < 9; i++) {
    const at: Point = [plants.range(40, 1560), plants.range(18, bottom - 6)]
    const own = plants.fork(`thorn ${i}`)
    if (river.wet(at, 0.5)) continue
    things.push({ base: at[1], draw: () => drawPlant(sheet, light, 'thorn', at, 1, own) })
  }

  for (const thing of things.sort((a, b) => a.base - b.base)) thing.draw()
  return sheet.shapes
}
