import * as THREE from 'three'
import { OFF, type Carving, type Shape } from './carve'
import { Carver } from './Carver'
import { bound, leaning, pixelOf, simplest, TINY, UNSEEN, versionOf } from './corners'
import { bundledInk, bundledShade, PIECE, paintOf, type Paint } from './InkMaterial'
import { Loners } from './Loners'
import { RangedMesh } from './RangedMesh'
import { beamOf, CASTER_LAYER } from './SunShadow'

/** Smallest page: corners, corner numbers and pieces it has room for. */
const PAGE = { vertices: 48_000, indices: 300_000, pieces: 512 }
/** Room left in a page that is made for many pieces at once, so that what arrives a little later still fits. */
const SPARE = 1.15
/** Corner numbers a page has room for with every one of a piece, so that the simpler versions fit in as well. */
const VERSIONS = 2.2
/** Fewer triangles than this are not worth carving, and a version has to save this share of the one before it. */
const WORTH = { triangles: 80, saving: 0.25 }
/** Corners that are sent off to be carved and corner numbers that are taken in between two pictures: a fraction of a millisecond each. */
const BITE = 40_000
/** A piece that has not been seen for so many pictures gives up its room. */
const FORGOTTEN = 900
/** A mesh of more corners than this that rewrites them for so many pictures on end is drawn on its own: copying it would cost more than the call. */
const RESTLESS = { vertices: 600, pictures: 30 }
/** Something this large, in metres and in triangles, is drawn cell by cell; so many metres measures a cell. */
const LARGE = { radius: 6, triangles: 900, cell: 8 }
/** Corners between two cells of the same thing that are drawn along rather than starting anew. */
const ALONG = 96

/** A row of numbered places of which stretches are taken and given back; the first gap that is long enough is used. */
export class Room {
  private readonly gaps: { start: number; count: number }[]

  constructor(readonly size: number) {
    this.gaps = [{ start: 0, count: size }]
  }

  /** Start of a free stretch, or null when none is long enough. */
  take(count: number): number | null {
    const i = this.gaps.findIndex((g) => g.count >= count)
    const gap = this.gaps[i]
    if (!gap) return null
    const { start } = gap
    gap.start += count
    gap.count -= count
    if (gap.count === 0) this.gaps.splice(i, 1)
    return start
  }

  give(start: number, count: number): void {
    if (count === 0) return
    let i = this.gaps.findIndex((g) => g.start > start)
    if (i < 0) i = this.gaps.length
    this.gaps.splice(i, 0, { start, count })
    for (const k of [i, i - 1]) {
      const a = this.gaps[k]
      const b = this.gaps[k + 1]
      if (!a || !b || a.start + a.count !== b.start) continue
      a.count += b.count
      this.gaps.splice(k + 1, 1)
    }
  }

  get empty(): boolean {
    return this.gaps[0]?.count === this.size
  }
}

type Drawn = THREE.Mesh<THREE.BufferGeometry, THREE.Material>

/** Part of a large thing: a stretch of its corners, what they reach in its own axes, and where that is. */
interface Cell {
  readonly start: number
  readonly count: number
  readonly bounds: THREE.Sphere
  readonly sphere: THREE.Sphere
}

/** One way to draw a thing: a stretch of the corner numbers of its page, in cells when it is large, and how far that may lie from the thing itself, in its own axes. */
interface Version {
  readonly off: number
  readonly index: number
  readonly indices: number
  readonly cells: readonly Cell[]
}

/** One rigid thing in a page: a stretch of its corners and a row of its table. */
interface Piece {
  geometry: THREE.BufferGeometry
  material: THREE.Material
  paint: Paint
  sheet: Sheet
  slot: number
  vertex: number
  vertices: number
  /** As it was built. */
  readonly off: 0
  index: number
  indices: number
  /** Made of the same corners, simpler and simpler: for the eye and for shadow maps. */
  simpler: readonly Version[]
  shades: readonly Version[]
  /** Which of the simpler ones is in use, if any. */
  used: Version | null
  /** Changes of the geometry that have been taken in, and for how many pictures on end there have been some. */
  version: number
  changing: number
  /** Turned inside out by its scale, so its corners run the other way round. */
  mirrored: boolean
  readonly matrix: THREE.Matrix4
  /** Metres in one unit of its axes. */
  scale: number
  /** What its corners reach in its own axes, and where that is, for leaving it out of pictures that do not show it. */
  readonly bounds: THREE.Sphere
  readonly sphere: THREE.Sphere
  /** The same as boxes, which tell better how near something long is. */
  readonly room: THREE.Box3
  readonly box: THREE.Box3
  /** Large things are sorted into cells: their triangles in the order of the page. */
  readonly cells: readonly Cell[]
  readonly order: Uint32Array | null
  casts: boolean
  takes: boolean
  shown: boolean
  /** Number of the picture it was last met in. */
  met: number
  /** Distance to the viewer, squared. */
  away: number
}

