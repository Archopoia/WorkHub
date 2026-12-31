import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { GLSL_HASH, GLSL_PACK, GLSL_STROKES } from '@/engine/render/glsl'
import { inkGlobals, sunDirection } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { GLSL_SUNLIT } from '@/engine/render/SunShadow'

/** The four paints of all water that runs, in the open land as well as here. */
export const WATERS = { water: PAINT.turquoise, shallow: PAINT.sky, deep: '#3a9fae', foam: PAINT.bone } as const

/** How a dry bed is drawn: sand joins the ground around it without a line, stone lies in slabs, wood in boards. */
export type Ground = 'sand' | 'stone' | 'wood'

const GROUNDS: Record<Ground, number> = { sand: 0, stone: 1, wood: 2 }

/** People and things the water can part around at the same time. */
export const FEET = 12
/** Metres over which water thins out before a bed falls dry again. */
export const SINK = 9
/** Metres per second at which the drawing travels where nothing hinders it. */
const DRIFT = 1.3

const GLSL_LEVEL = /* glsl */ `
/* Share of its full depth that water has reached: it rises behind its edge and thins out before it leaves. */
float risen(float x){ x = clamp(x, 0., 1.); return x * (2. - x); }
float levelOf(float behind, float left, float swell){ return behind <= 0. || left <= 0. ? 0. : risen(behind / swell) * smoothstep(0., ${SINK.toFixed(1)}, left); }
`

