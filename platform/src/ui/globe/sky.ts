import { createRng } from '@/core/rng'
import { LIGHT } from '@/ui/kit/landscape/hours'
import { FINE, Sheet, wobble } from '@/ui/kit/landscape/ink'
import { drawCloud, drawMoon } from '@/ui/kit/landscape/sky'

const light = LIGHT.noon

/** Puts what a sheet of the kit holds onto a canvas. */
function show(c: CanvasRenderingContext2D, sheet: Sheet, x: number, y: number, scale: number): void {
  c.save()
  c.translate(x, y)
  c.scale(scale / FINE, scale / FINE)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const { d, fill, line, width = 1, rule } of sheet.shapes) {
    const path = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(path, rule)
    }
    if (line) {
      c.strokeStyle = line
      c.lineWidth = width * FINE
      c.stroke(path)
    }
  }
  c.restore()
}

/**
 * The sky behind the ball: flat steps that lighten downwards in wide arcs, the great pale moon and a
 * few long clouds. `x`, `y` and `r` say where the ball lies.
 */
export function paintSky(c: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, r: number): void {
  const rng = createRng('sky above the land')
  const u = r / 400
  const steps = light.sky.length
  c.fillStyle = light.sky[0] ?? '#ffffff'
  c.fillRect(0, 0, w, h)
  // Arcs around a point far below: the horizon of a world much larger than ours.
  const deep = h * 1.9
  const middle = h + deep * 0.55
  for (const [i, color] of light.sky.entries()) {
    if (i === 0) continue
    const top = h * (0.02 + 0.9 * (i / steps) ** 0.86)
    const radius = middle - top
    const sway = wobble(rng, w * 0.9)
    c.beginPath()
    c.moveTo(-10, h + 10)
    for (let k = 0; k <= 48; k++) {
      const px = -10 + ((w + 20) * k) / 48
      const d = px - x
      c.lineTo(px, middle - Math.sqrt(Math.max(0, radius * radius - d * d * 0.55)) + sway(px) * h * 0.007)
    }
    c.lineTo(w + 10, h + 10)
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  const sheet = (): Sheet => new Sheet(light.ink, -1e5, 1e5)
  const moon = sheet()
  drawMoon(moon, light, 0, 0, 118, rng.fork('moon'))
  show(c, moon, x + r * 0.98, y - r * 0.8, u)
  for (const [dx, dy, long, high] of [[-1.42, -0.42, 250, 30], [1.62, -0.18, 210, 24], [-1.25, 0.32, 330, 34], [1.36, 0.45, 300, 36], [-0.98, -0.86, 130, 15]] as const) {
    const cloud = sheet()
    drawCloud(cloud, light, 0, 0, long, high, rng.fork(`cloud ${dx}`))
    show(c, cloud, x + dx * r, y + dy * r, u)
  }
}

/** Clouds that pass in front of the lower rim, so that the ball floats. */
export function paintClouds(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const rng = createRng('clouds below the land')
  const u = r / 400
  for (const [dx, dy, long, high] of [[-0.62, 0.93, 420, 40], [0.7, 0.98, 380, 34], [0.02, 1.08, 520, 44]] as const) {
    const cloud = new Sheet(light.ink, -1e5, 1e5)
    drawCloud(cloud, light, 0, 0, long, high, rng.fork(`cloud ${dx}`))
    show(c, cloud, x + dx * r, y + dy * r, u)
  }
}
