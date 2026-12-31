import * as THREE from 'three'
import type { SunLight } from 'three/addons/lights/SunLight.js'

/** A light like the one three.js calls sun: parallel rays from its position towards the middle of the world. */
export type Sun = SunLight

/** Meshes in this layer throw shadows and are not seen themselves. */
export const CASTER_LAYER = 1

/** Half the side of the fine map as a share of the reach, and its limits in metres. */
const FINE = { share: 0.123, least: 8, most: 32 }
/** The coarse map as shares of the reach: half its side, and how far ahead of the viewer its middle lies. */
const COARSE = { half: 0.655, ahead: 0.42 }
/** Beyond this share of its half side a map fades into what comes after it; the shader below uses the same numbers. */
const FADE = { from: 0.86, to: 0.96 }
/** The coarse map is drawn at once when the fine one has moved this far from where it was at the last drawing, metres. */
const DRIFT = 1.5
/** Something in the world has jumped when more time than this passed between two pictures, seconds. */
const JUMP = 0.1
/** Tallest thing that throws a shadow onto a map from outside of it, metres. */
const TALL = 90
/** The sun is never taken to stand lower than this, as the sine of its height. */
const LOW = 0.09
/** How far a body may lie outside of the picture and still be drawn into a map, metres: a coarse map also serves the pictures after a turn. */
const MARGIN = { fine: 1.5, coarse: 40 }
/** The ground is felt out at so many distances along the edges of the picture, and may lie so much lower in between, metres. */
const FEEL = { steps: 8, deeper: 6 }

const X = new THREE.Vector3()
const Y = new THREE.Vector3()
const Z = new THREE.Vector3()
const P = new THREE.Vector3()
const LOOK = new THREE.Vector3()
const TURN = new THREE.Matrix4()
const ORIGIN = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
const NORTH = new THREE.Vector3(0, 0, 1)
const CORNERS = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const

/** Share of a texel by which a simpler shape may be off without its shadow telling. */
const UNSEEN = 0.65

/** Square of light that one map covers: a box in the axes of the light. Also decides what is worth drawing into it. */
class Beam extends THREE.Frustum {
  readonly right = new THREE.Vector3()
  readonly up = new THREE.Vector3()
  readonly back = new THREE.Vector3()
  x = 0
  y = 0
  z = 0
  half = 1
  above = 1
  below = 1
  /** Smaller bodies leave no mark on this map, metres. */
  least = 0
  /** Nothing finer than this shows on it, metres. */
  off = 0
  /** A finer map whose bodies this one leaves out: whoever is far enough inside of it is never looked for here. */
  finer: Beam | null = null
  /** Outline of what the viewer sees, across the light: for every side its normal and its distance. A shadow never leaves the outline of its body. */
  private readonly outline: { x: number; y: number; d: number }[] = []

  /** Takes in the outline of the picture: the hull around the corners of what is seen. */
  frame(corners: readonly THREE.Vector3[], margin: number): void {
    const flat = corners.map((c) => ({ x: this.right.dot(c), y: this.up.dot(c) }))
    this.outline.length = 0
    for (const a of flat) {
      for (const b of flat) {
        const length = Math.hypot(b.x - a.x, b.y - a.y)
        if (length < 1e-6) continue
        const x = (b.y - a.y) / length
        const y = (a.x - b.x) / length
        const d = x * a.x + y * a.y
        if (flat.every((c) => x * c.x + y * c.y <= d + 1e-4)) this.outline.push({ x, y, d: d + margin })
      }
    }
  }

  /** Whether a body lies so far inside that its shadow can only fall inside, too. */
  private holds(x: number, y: number, radius: number): boolean {
    const reach = this.half * FADE.from - DRIFT - radius
    return Math.abs(x - this.x) < reach && Math.abs(y - this.y) < reach
  }

  override intersectsSphere({ center, radius }: THREE.Sphere): boolean {
    if (radius < this.least) return false
    const x = this.right.dot(center)
    const y = this.up.dot(center)
    const z = this.back.dot(center) - this.z
    if (Math.abs(x - this.x) > this.half + radius || Math.abs(y - this.y) > this.half + radius) return false
    if (z - radius > this.above || z + radius < -this.below) return false
    for (const side of this.outline) if (side.x * x + side.y * y > side.d + radius) return false
    return !this.finer?.holds(x, y, radius)
  }
}

