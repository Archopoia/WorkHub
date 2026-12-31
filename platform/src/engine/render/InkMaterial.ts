import * as THREE from 'three'
import { GLSL_HASH, GLSL_PACK, GLSL_STROKES } from './glsl'
import { GLSL_SUNLIT } from './SunShadow'

/**
 * Surface drawings that a material can carry. They are inked in world or object space,
 * so a plain box reads as masonry, planks or cloth without any texture.
 */
export type InkPattern = 'plain' | 'stone' | 'brick' | 'plank' | 'metal' | 'cloth' | 'strata' | 'thatch' | 'tile' | 'bone' | 'leaf' | 'water' | 'fall' | 'plaster'

export interface InkOptions {
  color?: THREE.ColorRepresentation
  pattern?: InkPattern
  /** World size of the pattern in metres (block height, plank width...). */
  scale?: number
  /** How strongly shade is hatched, 0..1. */
  hatch?: number
  /** Multiplier for contour lines around and inside this surface, 0..1. */
  line?: number
  /** 1 = drawn as pure flat light (lamps, signals), ignores shading. */
  glow?: number
  vertexColors?: boolean
  side?: THREE.Side
  /** Pattern follows the object instead of the world (moving things). */
  local?: boolean
  /** Sway in the wind, metres at the top of a 1 m high object. */
  sway?: number
  /** Direction and speed (m/s) in which drawn water moves, world x and z. */
  flow?: readonly [number, number]
  /** Every copy in an instanced mesh brings a tint of its own. */
  tinted?: boolean
  /** All pieces count as one surface: no line runs where they meet. Water does so unless it is told otherwise. */
  joined?: boolean
}

const PATTERNS: Record<InkPattern, number> = {
  plain: 0,
  stone: 1,
  brick: 2,
  plank: 3,
  metal: 4,
  cloth: 5,
  strata: 6,
  thatch: 7,
  tile: 8,
  bone: 9,
  leaf: 10,
  water: 11,
  fall: 12,
  plaster: 13,
}

/** Time and wind shared by every ink material. */
export const inkGlobals = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(0.86, 0.51) },
}

/** Texels that one piece of a bundle takes in its table, and pieces side by side in one row of it. */
export const PIECE = { texels: 5, row: 128 }

/** Vertex stage of a bundle: what the table says about the piece of this vertex. Texels 0 to 2 hold its place, 3 scale, hatch, line and glow, 4 flow, sway and two marks: 1 when it takes shadows, 2 when it is joined. */
const GLSL_PIECE = /* glsl */ `
uniform highp sampler2D tPieces;
attribute vec2 tag;   /* part, piece */
vec4 pieceTexel(int k){ int i = int(tag.y + .5); return texelFetch(tPieces, ivec2((i % ${PIECE.row}) * ${PIECE.texels} + k, i / ${PIECE.row}), 0); }
`

const GLSL_SWAY = /* glsl */ `
uniform float uTime;
uniform vec2 uWind;
vec2 swayed(vec3 p, vec3 origin, float sway){
  float lift = max(0., p.y - origin.y);
  float ph = dot(origin.xz, vec2(.13, .17)) + uTime * 1.7;
  return p.xz + uWind * sway * lift * (.55 + .45 * sin(ph) + .25 * sin(ph * 2.7 + 1.3));
}
`

