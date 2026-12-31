import type { Light } from './hours'
import { mix } from './hours'
import type { Point, Sheet } from './ink'

/** Points of a figure drawn a hundred units tall, its feet at 0, walking to the right. */
type Figure = ReadonlyArray<readonly [number, number]>

const TRAVELLER = {
  backLeg: [[-8, -46], [3, -46], [-7, -7], [-15, -8]],
  backBoot: [[-16, -11], [-7, -9], [-4, -1], [-6, 0], [-19, 0]],
  frontLeg: [[-4, -46], [8, -46], [16, -8], [8, -7]],
  frontBoot: [[7, -11], [16, -11], [23, -3], [23, 0], [8, 0]],
  tunic: [[-9, -78], [8, -78], [12, -40], [-9, -38]],
  sash: [[-9, -57], [10, -57], [10.6, -51], [-9, -51]],
  cape: [[2, -81], [7, -76], [2, -62], [-3, -40], [-10, -24], [-22, -13], [-36, -15], [-27, -32], [-19, -56], [-12, -78]],
  arm: [[2, -75], [9, -74], [23, -58], [20, -53], [7, -60]],
  face: [[-4, -96], [8, -96], [10, -90], [8, -83], [0, -81], [-5, -86]],
  hair: [[-7, -97], [0, -97], [-2, -85], [-9, -82], [-11, -88]],
  scarf: [[-9, -84], [9, -83], [10, -76], [-3, -74], [-18, -79], [-36, -76], [-50, -84], [-34, -86], [-20, -87]],
  brim: [[-19, -97], [2, -101], [22, -96], [2, -92]],
  hat: [[-13, -97], [-7, -114], [-9, -131], [-17, -141], [-2, -135], [7, -118], [16, -97], [2, -94]],
} satisfies Record<string, Figure>

const ANIMAL = {
  far: [[[-13, -34], [-11, -18], [-14, -1]], [[15, -34], [13, -18], [17, -1]]],
  close: [[[-18, -34], [-21, -17], [-19, -1]], [[9, -34], [11, -17], [8, -1]]],
  neck: [[12, -52], [21, -47], [32, -70], [30, -80], [24, -78]],
  head: [[23, -80], [30, -84], [38, -79], [46, -69], [48, -58], [42, -56], [38, -64], [29, -70]],
  nose: [[41, -72], [46, -69], [48, -58], [42, -56], [39, -65]],
  ear: [[27, -82], [19, -89], [12, -86], [21, -78]],
} as const

/** Curls of the fleece from the back to the front: middle, radius, and whether they lie in the shade. */
const CURLS: ReadonlyArray<readonly [x: number, y: number, r: number, dark: boolean]> = [
  [-11, -37, 11, true],
  [7, -37, 11.5, true],
  [-19, -45, 10, false],
  [14, -46, 10.5, false],
  [-7, -52, 11, false],
  [5, -50, 9.5, false],
]

const HORNS: ReadonlyArray<Figure> = [
  [[30, -83], [31, -90]],
  [[29, -83], [22, -92], [15, -84], [20, -77], [25, -81]],
  [[30, -83], [25, -95], [31, -106]],
  [[30, -83], [35, -92], [31, -100], [37, -110]],
  [[30, -83], [29, -92], [23, -99], [29, -92], [34, -100]],
  [[31, -84], [33, -89]],
]
const FLEECE = ['#f1dcb6', '#eebfb4', '#9bd3d6', '#f7e08a', '#b9a5cf', '#9cc08a']
const SIZE = [1.08, 0.94, 1, 0.88, 1.14, 0.82]

/** Draws the one who crosses the desert, and the six animals behind. `ground` gives the line they walk on; `tall` is a person on the paper. */
export function drawTravellers(sheet: Sheet, light: Light, ground: (x: number) => number, x: number, tall: number): void {
  const veiled = (c: string): string => mix(c, light.veil[0], light.veil[1])
  const thin = Math.min(1.25, 0.35 + tall * 0.016)
  const gap = tall * 1.16

  for (const [i, color] of FLEECE.entries()) {
    const k = (tall / 100) * (SIZE[i] ?? 1)
    const ax = x - gap * (i + 1.05) - (i % 2) * tall * 0.07
    const ay = ground(ax) + 0.4
    const slope = (ground(ax + 12) - ground(ax - 12)) / 24
    const put = (points: Figure): Point[] => points.map(([px, py]) => [ax + px * k, ay + py * k + px * k * slope])
    sheet.area(put([[-14, 1], [30, -2], [70, 3], [84, 6], [60, 7], [10, 4]]), light.shadow)
    sheet.lines(ANIMAL.far.map((leg) => put(leg)), 4 * k, veiled('#5f3a60'))
    const plum = veiled('#7a4b78')
    sheet.area(put(ANIMAL.neck), plum)
    sheet.lines([put(ANIMAL.neck)], thin)
    sheet.lines(ANIMAL.close.map((leg) => put(leg)), 4.4 * k, plum)
    // The fleece is a heap of curls; the lower ones lie in the shade of the upper ones.
    for (const [cx, cy, r, dark] of CURLS) {
      const curl = Array.from({ length: 12 }, (_, n): Point => [cx + Math.cos((Math.PI * n) / 6) * r, cy + Math.sin((Math.PI * n) / 6) * r * 0.92])
      sheet.piece(put(curl), dark ? mix(veiled(color), light.shadow, 0.38) : veiled(color), thin * 0.9)
    }
    sheet.area(put(ANIMAL.head), plum)
    sheet.area(put(ANIMAL.nose), veiled('#f4ead6'))
    sheet.lines([put([...ANIMAL.head, ANIMAL.head[0]])], thin)
    sheet.piece(put(ANIMAL.ear), veiled('#9cc08a'), thin * 0.8)
    const horn = HORNS[i]
    if (horn) {
      sheet.lines([put(horn)], 4 * k)
      sheet.lines([put(horn)], 1.8 * k, veiled(i === 3 ? '#f0c04f' : '#f4ead6'))
    }
  }

  const k = tall / 100
  const y = ground(x) + 0.4
  const put = (points: Figure): Point[] => points.map(([px, py]) => [x + px * k, y + py * k])
  sheet.area(put([[-12, 1], [40, -2], [118, 4], [140, 9], [96, 9], [10, 4]]), light.shadow)
  const piece = (points: Figure, color: string): void => sheet.piece(put(points), veiled(color), thin)
  piece(TRAVELLER.backLeg, '#2f4a6d')
  piece(TRAVELLER.backBoot, '#8c6350')
  piece(TRAVELLER.frontLeg, '#2f4a6d')
  piece(TRAVELLER.frontBoot, '#8c6350')
  piece(TRAVELLER.tunic, '#f1dcb6')
  piece(TRAVELLER.sash, '#c4343f')
  piece(TRAVELLER.hair, '#2a2740')
  piece(TRAVELLER.face, '#d99f78')
  piece(TRAVELLER.cape, '#c4343f')
  sheet.lines([put([[1, -72], [-6, -50], [-16, -26]]), put([[-6, -74], [-14, -50], [-26, -24]])], thin * 0.8)
  sheet.lines([put([[26, -104], [23, -50], [20, 0]])], 3.4 * k)
  piece(TRAVELLER.arm, '#f1dcb6')
  piece(TRAVELLER.scarf, '#f0c04f')
  piece(TRAVELLER.hat, '#4a8fb5')
  piece(TRAVELLER.brim, '#f0c04f')
}