const VERTEX = /* glsl */ `
#include <common>
in vec4 shape;   /* depth here, depth in the middle, metres to the bank, always white */
in vec4 way;     /* metres run, metres over which it rises, metres between lines, falling */
in vec2 place;   /* metres along the bed, metres across */
in vec4 tide;    /* clock at which water comes and at which it has gone, twice */
in float damp;   /* 1 where water has been */
in vec4 ground;  /* paint of the dry bed */
uniform float uClock, uFull, uStir, uHover;
out vec3 vWorldPos;
out vec3 vBedNormal;
out vec4 vShape;
out vec4 vWay;
out vec4 vTide;
out vec3 vPlace; /* the same, and damp */
out vec4 vGround;
${GLSL_LEVEL}
void main(){
  vTide = vec4(uClock - tide.x, tide.y - uClock, uClock - tide.z, tide.w - uClock);
  float early = way.z * .6;
  vec2 behind = vTide.xz + early;
  float full = max(levelOf(behind.x, vTide.y, way.y), levelOf(behind.y, vTide.w, way.y));
  float h = max(0., shape.x - (1. - full * uFull) * shape.y);
  /* a little heaped up behind its edge */
  vec2 crest = exp(-pow((behind - way.y * .4) / (way.y * .24), vec2(2.))) * step(0., vTide.yw);
  h += max(crest.x, crest.y) * shape.y * .34 * uStir * uFull * step(0., shape.x) * (1. - way.w);
  vec4 worldPosition = modelMatrix * vec4(position + normal * h, 1.);
  /* far land is drawn in coarser cells and must not swallow what lies on it */
  worldPosition.y += distance(cameraPosition.xz, worldPosition.xz) * uHover;
  vWorldPos = worldPosition.xyz;
  vBedNormal = mat3(modelMatrix) * normal;
  vShape = shape;
  vWay = way;
  vPlace = vec3(place, damp);
  vGround = ground;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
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
uniform vec3 uSunDir, uWater, uShallow, uDeep, uFoam;
uniform vec4 uFeet[${FEET}];  /* world x and z, radius, how much they splash */
uniform int uFeetCount;
uniform float uTime, uFull, uStir;
in vec3 vWorldPos;
in vec3 vBedNormal;
in vec4 vShape;
in vec4 vWay;
in vec4 vTide;
in vec3 vPlace;
in vec4 vGround;
${GLSL_HASH}
${GLSL_PACK}
${GLSL_STROKES}
${GLSL_LEVEL}

/* The dry bed. */
void bed(vec2 p, float damp){
  if(vGround.a < .5) discard;
  float grain = vWay.z, dist = distance(cameraPosition, vWorldPos);
  float near = 1. - smoothstep(18., 60., dist);
  vec3 n = normalize(vBedNormal), col = vGround.rgb;
  float ink = 0.;
  vec2 id = vec2(0.);
  #if BED == 0
    /* trodden: a few long strokes the way feet went, loose grains */
    ink = penLines(vPlace.y / (grain * 1.7) + vnoise(vec2(vPlace.x * .22, vPlace.y * .4)) * 1.6, vPlace.x * .22, .10, 5.) * near * .7;
    vec2 g = p * 2.3, cell = floor(g);
    float dot_ = 1. - smoothstep(.05, .05 + fwidth(g.x) * 1.5, length((fract(g) - hash22(cell + 5.) * .8 - .1) * vec2(1., 1.5)));
    ink = max(ink, dot_ * step(.93, hash12(cell + 29.)) * .8 * (1. - smoothstep(10., 26., dist)));
  #else
    /* slabs or boards from bank to bank */
    float every = BED == 1 ? max(grain * 2.6, .5) : max(grain * 6., 1.2);
    float at = vPlace.x / every, row = floor(at + hash11(floor(at) + 3.) * .3), gap = abs(fract(at + hash11(floor(at) + 3.) * .3) - .5);
    float seam = smoothstep(.5 - fwidth(at) * 1.4, .5 - fwidth(at) * .4, gap);
    ink = seam * near * step(.18, vnoise(vec2(vPlace.y / grain * .8, row)));
    col *= 1. + (hash11(row * 1.7 + 2.) - .5) * .10;
    id = vec2(.13, .57);
  #endif
  col = mix(col, col * vec3(.78, .74, .80), damp);
  float lit = smoothstep(-.35, .75, dot(n, uSunDir));
  if(lit > 0.) lit *= smoothstep(.35, .65, sunlit(vWorldPos, n));
  gColor = vec4(col, ink);
  gNormal = vec4(octEncode(n), id);
  gLight = vec4(lit, .85, .85, 0.);
}

void main(){
  float shore = vShape.z;
  if(shore < 0.) discard;
  float grain = vWay.z, swell = vWay.y, fall = vWay.w, side = vPlace.y, t = uTime;
  vec2 p = vWorldPos.xz;
  float dist = distance(cameraPosition, vWorldPos);
  float near = 1. - smoothstep(40., 130., dist);

  /* No ground is even: water gets to some spots a little sooner, and always to the same ones. Where it stands, its edge laps. */
  float size = grain * 2.2;
  float rough = (vnoise(p / size + 7.) - .5) * size * 1.15 + (vnoise(p / size * 3.3) - .5) * size * .34 + min(shore, size) * .45;
  rough += (vnoise(vec2(dot(p, vec2(.6, .8)) / size, t * .8)) - .5) * size * .45;
  vec2 behind = vTide.xz + rough, left = vTide.yw - rough;
  vec2 levels = vec2(levelOf(behind.x, left.x, swell), levelOf(behind.y, left.y, swell));
  float full = max(levels.x, levels.y) * uFull;
  float h = vShape.x - (1. - full) * vShape.y;
  if(fall > .5 && vnoise(vec2(side / grain * 1.3, 3.)) * .9 + .1 > uFull * 1.15) h = -1.;
  if(full <= 0. || h <= 0.){
    float gone = max(step(.0, vTide.x) * step(vTide.y, 0.), step(.0, vTide.z) * step(vTide.w, 0.));
    bed(p, max(vPlace.z, gone));
    return;
  }
  /* metres behind the nearest edge that runs */
  float edge = min(levels.x > 0. ? behind.x : 1e5, levels.y > 0. ? behind.y : 1e5);

  /* All drawing is made for a river nine metres wide and shrinks with the water it lies on. */
  float k = 1.28 / grain;
  float q = shore / grain, r = (vWay.x - t * ${DRIFT.toFixed(1)}) * k, w = side / grain;
  vec3 col = uWater;
  col = mix(col, uDeep, smoothstep(.20, .42, h + (vnoise(vec2(w * .5, r * .11)) - .5) * .16) * .55);
  float shallow = max(1. - smoothstep(.16, .20, full * vShape.x / vShape.y + (vnoise(p / size * 1.4) - .5) * .16), 1. - smoothstep(.20, .24, q + (vnoise(vec2(r * .5, w)) - .5) * .26));
  col = mix(col, uShallow, shallow);

  /* long quiet lines along the banks, and light caught by some of them */
  float bend = vnoise(vec2(r * .10, w * .35)) * 1.7 + vnoise(vec2(r * .31, w * .8 + 5.)) * .5;
  float ink = penLines(q + bend, r * .16, .15, 2.) * near;
  float shine = penLines(q * .8 + bend + 4.3, r * .12 + 7., .36, 7.) * (.35 + .65 * near);
  if(fall > .3){
    shine = max(shine, penLines(w * 1.6 + 5., vWay.x * .8 * k - t * 2.2, .44, 4.));
    ink = max(ink, penLines(w * 2.3 + vnoise(vec2(w, r * .2)) * .4, vWay.x * k - t * 2.8, .24, 1.) * near);
  }
  col = mix(col, uShallow, shine * (1. - shallow) * .85);
  ink *= (1. - shine) * (1. - shallow);

  /* white: the edge itself, curds that it leaves behind, a broken line along the banks, and where water beats upon water */
  float froth = (1. - smoothstep(grain, swell * 1.6 + grain * 3., edge)) * uStir;
  vec2 curl = vec2(w * 1.1, edge / grain * .55);
  float curds = smoothstep(.5, .56, vnoise(curl + vec2(0., t * .4)) * .62 + vnoise(curl * 2.5 + vec2(3., -t * .5)) * .38 + froth * .62 - .28) * step(.001, froth);
  float lap = (1. - smoothstep(.03, .07, shore - .05 * vnoise(vec2(r * .9, w)))) * smoothstep(.42, .55, vnoise(vec2(r * .55, 3.))) * near;
  float boil = vShape.w * smoothstep(.40, .47, vnoise3(vec3(p / grain * .9, t * 1.6)) * .7 + vnoise3(vec3(p / grain * 2.1, t * 2.3)) * .3 + vShape.w * .34 - .20);
  float white = max(max(lap, curds), boil);
  white = max(white, 1. - smoothstep(.0, mix(.30, .62, uStir) * size, edge));

  /* people stand in it */
  float flat_ = 1. - fall;
  for(int i = 0; i < uFeetCount; i++){
    vec4 foot = uFeet[i];
    float d = length(p - foot.xy) - foot.z;
    if(d > 1.6) continue;
    float wob = (vnoise(p * 5. + t * 1.5) - .5) * .12;
    white = max(white, (1. - smoothstep(.05, .09, abs(d - .05 + wob * .5) - .02 - .10 * foot.w)) * flat_);
    float ring = penLines(d * 2.4 - t * (1. + foot.w) + wob, atan(p.y - foot.y, p.x - foot.x) * .8, .4, 3.) * (1. - smoothstep(.5, 1.6, d));
    col = mix(col, uShallow, ring * flat_);
    ink *= 1. - smoothstep(1.6, .2, d);
  }
  col = mix(col, uFoam, white);
  ink *= 1. - white;

  vec3 n = normalize(mix(vec3(0., 1., 0.), normalize(vBedNormal), fall));
  if(!gl_FrontFacing) n = -n;
  float lit = smoothstep(-.35, .75, dot(n, uSunDir));
  if(lit > 0.) lit *= smoothstep(.35, .65, sunlit(vWorldPos, n));
  gColor = vec4(col, ink * .8);
  gNormal = vec4(octEncode(n), .37, .71);
  gLight = vec4(lit, .22, .8, max(white * .22, fall * .25));
}
`

