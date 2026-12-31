import{D,E,F,K,R as i,St as a,V,_t as s,bt as c,i as l,m,rt as d,xt as f,z}from"./three-CF-eJgnW.js";var e=`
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
`,t=`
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
`,n=`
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
`,_={share:.123,least:8,most:32},v={half:.655,ahead:.42},y={from:.86,to:.96},b=1.5,x=.1,S=90,C=.09,w={fine:1.5,coarse:40},T={steps:8,deeper:6},h=new f,u=new f,O=new f,k=new f,A=new f,j=new V,M=new f,N=new f(0,1,0),P=new f(0,0,1),g=[new f,new f,new f,new f],I=.65,L=class extends E{right=new f;up=new f;back=new f;x=0;y=0;z=0;half=1;above=1;below=1;least=0;off=0;finer=null;outline=[];frame(e,t){let n=e.map(e=>({x:this.right.dot(e),y:this.up.dot(e)}));this.outline.length=0;for(let e of n)for(let r of n){let i=Math.hypot(r.x-e.x,r.y-e.y);if(i<1e-6)continue;let a=(r.y-e.y)/i,V=(e.x-r.x)/i,s=a*e.x+V*e.y;n.every(e=>a*e.x+V*e.y<=s+1e-4)&&this.outline.push({x:a,y:V,d:s+t})}}holds(e,t,n){let r=this.half*y.from-b-n;return Math.abs(e-this.x)<r&&Math.abs(t-this.y)<r}intersectsSphere({center:e,radius:t}){if(t<this.least)return!1;let n=this.right.dot(e),r=this.up.dot(e),i=this.back.dot(e)-this.z;if(Math.abs(n-this.x)>this.half+t||Math.abs(r-this.y)>this.half+t||i-t>this.above||i+t<-this.below)return!1;for(let e of this.outline)if(e.x*n+e.y*r>e.d+t)return!1;return!this.finer?.holds(n,r,t)}},r=class e extends F{isSunLightShadow=!0;ground=()=>0;every=2;onMap=()=>void 0;_cascadeData=[new a,new a];cameras=[new K,new K];matrices=[new V,new V];beams=[new L,new L];tiles=[new a(0,0,1,1),new a(1,0,1,1)];extents=new c(2,1);sun=new f;faces=2;age=1/0;time=0;drawnAt=new c;constructor(){super(new K(-1,1,1,-1,.5,260)),this.mapSize.set(2048,2048),this.camera.layers.enable(1),this.beams[1].finer=this.beams[0]}static of(t){if(t.shadow instanceof e)return t.shadow;let n=new e;return n.mapSize.copy(t.shadow.mapSize),n.camera.far=t.shadow.camera.far,t.shadow.dispose(),t.shadow=n,n}renew(){this.age=1/0}plan(e,t,n){let[r,i]=this.beams,a=this.camera.far;O.copy(e).normalize();let V=O.distanceToSquared(this.sun)>1e-10;this.sun.copy(O),j.lookAt(M,k.copy(O).negate(),Math.abs(O.y)>.99?P:N).extractBasis(h,u,O);let s=k.setFromMatrixPosition(t.matrixWorld).clone();t.getWorldDirection(A);let c=Math.asin(z.clamp(A.y,-1,1)),l=Math.hypot(A.x,A.z)||1,m=Math.max(.5,s.y-this.ground(s.x,s.z)),d=z.clamp(z.degToRad(t.fov)/2-c,.07,1.5),f=Math.min(m/Math.tan(d),25+m*1.5),D=z.clamp(a*_.share,_.least,_.most),E=e=>{let t=s.x+A.x/l*e,n=s.z+A.z/l*e;return k.set(t,this.ground(t,n),n)},F=Math.hypot(1,1/Math.max(C,O.y));this.lay(0,E(f+D*.55),D),r.frame(this.seen(t,s,f+D*(.55+F)),w.fine);let y=Math.max(Math.abs(r.x-this.drawnAt.x),Math.abs(r.y-this.drawnAt.y))>b,S=!this.map||this.map.width!==this.mapSize.x*2||this.map.height!==this.mapSize.y;this.age++;let T=S||y||V||this.age>=this.every||Math.abs(n-this.time)>x;T&&(this.lay(1,E(a*v.ahead),a*v.half),i.frame(this.seen(t,s,a*(v.ahead+v.half*F)),w.coarse),i.least=i.half/this.mapSize.x*3,this.drawnAt.set(r.x,r.y),this.age=0,this.time=n),this.faces=T?2:1,this.map&&(this.map.scissor.set(0,0,this.mapSize.x,this.mapSize.y),this.map.scissorTest=!T)}seen(e,t,n){let r=this.ground(t.x,t.z);g.forEach((i,a)=>{i.set(a===1||a===2?1:-1,a>1?1:-1,1).unproject(e).sub(t),i.multiplyScalar(n/i.dot(A)).add(t);for(let e of[i,k.copy(A).multiplyScalar(n).add(t)])for(let n=1;n<=T.steps;n++)r=Math.min(r,this.ground(t.x+(e.x-t.x)*n/T.steps,t.z+(e.z-t.z)*n/T.steps))}),r-=T.deeper;let i=[t];return g.forEach((e,n)=>{let a=g[(n+1)%4];i.push(e.y<r?t.clone().lerp(e,(t.y-r)/(t.y-e.y)):e.clone()),e.y<r!=a.y<r&&i.push(e.clone().lerp(a,(r-e.y)/(a.y-e.y)))}),i}lay(e,t,n){let r=this.beams[e],i=this.cameras[e],a=n*2/this.mapSize.x;r.right.copy(h),r.up.copy(u),r.back.copy(O),r.half=n,r.off=a*I,r.x=Math.round(h.dot(t)/a)*a,r.y=Math.round(u.dot(t)/a)*a,r.z=O.dot(t);let V=Math.max(C,O.y),s=n*Math.sqrt(1-V*V)/V;r.above=s+S/V,r.below=s+80,i.position.copy(M).addScaledVector(h,r.x).addScaledVector(u,r.y).addScaledVector(O,r.z+r.above),i.quaternion.setFromRotationMatrix(j),i.left=i.bottom=-n,i.right=i.top=n,i.near=0,i.far=r.above+r.below,i.updateProjectionMatrix(),i.updateMatrixWorld(),i.userData.beam=r,this.matrices[e].set(.25,0,0,e===0?.25:.75,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(i.projectionMatrix).multiply(i.matrixWorldInverse),this._cascadeData[e].set(a*1.8,(.02+a*.5)/i.far,.5/this.mapSize.x,1/this.mapSize.y)}getViewportCount(){return this.faces}updateMatrices(){this.faces=2}getCamera(e=0){return e===0?this.cameras[0]:this.cameras[1]}getMatrix(e=0){return e===0?this.matrices[0]:this.matrices[1]}getFrustum(e=0){return e===0?this.beams[0]:this.beams[1]}getViewport(e){return this.onMap(e===0?this.beams[0].off:this.beams[1].off),e===0?this.tiles[0]:this.tiles[1]}getFrameExtents(){return this.extents}};function p(e){let t=e.userData.beam;return t instanceof L?t:null}var B=`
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
    float fine = 1. - smoothstep(${y.from}, ${y.to}, max(ea.x, ea.y));
    float near = 1., far = 1.;
    if(fine > 0.) near = sunTaps(vec3(a.xy, a.z - sunShadowCascade[0].y), sunShadowCascade[0].zw);
    if(fine < 1.){
      vec3 b = (sunShadowMatrix[1] * vec4(p + n * sunShadowCascade[1].x, 1.)).xyz;
      vec2 eb = abs(vec2(b.x * 4. - 3., b.y * 2. - 1.));
      float coarse = 1. - smoothstep(${y.from}, ${y.to}, max(eb.x, eb.y));
      if(coarse > 0.) far = mix(1., sunTaps(vec3(b.xy, b.z - sunShadowCascade[1].y), sunShadowCascade[1].zw), coarse);
    }
    /* half in shade counts as shade: what is as thin as a texel, a leg or a rope, would throw no shadow otherwise */
    return max(0., mix(far, near, fine) * 1.333 - .333);
  #else
    return 1.;
  #endif
}
`,o={plain:0,stone:1,brick:2,plank:3,metal:4,cloth:5,strata:6,thatch:7,tile:8,bone:9,leaf:10,water:11,fall:12,plaster:13},H={uTime:{value:0},uWind:{value:new c(.86,.51)}},U={texels:5,row:128},W=`
uniform highp sampler2D tPieces;
attribute vec2 tag;   /* part, piece */
vec4 pieceTexel(int k){ int i = int(tag.y + .5); return texelFetch(tPieces, ivec2((i % ${U.row}) * ${U.texels} + k, i / ${U.row}), 0); }
`,G=`
uniform float uTime;
uniform vec2 uWind;
vec2 swayed(vec3 p, vec3 origin, float sway){
  float lift = max(0., p.y - origin.y);
  float ph = dot(origin.xz, vec2(.13, .17)) + uTime * 1.7;
  return p.xz + uWind * sway * lift * (.55 + .45 * sin(ph) + .25 * sin(ph * 2.7 + 1.3));
}
`,R=`
#include <common>
${G}
#ifdef INK_BUNDLE
  ${W}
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
${e}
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
`,q=`
${G}
${W}
void main(){
  vec4 row0 = pieceTexel(0), row1 = pieceTexel(1), row2 = pieceTexel(2);
  vec4 here = vec4(position, 1.);
  vec3 p = vec3(dot(row0, here), dot(row1, here), dot(row2, here));
  float sway = pieceTexel(4).z;
  if(sway > 0.) p.xz = swayed(p, vec3(row0.w, row1.w, row2.w), sway);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`,J=`
layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormal;
layout(location = 2) out vec4 gLight;
#include <common>
#include <packing>
#include <lights_pars_begin>
${B}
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
${e}
${t}
${n}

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
`,Y=new f(-.72,.5,-.3).normalize(),X=new Map,Z=new WeakMap;function Q(e){return Z.get(e)}function $({pattern:e,local:t,side:n},r,i,a){let V=new d({name:`ink:${e}`,glslVersion:D,lights:!0,vertexColors:r,side:n,defines:{INK_PATTERN:o[e],...t?{INK_LOCAL:``}:{},...i},uniforms:{...s.clone(l.lights),uTime:H.uTime,uWind:H.uWind,uSunDir:{value:Y},...a},vertexShader:R,fragmentShader:J});return V.toneMapped=!1,V.shadowSide=2,V}function ee(e={}){let{color:t=`#ffffff`,pattern:n=`plain`,scale:r=1,hatch:a=1,line:V=1,glow:s=0,vertexColors:l=!1,side:d=0,local:f=!1,sway:z=0,flow:D=[0,0],tinted:E=!1,joined:F=n===`water`}=e,_=new m().setStyle(typeof t==`string`?t:`#${new m(t).getHexString()}`,i),v=[_.getHexString(i),n,r,a,V,s,l,d,f,z,D[0],D[1],E,F].join(`|`),y=X.get(v);if(y)return y;let b=$({pattern:n,local:f,side:d},l,E?{USE_INSTANCING_COLOR:``}:{},{uColor:{value:_},uScale:{value:r},uHatch:{value:a},uLine:{value:V},uGlow:{value:s},uSway:{value:z},uJoined:{value:F},uFlow:{value:new c(D[0],D[1])}});return X.set(v,b),Z.set(b,{color:_,pattern:n,scale:r,hatch:a,line:V,glow:s,vertexColors:l,side:d,local:f,sway:z,flow:D,tinted:E,joined:F}),b}function te(e,t){return $(e,!0,{INK_BUNDLE:``},{tPieces:t})}function ne(e){return new d({name:`ink:shade`,vertexShader:q,fragmentShader:`void main(){ gl_FragColor = vec4(1.); }`,uniforms:{uTime:H.uTime,uWind:H.uWind,tPieces:e}})}export{H as a,B as c,e as d,t as f,ee as i,r as l,te as n,Q as o,n as p,ne as r,Y as s,U as t,p as u};