const VERTEX = /* glsl */ `
#include <common>
${GLSL_SWAY}
#ifdef INK_BUNDLE
  ${GLSL_PIECE}
  varying vec4 vPen;
  varying vec3 vMore;
#else
  #include <skinning_pars_vertex>
  uniform float uSway;
  uniform bool uJoined;
  attribute float part;
#endif
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying float vInk;
#ifdef USE_COLOR
  varying vec3 vTint;
#endif
#if defined(USE_INSTANCING_COLOR)
  varying vec3 vInstTint;
#endif
${GLSL_HASH}
void main(){
  #ifdef INK_BUNDLE
    vec4 row0 = pieceTexel(0), row1 = pieceTexel(1), row2 = pieceTexel(2), more = pieceTexel(4);
    vPen = pieceTexel(3);
    vMore = vec3(more.xy, mod(more.w, 2.));
    float part = tag.x, sway = more.z;
    bool joined = more.w > 1.5;
    vec3 origin = vec3(row0.w, row1.w, row2.w);
    vec4 here = vec4(position, 1.);
    vec4 worldPosition = vec4(dot(row0, here), dot(row1, here), dot(row2, here), 1.);
    vec3 side0 = vec3(row0.x, row1.x, row2.x), side1 = vec3(row0.y, row1.y, row2.y), side2 = vec3(row0.z, row1.z, row2.z);
    vec3 across = cross(side1, side2);
    vWorldNormal = normalize(across * normal.x + cross(side2, side0) * normal.y + cross(side0, side1) * normal.z) * sign(dot(side0, across));
  #else
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    float sway = uSway;
    bool joined = uJoined;
    vec4 worldPosition = vec4(transformed, 1.);
    vec3 origin = modelMatrix[3].xyz;
    #ifdef USE_INSTANCING
      worldPosition = instanceMatrix * worldPosition;
      origin = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;
    #endif
    worldPosition = modelMatrix * worldPosition;
    vWorldNormal = normalize(transformNormalByInverseViewMatrix(transformedNormal, viewMatrix));
  #endif
  if(sway > 0.) worldPosition.xz = swayed(worldPosition.xyz, origin, sway);
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  vWorldPos = worldPosition.xyz;
  vLocalPos = position;
  vLocalNormal = normal;
  vInk = joined ? .37 : hash13(floor(origin * 16.) * .37 + 3.1 + part * vec3(1.31, 2.17, .73));
  #ifdef USE_COLOR
    vTint = color.rgb;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vInstTint = instanceColor.rgb;
  #endif
}
`

/** Draws the pieces of a bundle into a shadow map. */
const DEPTH_VERTEX = /* glsl */ `
${GLSL_SWAY}
${GLSL_PIECE}
void main(){
  vec4 row0 = pieceTexel(0), row1 = pieceTexel(1), row2 = pieceTexel(2);
  vec4 here = vec4(position, 1.);
  vec3 p = vec3(dot(row0, here), dot(row1, here), dot(row2, here));
  float sway = pieceTexel(4).z;
  if(sway > 0.) p.xz = swayed(p, vec3(row0.w, row1.w, row2.w), sway);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

const FRAGMENT = /* glsl */ `
layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormal;
layout(location = 2) out vec4 gLight;
#include <common>
#include <packing>
#include <lights_pars_begin>
${GLSL_SUNLIT}
uniform vec3 uSunDir;
uniform float uTime;
#ifdef INK_BUNDLE
  varying vec4 vPen;
  varying vec3 vMore;
  #define uColor vec3(1.)
  #define uScale vPen.x
  #define uHatch vPen.y
  #define uLine vPen.z
  #define uGlow vPen.w
  #define uFlow vMore.xy
  #define SHADED (vMore.z > .5)
#else
  uniform vec3 uColor;
  uniform float uScale;
  uniform float uHatch;
  uniform float uLine;
  uniform float uGlow;
  uniform vec2 uFlow;
  #define SHADED receiveShadow
#endif
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying float vInk;
#ifdef USE_COLOR
  varying vec3 vTint;
#endif
#if defined(USE_INSTANCING_COLOR)
  varying vec3 vInstTint;
#endif
${GLSL_HASH}
${GLSL_PACK}
${GLSL_STROKES}

/* Surface chart: the plane the drawing lies on. */
void chart(vec3 p, vec3 n, out vec2 uv, out float up){
  vec3 a = abs(n);
  up = 0.;
  if(a.y > a.x && a.y > a.z){ uv = p.xz; up = 1.; }
  else if(a.x > a.z) uv = p.zy;
  else uv = p.xy;
}
float seam(float d, float w){ float px1 = fwidth(d) + 1e-5; w = min(w, px1 * 1.35); float aa = px1 * .8; return 1. - smoothstep(w - aa, w + aa, abs(d)); }
float keep(vec2 c, float t, float k){ return smoothstep(k, k + .12, vnoise(vec2(t, hash12(c) * 91.))); }

