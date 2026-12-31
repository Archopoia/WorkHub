/** Shared GLSL building blocks of the ink renderer. */

export const GLSL_HASH = /* glsl */ `
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float vnoise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float a = mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z);
}
float fbm(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 19.1; a *= .5; } return s; }
`

/** Octahedral normal packing into two 8-bit channels. */
export const GLSL_PACK = /* glsl */ `
vec2 octEncode(vec3 n){
  n /= (abs(n.x) + abs(n.y) + abs(n.z));
  vec2 e = n.xz;
  if(n.y < 0.) e = (1. - abs(e.yx)) * vec2(e.x >= 0. ? 1. : -1., e.y >= 0. ? 1. : -1.);
  return e * .5 + .5;
}
vec3 octDecode(vec2 f){
  f = f * 2. - 1.;
  vec3 n = vec3(f.x, 1. - abs(f.x) - abs(f.y), f.y);
  float t = max(-n.y, 0.);
  n.x += n.x >= 0. ? -t : t;
  n.z += n.z >= 0. ? -t : t;
  return normalize(n);
}
`

/**
 * Pen strokes. A line family is described by a coordinate s (lines sit on integers);
 * strokes swell and break the way a nib does, instead of being perfect stripes.
 */
export const GLSL_STROKES = /* glsl */ `
float strokeAA(float s, float halfWidth, float aa){
  float d = abs(fract(s) - .5);
  return 1. - smoothstep(halfWidth - aa, halfWidth + aa, d);
}
/* s: across the lines, t: along them, tone: 0 none .. 1 dense. */
float penLines(float s, float t, float tone, float seed){
  float wob = (vnoise(vec2(t * .9, floor(s) * 1.7 + seed)) - .5) * .28;
  float ss = s + wob;
  float id = floor(ss);
  float swell = .55 + .45 * vnoise(vec2(t * 1.6 + hash11(id + seed) * 31., id * .37 + seed));
  float gap = smoothstep(.16, .30, vnoise(vec2(t * .55 + hash11(id * 3.1 + seed) * 57., id * 1.91)) + tone * .55);
  float px1 = max(fwidth(s), 1e-5);
  /* a nib has a size: strokes never grow thicker on the page than about two pixels each side */
  float w = min(.30 * tone * swell, px1 * mix(.55, 1.55, swell));
  float aa = clamp(px1 * .75, .0005, .5);
  float density = clamp(1.6 - fwidth(s) * 2.2, 0., 1.);
  return strokeAA(ss, w, aa) * gap * density * step(.02, tone);
}
`