/** All pieces of a page with the same surface: one call. */
class Sheet extends RangedMesh<THREE.ShaderMaterial> {
  /** Those the viewer sees, nearest first. */
  readonly seen: Piece[] = []
  /** Pieces that carry this surface. */
  users = 0

  /** Nearer pieces hide what lies behind them, so they are drawn first. Hardly anything changes places from one picture to the next. */
  lay(): void {
    const { seen } = this
    for (let i = 1; i < seen.length; i++) {
      const piece = seen[i] as Piece
      let k = i - 1
      for (; k >= 0 && (seen[k] as Piece).away > piece.away; k--) seen[k + 1] = seen[k] as Piece
      seen[k + 1] = piece
    }
    this.visible = seen.length > 0
    this.begin()
    for (const piece of seen) stretch(this, piece, piece.used ?? piece, FRUSTUM)
  }
}

/** Has drawn what a frustum catches of a version of a piece. */
function stretch(mesh: RangedMesh, piece: Piece, { index, indices, cells }: Version, frustum: THREE.Frustum): void {
  const { start, count } = piece.geometry.drawRange
  if (start > 0 || count < piece.indices) {
    // It is being drawn stroke by stroke, which only the thing itself can be.
    mesh.stretch(piece.index + start, Math.min(count, piece.indices - start), 0)
    return
  }
  if (cells.length === 0) {
    mesh.stretch(index, indices, 0)
    return
  }
  let first = true
  for (const cell of cells) {
    if (!frustum.intersectsSphere(cell.sphere)) continue
    mesh.stretch(index + cell.start, cell.count, first ? 0 : ALONG)
    first = false
  }
}

/** A stretch of graphics memory shared by many pieces. */
class Page {
  readonly geometry = new THREE.BufferGeometry()
  readonly pieces = new Set<Piece>()
  readonly sheets = new Map<string, Sheet>()
  private readonly vertices: Room
  private readonly indices: Room
  private readonly slots: Room
  private readonly position: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly color: THREE.BufferAttribute
  private readonly tag: THREE.BufferAttribute
  private readonly index: THREE.BufferAttribute
  private readonly table: THREE.DataTexture
  private readonly rows: Float32Array
  private readonly stale = new Set<number>()
  private readonly caster: RangedMesh
  /** The table lies on the graphics card, so that from now on only rows that change have to be sent. */
  private sent = false

  constructor(
    private readonly group: THREE.Group,
    vertices: number,
    indices: number,
    pieces: number,
  ) {
    this.vertices = new Room(vertices)
    this.indices = new Room(indices)
    const lines = Math.ceil(pieces / PIECE.row)
    this.slots = new Room(lines * PIECE.row)
    this.position = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
    this.normal = new THREE.BufferAttribute(new Int8Array(vertices * 4), 4, true)
    this.color = new THREE.BufferAttribute(new Uint8Array(vertices * 4), 4, true)
    this.tag = new THREE.BufferAttribute(new Float32Array(vertices * 2), 2)
    this.index = new THREE.BufferAttribute(new Uint32Array(indices), 1)
    this.geometry.setAttribute('position', this.position)
    this.geometry.setAttribute('normal', this.normal)
    this.geometry.setAttribute('color', this.color)
    this.geometry.setAttribute('tag', this.tag)
    this.geometry.setIndex(this.index)
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Number.POSITIVE_INFINITY)
    this.rows = new Float32Array(lines * PIECE.row * PIECE.texels * 4)
    this.table = new THREE.DataTexture(this.rows, PIECE.row * PIECE.texels, lines, THREE.RGBAFormat, THREE.FloatType)
    this.table.onUpdate = () => {
      this.sent = true
    }
    this.table.needsUpdate = true
    this.caster = new RangedMesh(this.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    this.caster.name = 'bundle shade'
    this.caster.castShadow = true
    this.caster.layers.set(CASTER_LAYER)
    this.caster.customDepthMaterial = bundledShade({ value: this.table })
    this.caster.onBeforeShadow = (_renderer, _object, _camera, light) => this.cast(light)
    group.add(this.caster)
  }

