import * as THREE from 'three'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import { GLSL_HASH, GLSL_PACK, GLSL_STROKES } from './glsl'
import { sunDirection } from './InkMaterial'
import { NOON, paint, type Palette } from './palette'

const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`

const COMPOSITE = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outColor;
varying vec2 vUv;
uniform sampler2D tColor, tNormal, tLight;
uniform highp sampler2D tDepth;
uniform vec2 uRes;
uniform float uPen;        /* pen width in pixels for a near contour */
uniform mat4 uInvViewProj;
uniform vec3 uCam;
uniform vec2 uNearFar;
uniform float uTime, uHaze, uHazeStart, uPixelAngle, uGrain, uNight, uStorm;
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uCloud, uCloudShade, uSun, uMoon, uShade, uLight, uInk, uInkFar, uHazeCol;
uniform vec3 uSunDir, uMoonDir;
${GLSL_HASH}
${GLSL_PACK}
${GLSL_STROKES}

float linz(float d){ float n = uNearFar.x, f = uNearFar.y; return n * f / (f - d * (f - n)); }
vec3 worldAt(vec2 uv, float d){ vec4 h = uInvViewProj * vec4(vec3(uv, d) * 2. - 1., 1.); return h.xyz / h.w; }

/* Outline of an implicit shape f = level, constant width in pixels. */
float isoInk(float f, float level, float px){ return 1. - smoothstep(px * .6, px * 1.5, abs(f - level) / max(fwidth(f), 1e-5)); }

float cloudField(vec2 ring, float h){
  float a = 0., k = .5;
  vec3 q = vec3(ring * 2.1, h * 11.);
  for(int i = 0; i < 5; i++){ a += k * vnoise3(q); q = q * vec3(2.1, 2.1, 1.75) + 7.7; k *= .5; }
  return a + .035 * vnoise3(vec3(ring * 60., h * 150.));
}

vec3 sky(vec3 rd, out float inkOut){
  float h = rd.y;
  vec3 c = mix(uSkyLow, uSkyMid, smoothstep(-.02, .20, h));
  c = mix(c, uSkyTop, smoothstep(.10, .72, h));
  inkOut = 0.;
  float az = atan(rd.z, rd.x);

  /* the great moon, fixed over the north */
  vec3 m = normalize(uMoonDir);
  float md = acos(clamp(dot(rd, m), -1., 1.));
  float R = .150;
  if(md < R * 1.02){
    vec3 mr = normalize(cross(m, vec3(0, 1, 0)));
    vec3 mu = cross(mr, m);
    vec2 q = vec2(dot(rd, mr), dot(rd, mu)) / sin(R);
    float inside = 1. - smoothstep(.992, 1.004, length(q));
    vec3 mc = mix(uMoon, c, .30);
    float crescent = smoothstep(.02, .0, length(q - vec2(.42, .20)) - .98);
    mc = mix(mc, mix(mc, uSkyMid, .55), 1. - crescent);
    float band = penLines(q.y * 9. + vnoise(vec2(q.x * 2., 3.)) * 1.2, q.x * 3., .20 + .25 * (1. - crescent), 4.);
    float crater = 0.;
    for(int i = 0; i < 5; i++){
      vec2 cc = (hash22(vec2(float(i) * 3.1, 8.)) - .5) * 1.25;
      float r = .07 + .13 * hash11(float(i) * 9.7);
      crater = max(crater, isoInk(length((q - cc) * vec2(1., 1.15)), r, .9) * step(length(q), .97));
    }
    c = mix(c, mc, inside);
    inkOut = max(inkOut, max(band * .55, crater * .6) * inside);
    inkOut = max(inkOut, isoInk(length(q), .995, 1.1) * .8);
  }

  /* sun */
  float sd = acos(clamp(dot(rd, uSunDir), -1., 1.));
  c = mix(c, uSun, (1. - smoothstep(.030, .032, sd)) * (1. - uNight));
  inkOut = max(inkOut, isoInk(sd, .031, 1.) * .8 * (1. - uNight));

  /* stars */
  if(uNight > .01 && h > .02){
    vec2 sg = vec2(az * 40., h * 60.);
    vec2 cell = floor(sg);
    vec2 so = hash22(cell) * .8 + .1;
    float star = 1. - smoothstep(.03, .09, length(fract(sg) - so));
    c = mix(c, uSun, star * step(.80, hash12(cell + 3.)) * uNight);
  }

  /* cloud banks: long flat-bottomed shapes, outlined, with a tinted belly (noise on a cylinder, so no seam) */
  float drift = uTime * .0009;
  vec2 ring = vec2(cos(az + drift), sin(az + drift));
  float band = smoothstep(.015, .09, h) * (1. - smoothstep(.20, .44, h));
  float level = mix(1.5, .575 - uStorm * .16, band);
  float cl = cloudField(ring, h) - level;
  float aac = max(fwidth(cl), 1e-4);
  float mask = smoothstep(-aac, aac, cl);
  float under = cloudField(ring, h - .022) - level;
  float bm = 1. - smoothstep(-.012, .012, under);
  vec3 cc = mix(uCloud, uCloudShade, bm);
  c = mix(c, cc, mask * .97);
  float edge = 1. - smoothstep(aac * .5, aac * 1.5, abs(cl));
  float cut = penLines(h * 150., az * 14., .34 * bm, 9.) * mask;
  inkOut = max(inkOut * (1. - mask), max(edge * .85, cut * .5));
  return c;
}

void main(){
  vec2 px = 1. / uRes;
  vec2 fc = vUv * uRes;
  float d0 = texture(tDepth, vUv).x;
  vec3 wp = worldAt(vUv, d0);
  vec3 rd = normalize(worldAt(vUv, 1.) - uCam);
  bool isSky = d0 >= .9999999;
  float z0 = linz(d0);

  /* the hand trembles a little: contours are looked up slightly beside the colour */
  vec2 tremble = (vec2(vnoise(fc / 34.), vnoise(fc / 34. + 71.)) - .5) * 1.5 * uPen * px;
  vec2 uvE = vUv + tremble;
  float dE = texture(tDepth, uvE).x;
  vec4 lE = texture(tLight, uvE);
  bool skyE = dE >= .9999999;
  float zE = skyE ? uNearFar.y : linz(dE);

  float nearW = 1. - smoothstep(8., 140., min(zE, z0));
  float pressure = .72 + .56 * vnoise(fc / 58. + 13.);
  float r = uPen * mix(.55, 1.0, nearW) * pressure;

  /* Probes sit on exact, opposite texels: on a plane their depths then cancel to nothing,
     however flat the view, so only real folds and overlaps leave a line. */
  ivec2 top = ivec2(uRes) - 1;
  ivec2 e = clamp(ivec2(uvE * uRes), ivec2(0), top);
  float dC = texelFetch(tDepth, e, 0).x;
  float zC = dC >= .9999999 ? uNearFar.y : linz(dC);
  vec4 nK = texelFetch(tNormal, e, 0);
  vec3 nC = octDecode(nK.xy);
  float wide = max(r, 1.);
  int R0 = int(floor(wide));
  float more = wide - float(R0);
  float edge = 0., inner = 0., shadowEdge = 0., lineMul = lE.b;
  float minZ = zC;
  /* Close by, a contour covers both sides of an edge. Further away it keeps to the outside of what lies
     in front, so that a post three texels wide still shows its own colour between its lines. */
  float outside = smoothstep(7., 34., min(zC, zE));
  float keyC = nK.z + nK.w * .41;
  for(int ring = 0; ring < 2; ring++){
    float share = ring == 0 ? 1. : more;
    if(share < .06) break;
    int R = R0 + ring;
    int D = max(1, int(float(R) * .7071 + .5));
    float ed = 0., inn = 0., se = 0.;
    for(int i = 0; i < 4; i++){
      ivec2 o = i == 0 ? ivec2(R, 0) : i == 1 ? ivec2(0, R) : i == 2 ? ivec2(D, D) : ivec2(D, -D);
      ivec2 a = clamp(e + o, ivec2(0), top), b = clamp(e - o, ivec2(0), top);
      float dA = texelFetch(tDepth, a, 0).x, dB = texelFetch(tDepth, b, 0).x;
      vec4 nA = texelFetch(tNormal, a, 0), nB = texelFetch(tNormal, b, 0);
      vec4 lA = texelFetch(tLight, a, 0), lB = texelFetch(tLight, b, 0);
      minZ = min(minZ, min(linz(dA), linz(dB)));
      float bend = (2. * dC - dA - dB) * zC / uNearFar.x;
      float behind = smoothstep(.012, .05, bend), before = smoothstep(.012, .05, -bend);
      float idA = step(.012, abs(nA.z - nK.z) + abs(nA.w - nK.w)), idB = step(.012, abs(nB.z - nK.z) + abs(nB.w - nK.w));
      float both = max(lA.b, lB.b);
      lineMul = max(lineMul, both);
      float two = max(max(behind, before), max(idA, idB));
      float one = max(behind * (dA < dB ? lA.b : lB.b), (1. - before) * max(idA * step(keyC, nA.z + nA.w * .41), idB * step(keyC, nB.z + nB.w * .41)) * max(lE.b, both));
      ed += mix(two, one, outside);
      float nd = max(1. - dot(nC, octDecode(nA.xy)), 1. - dot(nC, octDecode(nB.xy)));
      inn += smoothstep(.10, .42, nd);
      se += smoothstep(.25, .6, abs(lA.r - lB.r));
    }
    edge = max(edge, smoothstep(.15, 1.7, ed) * share);
    inner = max(inner, smoothstep(.35, 2.2, inn) * share);
    shadowEdge = max(shadowEdge, smoothstep(.8, 3., se) * .30 * share);
  }
  if(skyE && minZ > uNearFar.y * .98){ edge = 0.; inner = 0.; shadowEdge = 0.; }
  lineMul = mix(lineMul, 1., outside);
  float contour = max(edge * lineMul, max(inner * mix(.8, .3, outside), shadowEdge) * mix(lineMul, lE.b, outside)) * mix(.62, 1., clamp(r, 0., 1.));

  vec3 col;
  float inkA = 0.;
  float skyInk;
  vec3 skyCol = sky(rd, skyInk);

  if(isSky){
    col = skyCol;
    inkA = skyInk * .75;
  } else {
    vec4 base = texture(tColor, vUv);
    vec4 light = texture(tLight, vUv);
    vec3 n = octDecode(texture(tNormal, vUv).xy);
    float lit = light.r;
    float tone = 1. - lit;
    float shadeMask = smoothstep(.47, .53, tone) * (1. - light.a);
    vec3 shadeCol = base.rgb * mix(vec3(1.), uShade, .92);
    col = mix(base.rgb, shadeCol, shadeMask);
    col = mix(col, col * mix(vec3(1.), uShade, .35), smoothstep(.86, .90, tone) * (1. - light.a));
    col *= mix(uLight, vec3(1.), light.a);

    /* hatching lives on the surface; spacing doubles with distance so strokes keep their size on the page */
    float dist = length(wp - uCam);
    vec3 an = abs(n);
    vec2 h2; vec2 dir;
    if(an.y > max(an.x, an.z) * 1.05){ h2 = wp.xz; dir = normalize(vec2(-uSunDir.z, uSunDir.x) + .35 * uSunDir.xz); }
    else if(an.x > an.z){ h2 = wp.zy; dir = normalize(vec2(.82, .57)); }
    else { h2 = wp.xy; dir = normalize(vec2(.82, .57)); }
    float want = 6.5 * uPen * uPixelAngle * max(dist, 1.);
    float L = log2(max(want, .004));
    float base2 = exp2(floor(L));
    float fr = fract(L);
    float s = dot(h2, dir) / base2;
    float t = dot(h2, vec2(-dir.y, dir.x)) / (base2 * 9.);
    float odd = mod(floor(s), 2.);
    float keepOdd = mix(1., 1. - smoothstep(.35, 1., fr), odd);
    float T1 = smoothstep(.50, .80, tone);
    float T2 = smoothstep(.80, .97, tone);
    float ha = penLines(s, t, T1 * .62, 1.) * keepOdd;
    vec2 d2 = normalize(dir + vec2(-dir.y, dir.x) * 1.35);
    float s2 = dot(h2, d2) / base2;
    float hb = penLines(s2, dot(h2, vec2(-d2.y, d2.x)) / (base2 * 9.), T2 * .5, 6.) * mix(1., 1. - smoothstep(.35, 1., fr), mod(floor(s2), 2.));
    float hatch = max(ha * .85, hb * .7) * light.g;
    hatch *= 1. - smoothstep(260., 900., dist);

    float hz = 1. - exp(-pow(max(dist - uHazeStart, 0.) * uHaze, 1.25));
    col = mix(col, mix(uHazeCol, skyCol, .25), hz);
    float inkLocal = max(base.a, hatch);
    inkA = inkLocal * (1. - hz * .92);
    contour *= 1. - hz * .70;
  }

  float distInk = smoothstep(18., 520., min(minZ, isSky ? uNearFar.y : z0));
  vec3 inkCol = mix(uInk, uInkFar, distInk);
  inkA = max(inkA * mix(.86, .60, distInk), contour * mix(1., .74, distInk));
  col = mix(col, inkCol, clamp(inkA, 0., 1.));

  /* paper tooth */
  float g = vnoise(fc * .9) * .6 + hash12(fc) * .4 - .5;
  col *= 1. + g * uGrain;
  outColor = vec4(col, 1.);
}
`