/* Returns ink in x and a small tone shift in y. */
vec2 drawPattern(vec3 p, vec3 n){
  vec2 uv; float up;
  chart(p, n, uv, up);
  float s = max(uScale, .02);
  vec2 q = uv / s;
  float ink = 0., tone = 0.;
  float far = clamp(1.4 - max(fwidth(q.x), fwidth(q.y)) * 3.2, 0., 1.);
  #if INK_PATTERN == 1 || INK_PATTERN == 2
    float ratio = INK_PATTERN == 1 ? 1.9 : 2.6;
    float row = floor(q.y);
    float jog = hash11(row * 1.7) * (INK_PATTERN == 1 ? 1. : .5) + mod(row, 2.) * .5;
    float col = floor(q.x / ratio + jog);
    vec2 f = vec2(fract(q.x / ratio + jog) * ratio, fract(q.y));
    float wx = (vnoise(uv * 3.1) - .5) * .06;
    float hx = min(f.x, ratio - f.x) + wx, hy = min(f.y, 1. - f.y) + wx;
    vec2 cell = vec2(col, row);
    float w = .022;
    ink = max(seam(hy, w) * keep(vec2(row, 3.), q.x * .7, .30), seam(hx, w) * keep(cell, q.y * 1.1, .28));
    float chip = step(.86, hash12(cell + 7.)) ;
    ink = max(ink, chip * seam(length(f - vec2(ratio * .3, .4)) - .16 - .05 * vnoise(q * 5.), .018) * step(.45, vnoise(q * 3.)));
    tone = (hash12(cell) - .5) * .10;
  #elif INK_PATTERN == 3
    float b = floor(q.x);
    float fx = fract(q.x);
    ink = seam(min(fx, 1. - fx), .03);
    float grain = penLines(q.x * 4. + vnoise(vec2(q.y * .35, b)) * 1.5, q.y * .5, .18, b);
    ink = max(ink, grain * .7);
    float endj = fract(q.y * .11 + hash11(b) );
    ink = max(ink, seam((endj - .5) / .11, .05));
    tone = (hash11(b + 2.) - .5) * .12;
  #elif INK_PATTERN == 4
    vec2 pnl = vec2(floor(q.x / 1.6), floor(q.y));
    vec2 f = vec2(fract(q.x / 1.6) * 1.6, fract(q.y));
    float hx = min(f.x, 1.6 - f.x), hy = min(f.y, 1. - f.y);
    ink = max(seam(hx, .012), seam(hy, .012));
    vec2 r = vec2(min(f.x, 1.6 - f.x), min(f.y, 1. - f.y)) - .11;
    ink = max(ink, seam(length(r) - .028, .014));
    tone = (hash12(pnl) - .5) * .07;
  #elif INK_PATTERN == 5
    float fold = sin(q.x * 3.1 + vnoise(vec2(q.y * .5, q.x * .3)) * 4.);
    ink = penLines(q.x * 1.1 + vnoise(vec2(q.y * .4, 2.)) * .8, q.y * .5, .16 + .12 * fold, 5.) * .8;
  #elif INK_PATTERN == 6
    float h = p.y / s + fbm(p.xz * .07) * 1.6;
    float layer = floor(h);
    float fl = fract(h);
    float d = min(fl, 1. - fl);
    float side = 1. - up;
    ink = seam(d, .035) * keep(vec2(layer, 1.), (uv.x + p.z) * .16, .24) * side;
    float crack = penLines((uv.x) * .42 + vnoise(vec2(p.y * .3, layer)) * .7, p.y * .4 + layer * 7., .15, layer) * side;
    ink = max(ink, crack * step(.5, hash12(vec2(floor(uv.x * .42), layer))));
    ink = max(ink, up * penLines(fbm(p.xz * .05) * 9., p.x * .2, .12, 3.));
    tone = (hash11(layer * 1.3) - .5) * .20 * side;
  #elif INK_PATTERN == 7
    ink = penLines(q.x * 2.6, q.y * .8, .34, floor(q.y * .5)) ;
    ink = max(ink, seam(fract(q.y * .5) - .02, .05));
  #elif INK_PATTERN == 8
    float row = floor(q.y);
    float fx = fract(q.x + mod(row, 2.) * .5) - .5, fy = fract(q.y);
    ink = seam(length(vec2(fx, fy * .9)) - .5, .04) * step(fy, .55);
    tone = (hash12(vec2(floor(q.x + mod(row, 2.) * .5), row)) - .5) * .14;
  #elif INK_PATTERN == 9
    ink = penLines(q.x * 1.3, q.y * .5, .12, 11.);
    tone = -.04 * vnoise(q * 2.);
  #elif INK_PATTERN == 10
    ink = seam(abs(vLocalPos.x), .012) * .8;
  #elif INK_PATTERN == 11
    /* water: calm paint, a few long moving ripples, light catching some of them */
    vec2 fl = p.xz - uFlow * uTime;
    vec2 dirF = length(uFlow) > .001 ? normalize(uFlow) : vec2(.83, .55);
    float acr = dot(fl, vec2(-dirF.y, dirF.x)), alo = dot(fl, dirF);
    float wav = vnoise(vec2(alo * .55, acr * .8 + uTime * .12)) * 1.6 + vnoise(vec2(alo * 1.7, acr * 2.1 - uTime * .2)) * .5;
    ink = penLines(acr / s * 1.7 + wav, alo * .35, .17, 2.);
    float hi = penLines(acr / s * 1.1 + wav * 1.2 + 9.3, alo * .22 + 4., .34, 7.);
    tone = hi * .42;
    ink *= 1. - hi;
  #elif INK_PATTERN == 12
    /* falling water: strokes racing down */
    float drop_ = p.y + uTime * 5.5;
    ink = penLines(uv.x / s * 3.2 + vnoise(vec2(uv.x, drop_ * .25)) * .4, drop_ * .5, .24, 1.);
    tone = penLines(uv.x / s * 2.1 + 5., drop_ * .4 + 3., .40, 4.) * .4;
  #elif INK_PATTERN == 13
    /* limewashed earth: bare, with a few hairline cracks and patches; they run out before a rounded corner, where the plane they lie on changes */
    vec3 a = abs(n);
    float most = max(a.x, max(a.y, a.z));
    far *= smoothstep(.02, .20, most - max(min(a.x, a.y), min(max(a.x, a.y), a.z)));
    float ck = fbm(uv * .55 + 3.);
    ink = seam(ck - .5, .004) * step(.62, vnoise(uv * .33 + 7.)) ;
    float dots = step(.93, hash12(floor(uv * 2.3))) * seam(length(fract(uv * 2.3) - .5) - .07, .02);
    ink = max(ink, dots * .8);
    tone = (step(.60, fbm(uv * .35 + 20.)) - .5) * .05;
  #endif
  return vec2(ink * far, tone * far);
}