  /** Takes a piece in; false when there is no room left for it. */
  take(piece: Omit<Piece, 'sheet' | 'slot' | 'vertex' | 'index'>): Piece | null {
    const vertex = this.vertices.take(piece.vertices)
    const index = vertex === null ? null : this.indices.take(piece.indices)
    const slot = index === null ? null : this.slots.take(1)
    if (vertex === null || index === null || slot === null) {
      if (vertex !== null) this.vertices.give(vertex, piece.vertices)
      if (index !== null) this.indices.give(index, piece.indices)
      return null
    }
    const taken: Piece = Object.assign(piece, { vertex, index, slot, sheet: this.sheetOf(piece.paint) })
    taken.sheet.users++
    this.pieces.add(taken)
    this.copy(taken)
    this.write(taken)
    return taken
  }

  drop(piece: Piece): void {
    if (!this.pieces.delete(piece)) return
    this.forget(piece)
    this.vertices.give(piece.vertex, piece.vertices)
    this.indices.give(piece.index, piece.indices)
    this.slots.give(piece.slot, 1)
    this.leave(piece.sheet)
  }

  /** Moves a piece to the surface it has now. */
  dye(piece: Piece): void {
    const { sheet } = piece
    piece.sheet = this.sheetOf(piece.paint)
    piece.sheet.users++
    this.leave(sheet)
    this.copy(piece)
    this.write(piece)
  }

  private leave(sheet: Sheet): void {
    sheet.users--
    if (sheet.users > 0) return
    sheet.visible = false
    sheet.seen.length = 0
  }

  private sheetOf(paint: Paint): Sheet {
    const key = `${paint.pattern}|${paint.local}|${paint.side}`
    const known = this.sheets.get(key)
    if (known) return known
    const sheet = new Sheet(this.geometry, bundledInk(paint, { value: this.table }))
    sheet.name = `bundle ${key}`
    sheet.receiveShadow = true
    sheet.visible = false
    this.sheets.set(key, sheet)
    this.group.add(sheet)
    return sheet
  }

