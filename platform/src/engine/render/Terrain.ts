import * as THREE from 'three'
import type { BakedLand } from '@/world/heightfield'
import { sampleBaked } from '@/world/heightfield'
import { GLSL_HASH, GLSL_PACK, GLSL_STROKES } from './glsl'
import { inkGlobals, sunDirection } from './InkMaterial'
import { NOON, paint, type Palette } from './palette'

/**
 * Ground of the desert. Geometry is a set of nested square rings that follow the camera;
 * shading reads a baked normal map so crests stay crisp whatever the mesh density.
 */

const VERTEX = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vWorldPos;
void main(){
  vec3 objectNormal = vec3(0., 1., 0.);
  vec3 transformedNormal = normalMatrix * objectNormal;
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  vWorldPos = worldPosition.xyz;
  #include <shadowmap_vertex>
}
`

const FRAGMENT = /* glsl */ `
layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormal;
layout(location = 2) out vec4 gLight;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vWorldPos;
uniform sampler2D tLandNormal;   /* rg: slope x,z  b: track  a: free */
uniform sampler2D tLife;         /* r: grass  g: damp ground  b: flowers  a: worn stone */
uniform vec4 uLand;              /* origin, 1/extent, life origin, 1/life extent */
uniform vec3 uSunDir;
uniform float uTime;
uniform vec2 uWind;
uniform vec3 uSand, uSandAlt, uGrass, uGrassAlt, uWater;
uniform vec3 uRegion[8];
${GLSL_HASH}
${GLSL_PACK}
${GLSL_STROKES}

vec3 regionTint(vec2 p){
  float a = atan(p.x, -p.y) / 6.2831853 * 8.;
  a += (vnoise(p / 90.) - .5) * .55;
  float k = floor(a), f = smoothstep(.25, .75, fract(a));
  int i0 = int(mod(k, 8.)), i1 = int(mod(k + 1., 8.));
  return mix(uRegion[i0], uRegion[i1], f);
}