export interface PipelineQuality {
  /** Internal resolution relative to CSS pixels times device pixel ratio. */
  scale: number
  fxaa: boolean
}

/**
 * Draws the world as an inked page: one geometry pass into a compact G-buffer,
 * one full-screen inking pass, one anti-aliasing pass.
 */
export class InkPipeline {
  readonly renderer: THREE.WebGLRenderer
  private readonly gbuffer: THREE.WebGLRenderTarget
  private readonly inked: THREE.WebGLRenderTarget
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly quadScene = new THREE.Scene()
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly composite: THREE.ShaderMaterial
  private readonly fxaa: THREE.ShaderMaterial
  private width = 1
  private height = 1
  private quality: PipelineQuality = { scale: 1, fxaa: true }

  constructor(canvas: HTMLCanvasElement, options: { preserveDrawingBuffer?: boolean } = {}) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
    })
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.setPixelRatio(1)
    renderer.info.autoReset = false
    this.renderer = renderer

    this.gbuffer = new THREE.WebGLRenderTarget(4, 4, {
      count: 3,
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    })
    this.gbuffer.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.inked = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })

    const [gColor, gNormal, gLight] = this.gbuffer.textures as [THREE.Texture, THREE.Texture, THREE.Texture]
    this.composite = new THREE.ShaderMaterial({
      name: 'ink:composite',
      glslVersion: THREE.GLSL3,
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: COMPOSITE,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: gColor },
        tNormal: { value: gNormal },
        tLight: { value: gLight },
        tDepth: { value: this.gbuffer.depthTexture },
        uRes: { value: new THREE.Vector2(1, 1) },
        uPen: { value: 1.2 },
        uInvViewProj: { value: new THREE.Matrix4() },
        uCam: { value: new THREE.Vector3() },
        uNearFar: { value: new THREE.Vector2(0.1, 1000) },
        uPixelAngle: { value: 0.001 },
        uTime: { value: 0 },
        uGrain: { value: 0.05 },
        uHaze: { value: 0.0011 },
        uHazeStart: { value: 60 },
        uNight: { value: 0 },
        uStorm: { value: 0 },
        uSunDir: { value: sunDirection },
        uMoonDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
        uSkyTop: { value: new THREE.Color() },
        uSkyMid: { value: new THREE.Color() },
        uSkyLow: { value: new THREE.Color() },
        uCloud: { value: new THREE.Color() },
        uCloudShade: { value: new THREE.Color() },
        uSun: { value: new THREE.Color() },
        uMoon: { value: new THREE.Color() },
        uShade: { value: new THREE.Color() },
        uLight: { value: new THREE.Color() },
        uInk: { value: new THREE.Color() },
        uInkFar: { value: new THREE.Color() },
        uHazeCol: { value: new THREE.Color() },
      },
    })
    this.fxaa = new THREE.ShaderMaterial({
      name: 'ink:fxaa',
      vertexShader: FXAAShader.vertexShader,
      fragmentShader: FXAAShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: { tDiffuse: { value: this.inked.texture }, resolution: { value: new THREE.Vector2(1, 1) } },
    })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.composite)
    this.quad.frustumCulled = false
    this.quadScene.add(this.quad)
    this.setPalette(NOON)
  }

  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height }
  }

  setQuality(quality: Partial<PipelineQuality>): void {
    this.quality = { ...this.quality, ...quality }
  }

  /** cssWidth and cssHeight in CSS pixels. */
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    const ratio = Math.min(devicePixelRatio, 2) * this.quality.scale
    this.width = Math.max(2, Math.round(cssWidth * ratio))
    this.height = Math.max(2, Math.round(cssHeight * ratio))
    this.renderer.setSize(this.width, this.height, false)
    this.gbuffer.setSize(this.width, this.height)
    this.inked.setSize(this.width, this.height)
    ;(this.composite.uniforms['uRes'] as THREE.IUniform<THREE.Vector2>).value.set(this.width, this.height)
    ;(this.fxaa.uniforms['resolution'] as THREE.IUniform<THREE.Vector2>).value.set(1 / this.width, 1 / this.height)
    this.setUniform('uPen', Math.max(0.85, (1.25 * this.height) / 1080 + 0.15))
  }

  setPalette(p: Palette): void {
    const set = (name: string, hex: string): void => {
      ;(this.composite.uniforms[name] as THREE.IUniform<THREE.Color>).value.copy(paint(hex))
    }
    set('uSkyTop', p.skyTop)
    set('uSkyMid', p.skyMid)
    set('uSkyLow', p.skyLow)
    set('uCloud', p.cloud)
    set('uCloudShade', p.cloudShade)
    set('uSun', p.sun)
    set('uMoon', p.moon)
    set('uShade', p.shade)
    set('uLight', p.light)
    set('uInk', p.ink)
    set('uInkFar', p.inkFar)
    set('uHazeCol', p.haze)
  }

  setUniform(name: 'uPen' | 'uTime' | 'uGrain' | 'uHaze' | 'uHazeStart' | 'uNight' | 'uStorm', value: number): void {
    ;(this.composite.uniforms[name] as THREE.IUniform<number>).value = value
  }

  setMoonDirection(direction: THREE.Vector3): void {
    ;(this.composite.uniforms['uMoonDir'] as THREE.IUniform<THREE.Vector3>).value.copy(direction).normalize()
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const { renderer } = this
    renderer.info.reset()
    camera.updateMatrixWorld()
    renderer.setRenderTarget(this.gbuffer)
    renderer.setClearColor(0x000000, 1)
    renderer.clear(true, true, false)
    renderer.render(scene, camera)

    const u = this.composite.uniforms
    ;(u['uInvViewProj'] as THREE.IUniform<THREE.Matrix4>).value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    ;(u['uCam'] as THREE.IUniform<THREE.Vector3>).value.setFromMatrixPosition(camera.matrixWorld)
    ;(u['uNearFar'] as THREE.IUniform<THREE.Vector2>).value.set(camera.near, camera.far)
    ;(u['uPixelAngle'] as THREE.IUniform<number>).value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / this.height

    this.quad.material = this.composite
    renderer.setRenderTarget(this.quality.fxaa ? this.inked : null)
    renderer.render(this.quadScene, this.quadCamera)
    if (this.quality.fxaa) {
      this.quad.material = this.fxaa
      renderer.setRenderTarget(null)
      renderer.render(this.quadScene, this.quadCamera)
    }
  }

  dispose(): void {
    this.gbuffer.dispose()
    this.inked.dispose()
    this.composite.dispose()
    this.fxaa.dispose()
    this.quad.geometry.dispose()
    this.renderer.dispose()
  }
}