  /** Chooses what throws a shadow into the map a light camera draws. */
  private cast(light: THREE.Camera): void {
    const beam = beamOf(light)
    const frustum = beam ?? FRUSTUM.setFromProjectionMatrix(PROJECTION.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse))
    const off = beam?.off ?? 0
    this.caster.begin()
    for (const piece of this.pieces) {
      if (piece.shown && piece.casts && frustum.intersectsSphere(piece.sphere)) stretch(this.caster, piece, simplest(piece.shades, off / piece.scale, null) ?? piece, frustum)
    }
  }

  /** The corners of a piece as they stand in the page. */
  shape({ vertex, vertices, index, indices, scale }: Piece): Shape {
    const cut = <A extends ArrayLike<number>>(list: { slice(from: number, to: number): unknown }, wide: number): A => list.slice(vertex * wide, (vertex + vertices) * wide) as A
    const tags = this.tag.array
    return {
      position: cut<Float32Array>(this.position.array, 3),
      normal: cut<Int8Array>(this.normal.array, 4),
      color: cut<Uint8Array>(this.color.array, 4),
      part: Float32Array.from({ length: vertices }, (_, i) => tags[(vertex + i) * 2] as number),
      pull: null,
      index: Uint32Array.from({ length: Math.floor(indices / 3) * 3 }, (_, i) => (this.index.array[index + i] as number) - vertex),
      scale,
    }
  }

  /** Takes in what has been carved out of a piece; returns how many corner numbers that were. */
  refine(piece: Piece, { whole, seen, shade }: Carving): number {
    this.forget(piece)
    this.list(piece, piece.index, whole, null)
    piece.simpler = this.versions(piece, seen, OFF.seen)
    piece.shades = this.versions(piece, shade, OFF.shade)
    enclose(piece)
    return [whole, ...seen, ...shade].reduce((sum, list) => sum + list.length, 0)
  }

  /** Lets go of the simpler versions of a piece. */
  forget(piece: Piece): void {
    for (const { index, indices } of [...piece.simpler, ...piece.shades]) this.indices.give(index, indices)
    piece.simpler = piece.shades = []
    piece.used = null
  }

  /** Finds room for versions. One that hardly saves anything, or that nothing is left for, is not kept. */
  private versions(piece: Piece, lists: readonly Uint32Array[], offs: readonly number[]): Version[] {
    const versions: Version[] = []
    let least = piece.indices
    lists.forEach((list, i) => {
      if (list.length > least * (1 - WORTH.saving)) return
      const index = this.indices.take(list.length)
      if (index === null) return
      least = list.length
      const { cells, order } = split(piece.geometry, list, piece.bounds, piece.scale)
      this.list(piece, index, list, order)
      versions.push({ off: (offs[i] as number) / piece.scale, index, indices: list.length, cells })
    })
    return versions
  }

  /** Writes corners of a piece into the list of the page, triangle by triangle, in an order of their own if there is one. */
  private list({ vertex }: Piece, start: number, corners: Uint32Array, order: Uint32Array | null): void {
    const list = this.index.array
    for (let i = 0; i < corners.length; i++) list[start + i] = vertex + (corners[order ? (order[Math.floor(i / 3)] as number) * 3 + (i % 3) : i] as number)
    this.index.addUpdateRange(start, corners.length)
    this.index.needsUpdate = true
  }

  /** Copies the corners of a piece into the page. */
  copy(piece: Piece): void {
    const { geometry, vertex, vertices, index, indices, order } = piece
    const position = geometry.getAttribute('position')
    const normal = geometry.getAttribute('normal')
    const color = piece.paint.vertexColors ? geometry.getAttribute('color') : undefined
    const part = geometry.getAttribute('part')
    const own = geometry.getIndex()
    const at = this.position.array
    const facing = this.normal.array
    const dye = this.color.array
    const tags = this.tag.array
    const [r, g, b] = piece.paint.color.toArray().map((c) => c * 255) as [number, number, number]
    for (let i = 0; i < vertices; i++) {
      const o = vertex + i
      at[o * 3] = position.getX(i)
      at[o * 3 + 1] = position.getY(i)
      at[o * 3 + 2] = position.getZ(i)
      const nx = normal.getX(i)
      const ny = normal.getY(i)
      const nz = normal.getZ(i)
      const long = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
      facing[o * 4] = Math.round(nx * long)
      facing[o * 4 + 1] = Math.round(ny * long)
      facing[o * 4 + 2] = Math.round(nz * long)
      dye[o * 4] = Math.min(255, Math.round(r * (color ? color.getX(i) : 1)))
      dye[o * 4 + 1] = Math.min(255, Math.round(g * (color ? color.getY(i) : 1)))
      dye[o * 4 + 2] = Math.min(255, Math.round(b * (color ? color.getZ(i) : 1)))
      dye[o * 4 + 3] = 255
      tags[o * 2] = part ? part.getX(i) : 0
      tags[o * 2 + 1] = piece.slot
    }
    const list = this.index.array
    // Mirrored pieces would be seen from inside: their triangles are turned round.
    const [second, third] = piece.mirrored ? [2, 1] : [1, 2]
    for (let t = 0; t * 3 + 2 < indices; t++) {
      const i = (order ? (order[t] as number) : t) * 3
      list[index + t * 3] = vertex + (own ? own.getX(i) : i)
      list[index + t * 3 + 1] = vertex + (own ? own.getX(i + second) : i + second)
      list[index + t * 3 + 2] = vertex + (own ? own.getX(i + third) : i + third)
    }
    for (const attribute of [this.position, this.normal, this.color, this.tag]) {
      attribute.addUpdateRange(vertex * attribute.itemSize, vertices * attribute.itemSize)
      attribute.needsUpdate = true
    }
    this.index.addUpdateRange(index, indices)
    this.index.needsUpdate = true
  }

  /** Writes place and paint of a piece into the table. */
  write(piece: Piece): void {
    const m = piece.matrix.elements
    const { glow, scale, hatch, line, flow, sway, joined } = piece.paint
    const o = piece.slot * PIECE.texels * 4
    const { rows } = this
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) rows[o + row * 4 + k] = m[k * 4 + row] as number
    rows[o + 12] = scale
    rows[o + 13] = hatch
    rows[o + 14] = line
    rows[o + 15] = glow
    rows[o + 16] = flow[0]
    rows[o + 17] = flow[1]
    rows[o + 18] = sway
    rows[o + 19] = (piece.takes ? 1 : 0) + (joined ? 2 : 0)
    this.stale.add(Math.floor(piece.slot / PIECE.row))
  }

  /** Hands the rows that have changed to the graphics card. */
  upload(): void {
    if (this.stale.size === 0) return
    const wide = PIECE.row * PIECE.texels * 4
    if (this.sent) for (const line of this.stale) this.table.addUpdateRange(line * wide, wide)
    this.table.needsUpdate = true
    this.stale.clear()
  }

  /** The graphics card has forgotten everything. */
  resend(): void {
    this.sent = false
    this.table.clearUpdateRanges()
    this.table.needsUpdate = true
  }

  dispose(): void {
    for (const sheet of this.sheets.values()) {
      this.group.remove(sheet)
      sheet.material.dispose()
    }
    this.group.remove(this.caster)
    this.caster.material.dispose()
    this.caster.customDepthMaterial?.dispose()
    this.geometry.dispose()
    this.table.dispose()
  }
}

