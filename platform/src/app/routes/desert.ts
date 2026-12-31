import { createRng } from '@/core/rng'
import { drawHouse, drawObservatory } from '@/ui/kit/landscape/buildings'
import { CUT, WIDTH } from '@/ui/kit/landscape/draw'
import { crestOf, drawDune, type Dune } from '@/ui/kit/landscape/dunes'
import { LIGHT, mix } from '@/ui/kit/landscape/hours'
import { Sheet, wobble, type Point, type Shape } from '@/ui/kit/landscape/ink'
import { metre } from '@/ui/kit/landscape/plain'
import { drawPlant, type PlantKind } from '@/ui/kit/landscape/plants'
import { drawMeadow, drawRiver, layRiver } from '@/ui/kit/landscape/river'
import { drawRock } from '@/ui/kit/landscape/rocks'
import { drawCloud, drawMoon, drawSky } from '@/ui/kit/landscape/sky'
import { drawTravellers } from '@/ui/kit/landscape/travellers'

/** The part of the picture that can be seen. Its sky is high enough for the narrow openings on a phone. */
export const DESERT = { top: -1300, bottom: 150 } as const

const LUSH = 0.62

/**
 * The picture behind the front door. Whoever looks for work crosses the desert on the left, a House
 * waits in the middle, an observatory looks at the moon on the right, and one river passes them all.
 * The three stand close enough together to be seen through three narrow openings on a phone.
 */
export function drawDesert(): Shape[] {
  const light = LIGHT.dusk
  const rng = createRng('front door')
  const { top, bottom } = DESERT
  const sheet = new Sheet(light.ink, top, bottom)

  // Dusk as in every other picture, and above it the first dark of the night.
  const sky = rng.fork('sky')
  drawSky(sheet, light, CUT.high.top, sky)
  const night = mix(light.sky[0] ?? sheet.ink, sheet.ink, 0.42)
  sheet.block([[0, top], [WIDTH, top], [WIDTH, CUT.high.top + 5], [0, CUT.high.top + 5]], light.sky[0] ?? night)
  const sway = wobble(sky, 1500)
  sheet.area([[0, top], [0, top], ...Array.from({ length: 17 }, (_, i): Point => [i * 100, -800 + sway(i * 100) * 9]), [WIDTH, top], [WIDTH, top]], night)
  for (const [width, count] of [[2.2, 60], [4, 22]] as const)
    sheet.lines(Array.from({ length: count }, (): Point[] => {
      const x = sky.range(0, WIDTH)
      const y = -690 + (top + 690) * sky.next() ** 0.75
      return [[x, y], [x + 0.1, y]]
    }), width, light.moon)
  drawMoon(sheet, light, 1168, -300, 172, sky)
  for (const [x, y, width] of [[430, -452, 400], [700, -372, 300], [240, -352, 230], [120, -168, 330], [600, -148, 170], [1290, -190, 330], [1480, -392, 260], [980, -118, 210]] as const)
    drawCloud(sheet, light, x, y, width, Math.min(44, width * 0.13), sky.fork(x))

  const far = rng.fork('far')
  for (const [x, height, wide] of [[60, 30, 90], [250, 20, 74], [330, 34, 22], [610, 26, 96], [960, 30, 110], [1010, 44, 24], [1330, 24, 90], [1470, 36, 120], [1560, 22, 60]] as const)
    drawRock(sheet, light, { kind: wide < 40 ? 'spire' : 'mesa', x, base: 3, width: wide, height, near: 0.05 }, far.fork(x))

  const [horizon, middle, near] = light.ground
  sheet.block([[0, 0], [WIDTH, 0], [WIDTH, bottom], [0, bottom]], horizon)
  const swell = wobble(rng.fork('ground'), 900)
  for (const [y, color] of [[22, middle], [70, near]] as const) {
    const edge = Array.from({ length: 21 }, (_, i): Point => [i * 80, y + swell(i * 80 + y * 9) * y * 0.16])
    sheet.area([[0, bottom], [0, bottom], ...edge, [WIDTH, bottom], [WIDTH, bottom]], color)
  }

  const river = layRiver([[1240, 4], [1420, 10], [1520, 20], [1440, 36], [1180, 54], [860, 68], [560, 84], [300, 108], [230, 146], [420, 190], [800, 236], [1200, 300], [1600, 390]])
  drawRiver(sheet, light, river, LUSH, rng.fork('river'))
  drawMeadow(sheet, light, river, LUSH, rng.fork('meadow'))

  const things: Array<{ base: number; draw: () => void }> = []
  const dunes = rng.fork('dunes')
  const dune = (d: Dune): Dune => {
    things.push({ base: d.base, draw: () => drawDune(sheet, light, d, dunes.fork(d.base)) })
    return d
  }
  for (const [i, x] of [90, 400, 700, 1000, 1260, 1540].entries()) dune({ base: 9 + i * 1.7, near: 0.1 + i * 0.02, humps: [{ x, height: 10 + (i % 3) * 3, left: 200, right: 150 }] })
  dune({ base: 32, near: 0.32, humps: [{ x: 640, height: 16, left: 220, right: 170 }, { x: 800, height: 9, left: 150, right: 130 }] })
  dune({ base: 34, near: 0.34, humps: [{ x: 1010, height: 15, left: 190, right: 150 }] })
  dune({ base: 40, near: 0.38, humps: [{ x: 1430, height: 26, left: 210, right: 190 }, { x: 1590, height: 16, left: 150, right: 130 }] })
  const walk = dune({ base: 63, near: 0.55, humps: [{ x: 60, height: 40, left: 240, right: 190 }, { x: 330, height: 54, left: 230, right: 220 }, { x: 560, height: 26, left: 170, right: 150 }] })
  const crest = crestOf(walk)
  things.push({ base: 63.1, draw: () => drawTravellers(sheet, light, crest, 486, metre(62) * 1.8) })
  things.push({ base: 20, draw: () => drawRock(sheet, light, { kind: 'arch', x: 150, base: 24, width: 210, height: 118, near: 0.4 }, rng.fork('arch')) })
  things.push({ base: 24, draw: () => drawRock(sheet, light, { kind: 'spire', x: 1510, base: 24, width: 32, height: 92, near: 0.4 }, rng.fork('spire')) })
  things.push({ base: 46, draw: () => drawHouse(sheet, light, 800, 47, rng.fork('house')) })
  things.push({ base: 41, draw: () => drawObservatory(sheet, light, 1160, 42, -1, rng.fork('observatory')) })

  const plants = rng.fork('plants')
  const standing: ReadonlyArray<readonly [PlantKind, x: number, y: number]> = [['palm', 668, 49], ['palm', 690, 55], ['umbrella', 948, 52], ['palm', 1250, 38], ['umbrella', 1330, 34], ['reeds', 640, 74], ['reeds', 1010, 58], ['reeds', 250, 128], ['reeds', 520, 182], ['reeds', 905, 214], ['reeds', 1330, 300], ['thorn', 1500, 74], ['thorn', 1130, 96], ['thorn', 760, 128], ['thorn', 90, 88]]
  for (const [i, [kind, x, y]] of standing.entries()) things.push({ base: y, draw: () => drawPlant(sheet, light, kind, [x, y], 1, plants.fork(i)) })

  for (const thing of things.sort((a, b) => a.base - b.base)) thing.draw()
  return sheet.shapes
}