void main(){
  vec3 n = normalize(vWorldNormal);
  if(!gl_FrontFacing) n = -n;
  vec3 col = uColor;
  #ifdef USE_COLOR
    col *= vTint;
  #endif
  #ifdef USE_INSTANCING_COLOR
    col *= vInstTint;
  #endif
  #ifdef INK_LOCAL
    vec2 pat = drawPattern(vLocalPos, normalize(vLocalNormal));
  #else
    vec2 pat = drawPattern(vWorldPos, n);
  #endif
  float lit = smoothstep(-.35, .75, dot(n, uSunDir));
  if(SHADED && lit > 0. && uGlow < 1.) lit *= smoothstep(.35, .65, sunlit(vWorldPos, n));
  lit = mix(lit, 1., uGlow);
  /* colours are told apart in ninths; the offset keeps a channel of exactly 1 off the step between two of them */
  vec3 idc = floor(col * 9. + .05);
  gColor = vec4(clamp(col * (1. + pat.y), 0., 1.), pat.x * uLine);
  gNormal = vec4(octEncode(n), fract(vInk + hash13(idc) * .73), fract(vInk * 7.31 + hash13(idc + 5.) * .39));
  gLight = vec4(lit, uHatch * (1. - uGlow), uLine, uGlow);
}
`

/** Sun direction shared by reference between all ink materials and the composite pass. */
export const sunDirection = new THREE.Vector3(-0.72, 0.5, -0.3).normalize()

/** What a material made by `ink` draws with; bundles read it to draw the same without the material. */
export interface Paint extends Required<Omit<InkOptions, 'color'>> {
  color: THREE.Color
}

const cache = new Map<string, THREE.ShaderMaterial>()
const paints = new WeakMap<THREE.Material, Paint>()

/** How a material was asked for; undefined for any that does not come from `ink`. */
export function paintOf(material: THREE.Material): Paint | undefined {
  return paints.get(material)
}

/** What decides which program draws a surface; everything else is a number the program reads. */
type Surface = Pick<Paint, 'pattern' | 'local' | 'side'>

function surface({ pattern, local, side }: Surface, vertexColors: boolean, defines: Record<string, string>, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    name: `ink:${pattern}`,
    glslVersion: THREE.GLSL3,
    lights: true,
    vertexColors,
    side,
    defines: { INK_PATTERN: PATTERNS[pattern], ...(local ? { INK_LOCAL: '' } : {}), ...defines },
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uTime: inkGlobals.uTime,
      uWind: inkGlobals.uWind,
      uSunDir: { value: sunDirection },
      ...uniforms,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  })
  // Colours are painted values (display sRGB) and must reach the page untouched.
  material.toneMapped = false
  // With their far sides alone in the shadow maps, light would creep in wherever two walls or a wall and a roof meet.
  material.shadowSide = THREE.DoubleSide
  return material
}

/**
 * Returns a flat-colour ink material. Materials with identical options are shared,
 * so callers can ask for one freely without multiplying GPU state changes.
 */
export function ink(options: InkOptions = {}): THREE.ShaderMaterial {
  const {
    color = '#ffffff',
    pattern = 'plain',
    scale = 1,
    hatch = 1,
    line = 1,
    glow = 0,
    vertexColors = false,
    side = THREE.FrontSide,
    local = false,
    sway = 0,
    flow = [0, 0],
    tinted = false,
    joined = pattern === 'water',
  } = options
  const c = new THREE.Color().setStyle(typeof color === 'string' ? color : `#${new THREE.Color(color).getHexString()}`, THREE.LinearSRGBColorSpace)
  const key = [c.getHexString(THREE.LinearSRGBColorSpace), pattern, scale, hatch, line, glow, vertexColors, side, local, sway, flow[0], flow[1], tinted, joined].join('|')
  const hit = cache.get(key)
  if (hit) return hit
  // Three tells only the vertex stage about the colours of instances.
  const material = surface({ pattern, local, side }, vertexColors, tinted ? { USE_INSTANCING_COLOR: '' } : {}, {
    uColor: { value: c },
    uScale: { value: scale },
    uHatch: { value: hatch },
    uLine: { value: line },
    uGlow: { value: glow },
    uSway: { value: sway },
    uJoined: { value: joined },
    uFlow: { value: new THREE.Vector2(flow[0], flow[1]) },
  })
  cache.set(key, material)
  paints.set(material, { color: c, pattern, scale, hatch, line, glow, vertexColors, side, local, sway, flow, tinted, joined })
  return material
}

/** Draws all pieces of a bundle that carry the same surface; scale, hatching and so on come from its table, finished colours from its corners. */
export function bundledInk(of: Surface, table: THREE.IUniform<THREE.Texture>): THREE.ShaderMaterial {
  return surface(of, true, { INK_BUNDLE: '' }, { tPieces: table })
}

/** Draws the pieces of a bundle into shadow maps. */
export function bundledShade(table: THREE.IUniform<THREE.Texture>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'ink:shade',
    vertexShader: DEPTH_VERTEX,
    fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }',
    uniforms: { uTime: inkGlobals.uTime, uWind: inkGlobals.uWind, tPieces: table },
  })
}