const FRUSTUM = new THREE.Frustum()
const PROJECTION = new THREE.Matrix4()
const EYE = new THREE.Vector3()
const CORNER = new THREE.Vector3()
const UNTOUCHED = THREE.Object3D.prototype

function isMesh(object: THREE.Object3D): object is THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]> {
  return 'isMesh' in object
}

/**
 * Whether a mesh can be drawn together with others: a rigid body in one plain ink, without hooks of its own.
 * Everything else is left to three.js.
 */
function canJoin(object: THREE.Object3D): object is Drawn {
  if (!isMesh(object) || 'isSkinnedMesh' in object || 'isInstancedMesh' in object || 'isBatchedMesh' in object) return false
  const { material, geometry } = object
  if (Array.isArray(material)) return false
  const paint = paintOf(material)
  if (!paint || paint.tinted) return false
  if (object.layers.mask !== 1 || object.renderOrder !== 0 || object.morphTargetInfluences) return false
  if (object.onBeforeRender !== UNTOUCHED.onBeforeRender || object.onAfterRender !== UNTOUCHED.onAfterRender || object.onBeforeShadow !== UNTOUCHED.onBeforeShadow || object.customDepthMaterial) return false
  return Boolean(geometry.attributes['position'] && geometry.attributes['normal'])
}

/**
 * Draws everything rigid in a scene with one call per kind of surface, whatever its colour, and takes only what
 * the viewer or the light can see. Whoever builds things need not know: meshes stay where they are, may move,
 * hide or change their paint, and look the same as if they were drawn one by one.
 */
export class Bundle {
  /** Belongs into the scene. */
  readonly group = new THREE.Group()
  private readonly pages: Page[] = []
  private readonly pageOf = new Map<Piece, Page>()
  private readonly known = new Map<Drawn, Piece>()
  private readonly newcomers: Drawn[] = []
  /** Meshes that stay with three.js because their corners never rest. */
  private readonly restless = new WeakSet<THREE.Object3D>()
  private readonly loners: Loners
  /** Pieces that simpler versions have still to be carved of, and those that have come back. */
  private readonly rough: Piece[] = []
  private readonly carved: { readonly piece: Piece; readonly version: number; readonly carving: Carving }[] = []
  private picture = 0

  constructor(private readonly carver: Pick<Carver, 'order' | 'idle' | 'dispose'> = new Carver()) {
    this.loners = new Loners(carver)
    this.group.name = 'bundle'
    this.group.matrixAutoUpdate = false
  }

  /**
   * Takes in what a scene shows now and chooses what a camera sees of it in a picture of so many lines.
   * Belongs right before the scene is drawn, when its matrices are up to date.
   */
  gather(scene: THREE.Object3D, camera: THREE.Camera, lines: number): void {
    this.picture++
    this.carve()
    this.visit(scene)
    this.welcome(this.newcomers.splice(0), true)
    for (const [mesh, piece] of this.known) {
      piece.shown = piece.met === this.picture
      if (this.picture - piece.met > FORGOTTEN) this.forget(mesh, piece)
    }
    this.look(camera, pixelOf(camera, lines))
    for (const page of this.pages) page.upload()
  }