/**
 * The shadow of the sun in two maps that lie side by side: a fine one around the viewer that is drawn for
 * every picture, so that no shadow ever trails behind the feet it belongs to, and a coarse one for the land
 * beyond, which may be a few pictures old. The pipeline calls `plan` before every picture.
 */
export class SunShadow extends THREE.LightShadow<THREE.OrthographicCamera> {
  readonly isSunLightShadow = true
  /** Height of the ground, so that the maps lie where one looks. */
  ground: (x: number, z: number) => number = () => 0
  /** The coarse map is drawn again after so many pictures. */
  every = 2
  /** Called right before a map is drawn, with the size of what is too fine to show on it, metres. */
  onMap: (off: number) => void = () => undefined
  /** For the shader, map by map: offset along the surface in metres, offset in depth, and the size of a texel. */
  readonly _cascadeData = [new THREE.Vector4(), new THREE.Vector4()]
  private readonly cameras = [new THREE.OrthographicCamera(), new THREE.OrthographicCamera()] as const
  private readonly matrices = [new THREE.Matrix4(), new THREE.Matrix4()] as const
  private readonly beams = [new Beam(), new Beam()] as const
  private readonly tiles = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(1, 0, 1, 1)] as const
  private readonly extents = new THREE.Vector2(2, 1)
  private readonly sun = new THREE.Vector3()
  private faces = 2
  private age = Number.POSITIVE_INFINITY
  private time = 0
  /** Middle of the fine map when the coarse one was drawn last, in the axes of the light. */
  private readonly drawnAt = new THREE.Vector2()

  constructor() {
    super(new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 260))
    this.mapSize.set(2048, 2048)
    this.camera.layers.enable(CASTER_LAYER)
    this.beams[1].finer = this.beams[0]
  }

  /** Gives a sun this kind of shadow, with the size and the reach it had. The ink materials read no other. */
  static of(sun: Sun): SunShadow {
    if (sun.shadow instanceof SunShadow) return sun.shadow
    const shadow = new SunShadow()
    shadow.mapSize.copy(sun.shadow.mapSize)
    shadow.camera.far = sun.shadow.camera.far
    sun.shadow.dispose()
    sun.shadow = shadow
    return shadow
  }

  /** Both maps are drawn for the next picture, whatever their age. */
  renew(): void {
    this.age = Number.POSITIVE_INFINITY
  }

  /** Lays the maps for the next picture and decides which of them have to be drawn. */
  plan(sun: THREE.Vector3, view: THREE.PerspectiveCamera, time: number): void {
    const [fine, coarse] = this.beams
    const reach = this.camera.far
    Z.copy(sun).normalize()
    const turned = Z.distanceToSquared(this.sun) > 1e-10
    this.sun.copy(Z)
    TURN.lookAt(ORIGIN, P.copy(Z).negate(), Math.abs(Z.y) > 0.99 ? NORTH : UP).extractBasis(X, Y, Z)

    const eye = P.setFromMatrixPosition(view.matrixWorld).clone()
    view.getWorldDirection(LOOK)
    const pitch = Math.asin(THREE.MathUtils.clamp(LOOK.y, -1, 1))
    const flat = Math.hypot(LOOK.x, LOOK.z) || 1
    const height = Math.max(0.5, eye.y - this.ground(eye.x, eye.z))
    // The fine map begins where the lower edge of the picture meets the ground.
    const down = THREE.MathUtils.clamp(THREE.MathUtils.degToRad(view.fov) / 2 - pitch, 0.07, 1.5)
    const foot = Math.min(height / Math.tan(down), 25 + height * 1.5)
    const half = THREE.MathUtils.clamp(reach * FINE.share, FINE.least, FINE.most)
    const focus = (ahead: number): THREE.Vector3 => {
      const x = eye.x + (LOOK.x / flat) * ahead
      const z = eye.z + (LOOK.z / flat) * ahead
      return P.set(x, this.ground(x, z), z)
    }
    /** Over flat ground a map reaches further than across the light: the lower the sun, the further. */
    const spread = Math.hypot(1, 1 / Math.max(LOW, Z.y))
    this.lay(0, focus(foot + half * 0.55), half)
    fine.frame(this.seen(view, eye, foot + half * (0.55 + spread)), MARGIN.fine)

    const moved = Math.max(Math.abs(fine.x - this.drawnAt.x), Math.abs(fine.y - this.drawnAt.y)) > DRIFT
    const fresh = !this.map || this.map.width !== this.mapSize.x * 2 || this.map.height !== this.mapSize.y
    this.age++
    const due = fresh || moved || turned || this.age >= this.every || Math.abs(time - this.time) > JUMP
    if (due) {
      this.lay(1, focus(reach * COARSE.ahead), reach * COARSE.half)
      coarse.frame(this.seen(view, eye, reach * (COARSE.ahead + COARSE.half * spread)), MARGIN.coarse)
      coarse.least = (coarse.half / this.mapSize.x) * 3
      this.drawnAt.set(fine.x, fine.y)
      this.age = 0
      this.time = time
    }
    this.faces = due ? 2 : 1
    if (this.map) {
      this.map.scissor.set(0, 0, this.mapSize.x, this.mapSize.y)
      this.map.scissorTest = !due
    }
  }

  /** The corners of what a viewer sees up to a distance. What lies in the ground is cut off: it would only call for bodies nobody sees the shadows of. */
  private seen(view: THREE.PerspectiveCamera, eye: THREE.Vector3, far: number): THREE.Vector3[] {
    let floor = this.ground(eye.x, eye.z)
    CORNERS.forEach((corner, i) => {
      corner.set(i === 1 || i === 2 ? 1 : -1, i > 1 ? 1 : -1, 1).unproject(view).sub(eye)
      corner.multiplyScalar(far / corner.dot(LOOK)).add(eye)
      for (const way of [corner, P.copy(LOOK).multiplyScalar(far).add(eye)]) {
        for (let k = 1; k <= FEEL.steps; k++) floor = Math.min(floor, this.ground(eye.x + ((way.x - eye.x) * k) / FEEL.steps, eye.z + ((way.z - eye.z) * k) / FEEL.steps))
      }
    })
    floor -= FEEL.deeper
    const corners = [eye]
    CORNERS.forEach((a, i) => {
      const b = CORNERS[(i + 1) % 4] as THREE.Vector3
      corners.push(a.y < floor ? eye.clone().lerp(a, (eye.y - floor) / (eye.y - a.y)) : a.clone())
      if (a.y < floor !== b.y < floor) corners.push(a.clone().lerp(b, (floor - a.y) / (b.y - a.y)))
    })
    return corners
  }

  /** Lays one map around a point of the ground. Its middle keeps to whole texels, so edges do not crawl while one walks. */
  private lay(index: 0 | 1, at: THREE.Vector3, half: number): void {
    const beam = this.beams[index]
    const camera = this.cameras[index]
    const texel = (half * 2) / this.mapSize.x
    beam.right.copy(X)
    beam.up.copy(Y)
    beam.back.copy(Z)
    beam.half = half
    beam.off = texel * UNSEEN
    beam.x = Math.round(X.dot(at) / texel) * texel
    beam.y = Math.round(Y.dot(at) / texel) * texel
    beam.z = Z.dot(at)
    // Flat ground lies askew in the light: the lower the sun, the deeper the box has to be.
    const rise = Math.max(LOW, Z.y)
    const slant = (half * Math.sqrt(1 - rise * rise)) / rise
    beam.above = slant + TALL / rise
    beam.below = slant + 80

    camera.position.copy(ORIGIN).addScaledVector(X, beam.x).addScaledVector(Y, beam.y).addScaledVector(Z, beam.z + beam.above)
    camera.quaternion.setFromRotationMatrix(TURN)
    camera.left = camera.bottom = -half
    camera.right = camera.top = half
    camera.near = 0
    camera.far = beam.above + beam.below
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    camera.userData['beam'] = beam

    this.matrices[index]
      .set(0.25, 0, 0, index === 0 ? 0.25 : 0.75, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
    ;(this._cascadeData[index] as THREE.Vector4).set(texel * 1.8, (0.02 + texel * 0.5) / camera.far, 0.5 / this.mapSize.x, 1 / this.mapSize.y)
  }

  /** How many maps the renderer has to draw now; both of them are read by the shaders in any case. */
  override getViewportCount(): number {
    return this.faces
  }

  /** The renderer has asked how many maps there are to draw, and draws them after this. */
  override updateMatrices(): void {
    this.faces = 2
  }

  override getCamera(index = 0): THREE.OrthographicCamera {
    return index === 0 ? this.cameras[0] : this.cameras[1]
  }

  getMatrix(index = 0): THREE.Matrix4 {
    return index === 0 ? this.matrices[0] : this.matrices[1]
  }

  override getFrustum(index = 0): THREE.Frustum {
    return index === 0 ? this.beams[0] : this.beams[1]
  }

  /** The renderer asks for this once for every map, right before it draws it. */
  override getViewport(index: number): THREE.Vector4 {
    this.onMap(index === 0 ? this.beams[0].off : this.beams[1].off)
    return index === 0 ? this.tiles[0] : this.tiles[1]
  }

  override getFrameExtents(): THREE.Vector2 {
    return this.extents
  }
}