/** What the material reads anew for every picture. */
export interface WaterUniforms {
  /** Metres the water has run. */
  uClock: THREE.IUniform<number>
  /** Share of the full depth, 0..1. */
  uFull: THREE.IUniform<number>
  /** 1 while an edge is on its way, 0 where all is calm. */
  uStir: THREE.IUniform<number>
  uFeet: THREE.IUniform<THREE.Vector4[]>
  uFeetCount: THREE.IUniform<number>
}

/** Running water and the bed it runs in, drawn together: flat paint, a few lines that travel, white where it beats against something. */
export function waterMaterial(ground: Ground, hover: number): { material: THREE.ShaderMaterial; uniforms: WaterUniforms } {
  const uniforms: WaterUniforms = {
    uClock: { value: 0 },
    uFull: { value: 1 },
    uStir: { value: 0 },
    uFeet: { value: Array.from({ length: FEET }, () => new THREE.Vector4()) },
    uFeetCount: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    name: 'waterway',
    glslVersion: THREE.GLSL3,
    lights: true,
    side: THREE.DoubleSide,
    defines: { BED: GROUNDS[ground] },
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...uniforms,
      uHover: { value: hover },
      uTime: inkGlobals.uTime,
      uSunDir: { value: sunDirection },
      uWater: { value: paint(WATERS.water) },
      uShallow: { value: paint(WATERS.shallow) },
      uDeep: { value: paint(WATERS.deep) },
      uFoam: { value: paint(WATERS.foam) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  })
  // Colours are painted values and must reach the page untouched.
  material.toneMapped = false
  return { material, uniforms }
}