  /** Prepares what is drawn on its own for a shadow map that shows nothing finer than `off` metres. Belongs right before the map is drawn. */
  shade(off: number): void {
    this.loners.shade(off)
  }

  /** Gives the meshes back to everybody else. Belongs right after the scene is drawn. */
  release(): void {
    for (const mesh of this.known.keys()) mesh.layers.mask = 1
    this.loners.release()
  }

  /**
   * Takes in things that never move, change or vanish, and removes them from the scene: from now on nobody has
   * to look after them. Something with parts that cannot be drawn together with others stays as it is.
   * Returns what takes them away again.
   */
  weld(objects: readonly THREE.Object3D[]): () => void {
    const meshes: Drawn[] = []
    for (const object of objects) {
      object.updateWorldMatrix(true, true)
      const own: Drawn[] = []
      let whole = true
      object.traverseVisible((o) => {
        const piece = 'isMesh' in o ? this.known.get(o as Drawn) : undefined
        if (piece) this.forget(o as Drawn, piece)
        if (canJoin(o)) own.push(o)
        else if ('material' in o) whole = false
      })
      if (!whole) continue
      object.removeFromParent()
      meshes.push(...own)
    }
    const pieces = this.welcome(meshes, false)
    return () => {
      for (const piece of pieces) this.drop(piece)
    }
  }

  /** Everything has its simpler shapes, so that a picture costs what it will cost from now on. */
  get settled(): boolean {
    return this.rough.length === 0 && this.carved.length === 0 && this.carver.idle
  }

  /** Sends everything again, after the graphics card has lost it. */
  resend(): void {
    for (const page of this.pages) page.resend()
  }

  dispose(): void {
    this.release()
    this.carver.dispose()
    for (const page of this.pages.splice(0)) page.dispose()
    this.known.clear()
    this.pageOf.clear()
    this.group.removeFromParent()
  }

  private visit(object: THREE.Object3D): void {
    if (!object.visible || object === this.group) return
    if ('isMesh' in object) this.meet(object as Drawn)
    for (const child of object.children) this.visit(child)
  }

  /** Brings a piece up to date with its mesh. */
  private meet(mesh: Drawn): void {
    const piece = this.known.get(mesh)
    if (!piece) {
      if (canJoin(mesh) && !this.restless.has(mesh)) this.newcomers.push(mesh)
      else this.loners.meet(mesh)
      return
    }
    const page = this.pageOf.get(piece) as Page
    if (mesh.material !== piece.material || mesh.geometry !== piece.geometry || mesh.layers.mask !== 1) {
      const paint = canJoin(mesh) ? paintOf(mesh.material) : undefined
      if (!paint || mesh.geometry !== piece.geometry) {
        this.forget(mesh, piece)
        if (paint) this.newcomers.push(mesh)
        return
      }
      piece.material = mesh.material
      piece.paint = paint
      page.dye(piece)
    }
    const version = versionOf(piece.geometry)
    const moved = !piece.matrix.equals(mesh.matrixWorld)
    if (moved) piece.matrix.copy(mesh.matrixWorld)
    const mirrored = moved ? piece.matrix.determinant() < 0 : piece.mirrored
    piece.changing = version === piece.version ? 0 : piece.changing + 1
    if (piece.changing > RESTLESS.pictures && piece.vertices > RESTLESS.vertices) {
      this.restless.add(mesh)
      this.forget(mesh, piece)
      return
    }
    if (version !== piece.version || mirrored !== piece.mirrored) {
      const { geometry } = piece
      if (geometry.attributes['position']?.count !== piece.vertices || cornersOf(geometry) !== piece.indices) {
        this.forget(mesh, piece)
        this.newcomers.push(mesh)
        return
      }
      page.forget(piece)
      if (version !== piece.version) measure(piece)
      piece.version = version
      piece.mirrored = mirrored
      page.copy(piece)
    }
    if (moved || mesh.receiveShadow !== piece.takes) {
      piece.takes = mesh.receiveShadow
      page.write(piece)
    }
    if (moved) enclose(piece)
    piece.casts = mesh.castShadow
    piece.met = this.picture
    mesh.layers.mask = 0
  }