/** What a map shows of the world, and nothing finer than `off` metres, for bodies that decide themselves which of their parts they draw into it. */
export function beamOf(camera: THREE.Camera): (THREE.Frustum & { readonly off: number }) | null {
  const beam: unknown = camera.userData['beam']
  return beam instanceof Beam ? beam : null
}

/** Reads the two maps: `sunlit` is 1 in the sun and 0 in shade. Belongs after `lights_pars_begin`. */
export const GLSL_SUNLIT = /* glsl */ `
#if defined(USE_SHADOWMAP) && NUM_SUN_LIGHT_SHADOWS > 0
  uniform highp sampler2DShadow sunShadowMap[NUM_SUN_LIGHT_SHADOWS];
  uniform mat4 sunShadowMatrix[NUM_SUN_LIGHT_SHADOWS * 2];
  uniform vec4 sunShadowCascade[NUM_SUN_LIGHT_SHADOWS * 2];
  /* four soft taps on the corners of a texel: smooth and free of grain, so that the edge drawn along it stays a clean line */
  float sunTaps(vec3 at, vec2 texel){
    vec4 o = vec4(texel, -texel) * .55;
    return .25 * (textureLod(sunShadowMap[0], vec3(at.xy + o.xy, at.z), 0.) + textureLod(sunShadowMap[0], vec3(at.xy + o.zy, at.z), 0.)
      + textureLod(sunShadowMap[0], vec3(at.xy + o.xw, at.z), 0.) + textureLod(sunShadowMap[0], vec3(at.xy + o.zw, at.z), 0.));
  }
#endif
float sunlit(vec3 p, vec3 n){
  #if defined(USE_SHADOWMAP) && NUM_SUN_LIGHT_SHADOWS > 0
    vec3 a = (sunShadowMatrix[0] * vec4(p + n * sunShadowCascade[0].x, 1.)).xyz;
    vec2 ea = abs(vec2(a.x * 4. - 1., a.y * 2. - 1.));
    float fine = 1. - smoothstep(${FADE.from}, ${FADE.to}, max(ea.x, ea.y));
    float near = 1., far = 1.;
    if(fine > 0.) near = sunTaps(vec3(a.xy, a.z - sunShadowCascade[0].y), sunShadowCascade[0].zw);
    if(fine < 1.){
      vec3 b = (sunShadowMatrix[1] * vec4(p + n * sunShadowCascade[1].x, 1.)).xyz;
      vec2 eb = abs(vec2(b.x * 4. - 3., b.y * 2. - 1.));
      float coarse = 1. - smoothstep(${FADE.from}, ${FADE.to}, max(eb.x, eb.y));
      if(coarse > 0.) far = mix(1., sunTaps(vec3(b.xy, b.z - sunShadowCascade[1].y), sunShadowCascade[1].zw), coarse);
    }
    /* half in shade counts as shade: what is as thin as a texel, a leg or a rope, would throw no shadow otherwise */
    return max(0., mix(far, near, fine) * 1.333 - .333);
  #else
    return 1.;
  #endif
}
`
