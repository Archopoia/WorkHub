import * as THREE from 'three'
import { emblemById, type EmblemId } from '@/data/emblems'

/** Turns the emblem drawings into things that can be sewn, nailed or hung. */

const BOX = 24
const cutouts = new Map<EmblemId, THREE.Shape[]>()

/** Flat, slightly thick emblem centred on the origin and facing +z; `size` is the width of its square in metres. */
export function emblemGeometry(id: EmblemId, size: number, thickness = size * 0.045): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(outlines(id), { depth: (thickness / size) * BOX, bevelEnabled: false, curveSegments: 1 })
  return g.scale(size / BOX, size / BOX, size / BOX)
}

/** Only the front of an emblem, for pieces that bend with a cloth. */
export function emblemFace(id: EmblemId, size: number): THREE.BufferGeometry {
  return new THREE.ShapeGeometry(outlines(id), 1).scale(size / BOX, size / BOX, 1)
}

function outlines(id: EmblemId): THREE.Shape[] {
  let shapes = cutouts.get(id)
  if (!shapes) cutouts.set(id, (shapes = trace(emblemById(id).path)))
  return shapes
}

/** Reads M, L, C, Z path data. Outlines become shapes; each hole goes to the outline that contains it. */
function trace(path: string): THREE.Shape[] {
  const outlines: THREE.Vector2[][] = []
  const holes: THREE.Vector2[][] = []
  for (const piece of path.split('Z')) {
    if (!piece) continue
    const points: THREE.Vector2[] = []
    for (const [, command, data] of piece.matchAll(/([MLC])([^MLC]*)/g)) {
      const n = (data as string).trim().split(/\s+/).map(Number)
      const p = (i: number): THREE.Vector2 => new THREE.Vector2((n[i] as number) - BOX / 2, BOX / 2 - (n[i + 1] as number))
      if (command !== 'C') points.push(p(0))
      else bend(points, p(0), p(2), p(4))
    }
    if ((points[0] as THREE.Vector2).distanceTo(points[points.length - 1] as THREE.Vector2) < 0.01) points.pop()
    // The drawings run clockwise on the page; the flip of y keeps that.
    if (THREE.ShapeUtils.isClockWise(points)) outlines.push(points)
    else holes.push(points)
  }
  const shapes = outlines.map((points) => new THREE.Shape(points.reverse()))
  for (const hole of holes) {
    const home = outlines.findIndex((o) => contains(o, hole[0] as THREE.Vector2))
    shapes[home]?.holes.push(new THREE.Path(hole))
  }
  return shapes
}

function bend(points: THREE.Vector2[], b: THREE.Vector2, c: THREE.Vector2, d: THREE.Vector2): void {
  const curve = new THREE.CubicBezierCurve(points[points.length - 1] as THREE.Vector2, b, c, d)
  const steps = Math.max(2, Math.min(9, Math.ceil(curve.getLength() / 1.1)))
  for (let i = 1; i <= steps; i++) points.push(curve.getPoint(i / steps))
}

function contains(outline: readonly THREE.Vector2[], p: THREE.Vector2): boolean {
  let inside = false
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as THREE.Vector2
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  })
  return inside
}