void main(){
  vec2 p = vWorldPos.xz;
  vec4 land = texture2D(tLandNormal, (p - uLand.x) * uLand.y);
  vec2 slope = (land.rg - .5) * 4.;
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
  vec4 life = texture2D(tLife, (p - uLand.z) * uLand.w);
  float dist = distance(cameraPosition, vWorldPos);
  float steep = length(slope);

  float r = length(p);
  float zone = fbm(p / 150.) + (vnoise(p / 7.) - .5) * .035;
  vec3 sand = mix(uSand, uSandAlt, .55 * smoothstep(.455, .465, zone) + .45 * smoothstep(.555, .565, zone));
  sand = mix(sand, sand * regionTint(p), smoothstep(70., 330., r) * .80);

  float ink = 0.;
  float detail = 1. - smoothstep(45., 150., dist);
  float mid = 1. - smoothstep(130., 420., dist);

  /* wind ripples: broken lines across the wind, only on gentle windward sand */
  vec2 w = normalize(uWind);
  vec2 pw = p + (vec2(vnoise(p / 9.), vnoise(p / 9. + 31.)) - .5) * 5.;
  float across = dot(pw, w), along = dot(pw, vec2(-w.y, w.x));
  float windward = smoothstep(-.02, .25, dot(slope, w)) * (1. - smoothstep(.45, .8, steep));
  float patchy = smoothstep(.50, .72, fbm(p / 26. + 4.));
  float bare = (1. - smoothstep(.05, .4, life.r)) * (1. - smoothstep(.2, .6, land.b));
  ink = max(ink, penLines(across * .85, along * .10, .20 * patchy * (.4 + .6 * windward), 3.) * detail * bare);

  /* slip faces: strokes running down the slope */
  float lee = smoothstep(.10, .55, -dot(slope, w));
  float slip = smoothstep(.40, .56, steep) * lee;
  float crossS = along + (vnoise(p / 14.) - .5) * 3.;
  ink = max(ink, penLines(crossS * .62, across * .12, .20 * slip, 8.) * mid * bare);

  /* grains: small loose dots gathered in drifts, only underfoot */
  float gravel = smoothstep(.56, .70, fbm(p / 34. + 11.));
  vec2 g2 = p * 2.1;
  vec2 c2 = floor(g2);
  float dots = (1. - smoothstep(.04, .04 + fwidth(g2.x) * 1.5, length((fract(g2) - hash22(c2 + 5.) * .8 - .1) * vec2(1., 1.5)))) * step(.982 - .09 * gravel, hash12(c2 + 29.));
  ink = max(ink, dots * .8 * (1. - smoothstep(9., 26., dist)) * (1. - slip));

  /* life: flat patches of grass with an inked rim, tufts drawn as short strokes */
  vec3 col = sand;
  float rag = (fbm(p / 5.5) - .5) * .55 + (vnoise(p * .9) - .5) * .12;
  float gr = life.r + rag * step(.001, life.r);
  float lawn = smoothstep(.34, .36, gr);
  float deep = smoothstep(.66, .68, gr + (vnoise(p / 3.) - .5) * .15);
  vec3 damp = mix(sand, sand * vec3(.86, .80, .80), smoothstep(.15, .5, life.g));
  col = damp;
  col = mix(col, uGrass, lawn);
  col = mix(col, uGrassAlt, deep * .85);
  float rim = 1. - smoothstep(.7, 1.7, abs(gr - .35) / max(fwidth(gr), 1e-4));
  /* no rim round patches that are only a few pixels wide */
  ink = max(ink, rim * .75 * mid * step(.02, life.r) * (1. - smoothstep(.04, .20, fwidth(gr))));
  /* tufts: three long strokes from one foot, wide apart */
  vec2 gt = p * .55;
  vec2 ct = floor(gt);
  vec2 ft = fract(gt) - (hash22(ct + 2.) * .5 + .25);
  float tuft = 0.;
  for(int i = 0; i < 3; i++){
    float a = (float(i) - 1.) * .55 + (hash12(ct + float(i)) - .5) * .3;
    vec2 q = ft + vec2(0., .10);
    float len = .24 + .12 * hash12(ct + 9. + float(i));
    vec2 dirv = vec2(sin(a), -cos(a));
    float t = clamp(dot(q, dirv), 0., len);
    tuft = max(tuft, 1. - smoothstep(.010, .010 + fwidth(gt.x) * 1.4, length(q - dirv * t)));
  }
  /* near the viewer real clumps stand where vnoise closes the grass (nature/turf.ts); the drawn ones begin where those thin out */
  float clump = smoothstep(.56, .66, vnoise(p / 8. + 3.));
  float beyond = smoothstep(22., 36., dist);
  ink = max(ink, tuft * lawn * step(1. - .55 * clump, hash12(ct + 40.)) * beyond * (1. - smoothstep(60., 105., dist)) * .6);

  /* flowers: large quiet carpets with an inked rim, strewn with paler heads; nature/turf.ts plants the tall ones in them */
  float drift = life.b * .62 + (fbm(p / 9. + 40.) - .5) * .95;
  float carpet = smoothstep(.49, .50, drift) * lawn * step(.05, life.b);
  float rosy = step(.5, vnoise(p / 46. + 9.));
  vec3 petal = mix(vec3(.97, .91, .62), vec3(.86, .74, .88), rosy);
  col = mix(col, petal, carpet * mix(.62, .84, rosy));
  float hem = 1. - smoothstep(.6, 1.5, abs(drift - .495) / max(fwidth(drift), 1e-4));
  ink = max(ink, hem * .5 * mid * lawn * step(.05, life.b) * (1. - smoothstep(.04, .20, fwidth(drift))));
  vec2 gf = p * 1.1;
  vec2 cf = floor(gf);
  float head = .07 + .07 * hash12(cf + 17.);
  float fl = (1. - smoothstep(head, head + fwidth(gf.x), length(fract(gf) - hash22(cf + 11.) * .6 - .2))) * step(1. - .30 * smoothstep(.42, .56, drift), hash12(cf + 61.)) * step(.05, life.b);
  col = mix(col, mix(petal, vec3(1.), .55), fl * lawn * smoothstep(9., 16., dist) * (1. - smoothstep(55., 100., dist)));

  /* tracks: paler, flatter, with two loose edges */
  float tr = land.b + (vnoise(p / 2.2) - .5) * .18;
  float road = smoothstep(.60, .64, tr);
  col = mix(col, mix(uSand, vec3(1.), .30), road * .75 * (1. - lawn * .55));
  float roadInk = 1. - smoothstep(.7, 1.7, abs(tr - .62) / max(fwidth(tr), 1e-4));
  ink = max(ink, roadInk * .55 * mid * step(.1, land.b) * smoothstep(.35, .5, vnoise(p / 4.)));

  float sh = smoothstep(.35, .65, getShadowMask());
  float ndl = dot(n, uSunDir);
  float form = smoothstep(.02, .50, ndl);
  float lit = form * sh;
  gColor = vec4(col, clamp(ink, 0., 1.));
  gNormal = vec4(octEncode(n), 0., 0.);
  gLight = vec4(lit, .85, .85, 0.);
}
`

/** Packs slopes and track coverage of a baked land into a filterable texture. */
export function landNormalTexture(land: BakedLand, track: Float32Array | null): THREE.DataTexture {
  const { size, heights, cell } = land
  const data = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++) {
    const j0 = Math.max(0, j - 1) * size
    const j1 = Math.min(size - 1, j + 1) * size
    for (let i = 0; i < size; i++) {
      const i0 = Math.max(0, i - 1)
      const i1 = Math.min(size - 1, i + 1)
      const sx = ((heights[j * size + i1] as number) - (heights[j * size + i0] as number)) / ((i1 - i0) * cell)
      const sz = ((heights[j1 + i] as number) - (heights[j0 + i] as number)) / (((j1 - j0) / size) * cell)
      const k = (j * size + i) * 4
      data[k] = Math.min(255, Math.max(0, Math.round((sx / 4 + 0.5) * 255)))
      data[k + 1] = Math.min(255, Math.max(0, Math.round((sz / 4 + 0.5) * 255)))
      data[k + 2] = track ? Math.round((track[j * size + i] as number) * 255) : 0
      data[k + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType)
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

interface Ring {
  cell: number
  /** Index range of this ring's vertices in the shared buffer. */
  start: number
  offsets: Int16Array
  lastX: number
  lastZ: number
  skirt: Uint8Array
}

export interface TerrainOptions {
  land: BakedLand
  far: BakedLand
  normals: THREE.Texture
  life: THREE.Texture
  /** Metres covered by the life texture, centred on the hub. */
  lifeExtent: number
  /** Cells per side of each ring; multiple of 4. */
  density?: number
  rings?: number
  regionTints: readonly string[]
}

export class Terrain {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly rings: Ring[] = []
  private readonly positions: Float32Array
  private readonly land: BakedLand
  private readonly far: BakedLand

  constructor(options: TerrainOptions) {
    const { land, far, normals, life, lifeExtent, density = 96, rings = 7, regionTints } = options
    this.land = land
    this.far = far
    const index: number[] = []
    const offsets: Int16Array[] = []
    let total = 0
    for (let r = 0; r < rings; r++) {
      const n = density
      const half = n / 2
      const quarter = n / 4
      const coords: number[] = []
      const skirts: number[] = []
      const ids = new Map<number, number>()
      const vertex = (i: number, j: number, skirt: number): number => {
        const key = (j + n * 2) * 8192 + (i + n * 2) * 2 + skirt
        const known = ids.get(key)
        if (known !== undefined) return known
        const id = total + coords.length / 2
        coords.push(i, j)
        skirts.push(skirt)
        ids.set(key, id)
        return id
      }
      for (let j = -half; j < half; j++) {
        for (let i = -half; i < half; i++) {
          if (r > 0 && i >= -quarter + 1 && i < quarter - 1 && j >= -quarter + 1 && j < quarter - 1) continue
          const a = vertex(i, j, 0)
          const b = vertex(i + 1, j, 0)
          const c = vertex(i, j + 1, 0)
          const d = vertex(i + 1, j + 1, 0)
          if ((i + j) & 1) index.push(a, c, b, b, c, d)
          else index.push(a, c, d, a, d, b)
        }
      }
      for (let k = -half; k < half; k++) {
        const edge = (i0: number, j0: number, i1: number, j1: number): void => {
          const a = vertex(i0, j0, 0)
          const b = vertex(i1, j1, 0)
          const a2 = vertex(i0, j0, 1)
          const b2 = vertex(i1, j1, 1)
          index.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2)
        }
        edge(k, -half, k + 1, -half)
        edge(k, half, k + 1, half)
        edge(-half, k, -half, k + 1)
        edge(half, k, half, k + 1)
      }
      offsets.push(Int16Array.from(coords))
      this.rings.push({ cell: land.cell * 2 ** r, start: total, offsets: offsets[r] as Int16Array, lastX: Number.NaN, lastZ: Number.NaN, skirt: Uint8Array.from(skirts) })
      total += coords.length / 2
    }
    this.positions = new Float32Array(total * 3)
    const geometry = new THREE.BufferGeometry()
    const attribute = new THREE.BufferAttribute(this.positions, 3)
    attribute.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', attribute)
    geometry.setIndex(index)

    const extent = (land.size - 1) * land.cell
    const material = new THREE.ShaderMaterial({
      name: 'ink:terrain',
      glslVersion: THREE.GLSL3,
      lights: true,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        tLandNormal: { value: normals },
        tLife: { value: life },
        uLand: { value: new THREE.Vector4(land.origin - land.cell / 2, 1 / (extent + land.cell), -lifeExtent / 2, 1 / lifeExtent) },
        uSunDir: { value: sunDirection },
        uTime: inkGlobals.uTime,
        uWind: inkGlobals.uWind,
        uSand: { value: new THREE.Color() },
        uSandAlt: { value: new THREE.Color() },
        uGrass: { value: new THREE.Color() },
        uGrassAlt: { value: new THREE.Color() },
        uWater: { value: new THREE.Color() },
        uRegion: { value: regionTints.map((t) => paint(t)) },
      },
    })
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.castShadow = true
    this.mesh.name = 'terrain'
    this.setPalette(NOON)
  }

  setPalette(p: Palette): void {
    const u = this.mesh.material.uniforms
    ;(u['uSand'] as THREE.IUniform<THREE.Color>).value.copy(paint(p.sand))
    ;(u['uSandAlt'] as THREE.IUniform<THREE.Color>).value.copy(paint(p.sandAlt))
    ;(u['uGrass'] as THREE.IUniform<THREE.Color>).value.copy(paint(p.grass))
    ;(u['uGrassAlt'] as THREE.IUniform<THREE.Color>).value.copy(paint(p.grassAlt))
    ;(u['uWater'] as THREE.IUniform<THREE.Color>).value.copy(paint(p.water))
  }

  /** Ground height anywhere, using the fine bake near and the coarse one beyond it. */
  heightAt(x: number, z: number): number {
    const edge = -this.land.origin - this.land.cell * 2
    const reach = Math.max(Math.abs(x), Math.abs(z))
    if (reach < edge - 60) return sampleBaked(this.land, x, z)
    if (reach >= edge) return sampleBaked(this.far, x, z)
    const t = (reach - (edge - 60)) / 60
    return sampleBaked(this.land, x, z) * (1 - t) + sampleBaked(this.far, x, z) * t
  }

  /** Recentres the rings on the viewer. Cheap when nothing moved far enough. */
  follow(x: number, z: number): void {
    const attribute = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    let dirty = false
    this.rings.forEach((ring, r) => {
      const snap = ring.cell * 2
      const cx = Math.round(x / snap) * snap
      const cz = Math.round(z / snap) * snap
      if (cx === ring.lastX && cz === ring.lastZ) return
      ring.lastX = cx
      ring.lastZ = cz
      const { offsets, start, cell, skirt } = ring
      const drop = r === 0 ? 0.35 : cell * 0.35
      for (let k = 0; k < skirt.length; k++) {
        const wx = cx + (offsets[k * 2] as number) * cell
        const wz = cz + (offsets[k * 2 + 1] as number) * cell
        const o = (start + k) * 3
        this.positions[o] = wx
        this.positions[o + 1] = this.heightAt(wx, wz) - (skirt[k] === 1 ? drop : 0) - (r === 0 ? 0 : cell * 0.012)
        this.positions[o + 2] = wz
      }
      attribute.addUpdateRange(start * 3, skirt.length * 3)
      dirty = true
    })
    if (dirty) attribute.needsUpdate = true
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