  /** Has carved what came in lately, and takes in what has been carved: a little between any two pictures. */
  private carve(): void {
    for (let left = BITE; left > 0 && this.rough.length > 0; ) {
      const piece = this.rough.shift() as Piece
      const page = this.pageOf.get(piece)
      if (!page || piece.changing > 0) continue
      const { version } = piece
      this.carver.order(page.shape(piece), (carving) => this.carved.push({ piece, version, carving }))
      left -= piece.vertices
    }
    for (let left = BITE; left > 0 && this.carved.length > 0; ) {
      const { piece, version, carving } = this.carved.shift() as (typeof this.carved)[number]
      if (piece.version === version) left -= this.pageOf.get(piece)?.refine(piece, carving) ?? 0
    }
  }

  /** Finds room for new pieces, all at once so that things that arrive together share a page. */
  private welcome(meshes: readonly Drawn[], alive: boolean): Piece[] {
    if (meshes.length === 0) return []
    const drafts = meshes.map((mesh) => {
      const { geometry, material } = mesh
      const matrix = mesh.matrixWorld.clone()
      const scale = matrix.getMaxScaleOnAxis()
      const room = new THREE.Box3()
      const bounds = bound(geometry, new THREE.Sphere(), { box: room })
      const draft = {
        geometry,
        material,
        paint: paintOf(material) as Paint,
        off: 0 as const,
        simpler: [],
        shades: [],
        used: null,
        vertices: (geometry.attributes['position'] as THREE.BufferAttribute).count,
        indices: cornersOf(geometry),
        version: versionOf(geometry),
        changing: 0,
        mirrored: matrix.determinant() < 0,
        matrix,
        scale,
        bounds,
        sphere: new THREE.Sphere(),
        room,
        box: new THREE.Box3(),
        ...split(geometry, listOf(geometry), bounds, scale),
        casts: mesh.castShadow,
        takes: mesh.receiveShadow,
        shown: true,
        met: this.picture,
        away: 0,
      }
      enclose(draft)
      return draft
    })
    const pieces: Piece[] = []
    let vertices = 0
    let indices = 0
    for (const d of drafts) {
      vertices += d.vertices
      indices += d.indices
    }
    drafts.forEach((draft, i) => {
      let piece: Piece | null = null
      for (const page of this.pages) {
        piece = page.take(draft)
        if (piece) {
          this.pageOf.set(piece, page)
          break
        }
      }
      if (!piece) {
        const page = new Page(this.group, Math.max(PAGE.vertices, Math.ceil(vertices * SPARE)), Math.max(PAGE.indices, Math.ceil(indices * SPARE * VERSIONS)), Math.max(PAGE.pieces, Math.ceil((drafts.length - i) * SPARE)))
        this.pages.push(page)
        piece = page.take(draft) as Piece
        this.pageOf.set(piece, page)
      }
      vertices -= draft.vertices
      indices -= draft.indices
      pieces.push(piece)
      if (piece.indices >= WORTH.triangles * 3) this.rough.push(piece)
      if (!alive) return
      const mesh = meshes[i] as Drawn
      this.known.set(mesh, piece)
      mesh.layers.mask = 0
    })
    return pieces
  }

  private forget(mesh: Drawn, piece: Piece): void {
    this.known.delete(mesh)
    if (mesh.layers.mask === 0) mesh.layers.mask = 1
    this.drop(piece)
  }

  private drop(piece: Piece): void {
    const page = this.pageOf.get(piece)
    if (!page) return
    this.pageOf.delete(piece)
    page.drop(piece)
    if (page.pieces.size > 0) return
    page.dispose()
    this.pages.splice(this.pages.indexOf(page), 1)
  }

