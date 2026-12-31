import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { GLSL_HASH, GLSL_PACK, GLSL_STROKES } from '@/engine/render/glsl'
import { inkGlobals, sunDirection } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { GLSL_SUNLIT } from '@/engine/render/SunShadow'

/** Depth of the running river, metres. */
export const DEEP = 0.56
/** Half the width of the painted ribbon; its edges lie hidden in the banks, metres. */
export const HALF = 4.6
/** Metres over which the water rises behind its head. */
const TONGUE = 7

/** How far a stretch is wet: `behind` is the distance to the nearest head of the water, positive under water. */
const GLSL_WET = /* glsl */ `
/* An arm: x wet from its beginning up to here, y wet from here to its end, z = 0. A ring: x where water comes in, y how far it has spread, z its length. w: which way it runs, twice as large while the head of the water is in it. */
vec2 wetness(vec4 w, float along){
  if(w.z > 0.){
    float d = mod(along - w.x + w.z * .5, w.z) - w.z * .5;
    return vec2(w.y - abs(d), d < 0. ? -1. : 1.);
  }
  return vec2(max(w.x - along, along - w.y), sign(w.w));
}
`

const VERTEX = /* glsl */ `
#include <common>
in vec2 run;    /* metres along its stretch, number of the stretch */
in float side;  /* -1 one bank, 1 the other */
uniform sampler2D tWet;
out vec3 vWorldPos;
out vec4 vRun;  /* across in metres, along in metres, behind the head in metres, direction */
out float vStir; /* 1 where the water is on its way, 0 where it stands */
${GLSL_WET}
void main(){
  vec4 state = texelFetch(tWet, ivec2(int(run.y + .5), 0), 0);
  vec2 wet = wetness(state, run.x);
  vStir = step(1.5, abs(state.w));
  float d = wet.x;
  float rise = smoothstep(0., ${TONGUE.toFixed(1)}, d);
  vec3 p = position;
  p.y += d < -2.5 ? -.5 : -.05 + rise * ${(DEEP + 0.05).toFixed(2)} + .16 * vStir * exp(-pow((d - 3.) * .55, 2.));
  /* the ground is drawn in coarser cells far away, and must not swallow the river there */
  p.y += distance(cameraPosition.xz, p.xz) * .0065;
  vWorldPos = p;
  vRun = vec4(side * ${HALF.toFixed(1)}, run.x, d, wet.y);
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
uniform sampler2D tGround;   /* b: 1 over the floor of the bed, 0 up on its banks */
uniform vec2 uGround;        /* origin, 1 / extent */
uniform vec3 uSunDir, uWater, uShallow, uDeep, uFoam;
uniform float uTime;
in vec3 vWorldPos;
in vec4 vRun;
in float vStir;
${GLSL_HASH}
${GLSL_PACK}
${GLSL_STROKES}
void main(){
  float u = vRun.x, along = vRun.y * vRun.w, behind = vRun.z;
  float t = uTime;
  /* the head: a ragged tongue, furthest ahead in the middle */
  float lobes = (vnoise(vec2(u * .8, t * 1.4)) - .5) * 1.7 + (1. - u * u * .055) * 1.6;
  if(behind + lobes < 0.) discard;
  float near = 1. - smoothstep(40., 130., distance(cameraPosition, vWorldPos));

  float bed = texture(tGround, (vWorldPos.xz - uGround.x) * uGround.y).b;
  bed += (vnoise(vWorldPos.xz * .9 + vec2(0., t * .25)) - .5) * .10;
  vec3 col = uWater;
  col = mix(col, uDeep, smoothstep(.965, .985, bed + (vnoise(vec2(u * .5, along * .11 - t * .16)) - .5) * .12) * .55);
  float shallow = 1. - smoothstep(.855, .87, bed);
  col = mix(col, uShallow, shallow);

  /* long quiet lines along the current, and light caught by some of them */
  float speed = mix(1.5, 4.5, 1. - smoothstep(8., 40., behind));
  float s = along - t * speed;
  float bend = vnoise(vec2(s * .10, u * .35)) * 1.7 + vnoise(vec2(s * .31, u * .8 + 5.)) * .5;
  float ink = penLines(u * .78 + bend, s * .16, .15, 2.) * near;
  float shine = penLines(u * .62 + bend + 4.3, s * .12 + 7., .36, 7.) * (.35 + .65 * near);
  col = mix(col, uShallow, shine * (1. - shallow) * .85);
  ink *= (1. - shine) * (1. - shallow);

  /* white where it laps at the sand, and thrown up behind the head */
  float lap = 1. - smoothstep(.0, .035, abs(bed - .775));
  float froth = (1. - smoothstep(1., 11., behind)) * vStir;
  float curds = smoothstep(.5, .56, vnoise(vec2(u * 1.1, s * .75)) * .62 + vnoise(vec2(u * 2.7 + 3., s * 1.9)) * .38 + froth * .62 - .28);
  float white = max(lap * smoothstep(.35, .5, vnoise(vec2(s * .55, 3.))) * near, curds * step(.001, froth));
  white = max(white, 1. - smoothstep(.0, mix(.22, .55, vStir), behind + lobes));
  col = mix(col, uFoam, white);
  ink *= 1. - white;

  vec3 n = vec3(0., 1., 0.);
  float lit = smoothstep(-.35, .75, dot(n, uSunDir)) * smoothstep(.35, .65, sunlit(vWorldPos, n));
  gColor = vec4(col, ink * .8);
  gNormal = vec4(octEncode(n), .37, .71);
  gLight = vec4(lit, .22, .8, 0.);
}
`

/** The river as it is drawn: flat colour, a few lines that travel, white where it meets sand. `wet` says how far each stretch has filled. */
export function riverMaterial(wet: THREE.DataTexture, ground: { texture: THREE.Texture; origin: number; extent: number }): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    name: 'river',
    glslVersion: THREE.GLSL3,
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      tWet: { value: wet },
      tGround: { value: ground.texture },
      uGround: { value: new THREE.Vector2(ground.origin, 1 / ground.extent) },
      uSunDir: { value: sunDirection },
      uTime: inkGlobals.uTime,
      uWater: { value: paint(PAINT.turquoise) },
      uShallow: { value: paint(PAINT.sky) },
      uDeep: { value: paint('#3a9fae') },
      uFoam: { value: paint(PAINT.bone) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  })
  material.toneMapped = false
  return material
}