  /** Lists what a camera sees, sheet by sheet, and as simply as nobody can tell; `pixel` is the size of one at a distance of a metre. */
  private look(camera: THREE.Camera, pixel: number): void {
    FRUSTUM.setFromProjectionMatrix(PROJECTION.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    EYE.setFromMatrixPosition(camera.matrixWorld)
    this.loners.show(EYE, pixel)
    const tiny = (TINY * pixel) ** 2
    for (const page of this.pages) {
      for (const sheet of page.sheets.values()) sheet.seen.length = 0
      for (const piece of page.pieces) {
        const { sphere } = piece
        if (!piece.shown || !FRUSTUM.intersectsSphere(sphere)) continue
        piece.away = EYE.distanceToSquared(sphere.center)
        if (sphere.radius * sphere.radius < piece.away * tiny) continue
        if (piece.simpler.length > 0) piece.used = simplest(piece.simpler, (UNSEEN * pixel * piece.box.distanceToPoint(EYE)) / piece.scale, piece.used)
        piece.sheet.seen.push(piece)
      }
      for (const sheet of page.sheets.values()) sheet.lay()
    }
  }
}

function cornersOf(geometry: THREE.BufferGeometry): number {
  return geometry.index?.count ?? (geometry.attributes['position'] as THREE.BufferAttribute).count
}

/** The corners of a geometry, triangle by triangle. */
function listOf(geometry: THREE.BufferGeometry): Uint32Array {
  const own = geometry.getIndex()
  return Uint32Array.from({ length: cornersOf(geometry) }, (_, i) => own?.getX(i) ?? i)
}

/** Corners of a stretch of triangles in a given order. */
function cornersIn(corners: Uint32Array, order: Uint32Array, start: number, count: number): Uint32Array {
  return Uint32Array.from({ length: count }, (_, k) => corners[(order[Math.floor((start + k) / 3)] as number) * 3 + (k % 3)] as number)
}

/** Sorts triangles of something large into cells, so that a part of it that nobody sees can be left out. */
function split(geometry: THREE.BufferGeometry, corners: Uint32Array, { center, radius }: THREE.Sphere, scale: number): Pick<Piece, 'cells' | 'order'> {
  const triangles = Math.floor(corners.length / 3)
  if (radius * scale < LARGE.radius || triangles < LARGE.triangles) return { cells: [], order: null }
  const at = geometry.attributes['position'] as THREE.BufferAttribute
  const size = LARGE.cell / scale
  const heaps = new Map<string, number[]>()
  const middle = new THREE.Vector3()
  for (let t = 0; t < triangles; t++) {
    middle.set(0, 0, 0)
    for (let k = 0; k < 3; k++) middle.add(CORNER.fromBufferAttribute(at, corners[t * 3 + k] as number))
    middle.multiplyScalar(1 / 3).sub(center).multiplyScalar(1 / size).round()
    const key = `${middle.x} ${middle.y} ${middle.z}`
    const heap = heaps.get(key)
    if (heap) heap.push(t)
    else heaps.set(key, [t])
  }
  const order = Uint32Array.from([...heaps.values()].flat())
  let start = 0
  const cells = [...heaps.values()].map((heap) => {
    const count = heap.length * 3
    const cell: Cell = { start, count, bounds: bound(geometry, new THREE.Sphere(), { some: cornersIn(corners, order, start, count) }), sphere: new THREE.Sphere() }
    start += count
    return cell
  })
  return { cells, order }
}

/** Takes in where the corners of a piece have got to. */
function measure(piece: Piece): void {
  const { geometry, bounds, room, cells, order } = piece
  bound(geometry, bounds, { box: room })
  const corners = order && listOf(geometry)
  if (corners) for (const { start, count, bounds: own } of cells) bound(geometry, own, { some: cornersIn(corners, order, start, count) })
  enclose(piece)
}

/** Brings the place of a piece in the world up to date. What sways in the wind may lean out of its bounds. */
function enclose(piece: Pick<Piece, 'bounds' | 'matrix' | 'scale' | 'sphere' | 'room' | 'box' | 'paint' | 'cells' | 'simpler' | 'shades'>): void {
  const { bounds, matrix, sphere, room, box, paint, cells, simpler, shades } = piece
  const lean = leaning(paint.sway)
  piece.scale = matrix.getMaxScaleOnAxis()
  box.copy(room).applyMatrix4(matrix)
  sphere.copy(bounds).applyMatrix4(matrix)
  sphere.radius *= lean
  if (cells.length === 0) return
  for (const version of [{ cells }, ...simpler, ...shades]) {
    for (const cell of version.cells) {
      cell.sphere.copy(cell.bounds).applyMatrix4(matrix)
      cell.sphere.radius += sphere.radius * (lean - 1)
    }
  }
}
