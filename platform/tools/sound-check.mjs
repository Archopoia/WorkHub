/**
 * Listens with numbers and pictures: renders every sound of sound.html offline in headless
 * Chromium, measures it and draws spectrograms.
 *   node tools/sound-check.mjs                    all effects and scenes
 *   node tools/sound-check.mjs effects [text]     effects whose name or group contains the text
 *   node tools/sound-check.mjs scenes [text]      scenes; add --stems to hear music, ambience and effects apart
 *   node tools/sound-check.mjs play [minutes]     busy play at random (3 minutes unless told otherwise): does anything pile up?
 * --wav also saves the sound itself. Pictures go to $SHOTS_DIR (or the system's temporary folder).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const db = (x) => 20 * Math.log10(Math.max(1e-9, x))

// ---------------------------------------------------------------- measuring

/** In-place radix-2 FFT. */
function fft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len
    const wr = Math.cos(a)
    const wi = Math.sin(a)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < len / 2; k++) {
        const p = i + k
        const q = p + len / 2
        const tr = re[q] * cr - im[q] * ci
        const ti = re[q] * ci + im[q] * cr
        re[q] = re[p] - tr
        im[q] = im[p] - ti
        re[p] += tr
        im[p] += ti
        const next = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = next
      }
    }
  }
}

/** Power spectrum of `size` samples centred on `at`. */
function power(x, at, size) {
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  const from = Math.round(at - size / 2)
  for (let i = 0; i < size; i++) re[i] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
  fft(re, im)
  const out = new Float64Array(size / 2)
  for (let i = 0; i < size / 2; i++) out[i] = ((re[i] * re[i] + im[i] * im[i]) * 16) / (size * size) / 1.5
  return out
}

/** Loudness after ITU-R BS.1770: K-weighting, 400 ms blocks, two gates. */
function loudness(channels, rate) {
  if (rate !== 48000) throw new Error('loudness needs 48 kHz')
  const stage = (b, a) => (x) => {
    const y = new Float64Array(x.length)
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0
    for (let i = 0; i < x.length; i++) {
      const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v
      y[i] = v
    }
    return y
  }
  const shelf = stage([1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585])
  const high = stage([1, -2, 1], [-1.99004745483398, 0.99007225036621])
  const weighted = channels.map((c) => high(shelf(c)))
  const block = Math.round(rate * 0.4)
  const hop = Math.round(rate * 0.1)
  const length = Math.max(block, channels[0].length)
  const blocks = []
  for (let s = 0; s + block <= length; s += hop) {
    let sum = 0
    for (const w of weighted) for (let i = s; i < s + block && i < w.length; i++) sum += w[i] * w[i]
    blocks.push(sum / block)
  }
  const lufs = (p) => (p > 0 ? -0.691 + 10 * Math.log10(p) : -120)
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)
  const loud = blocks.filter((p) => lufs(p) > -70)
  const gate = lufs(mean(loud)) - 10
  return { integrated: lufs(mean(loud.filter((p) => lufs(p) > gate))), momentary: lufs(Math.max(...blocks)), blocks: blocks.map(lufs) }
}

const BANDS = [[20, 120, 'sub'], [120, 500, 'low'], [500, 2000, 'mid'], [2000, 6000, 'high'], [6000, 20000, 'air']]

function measure(channels, rate) {
  const n = channels[0].length
  let peak = 0, sum = 0, clipped = 0, offset = 0, start = 0, end = 0, click = 0
  for (const c of channels) {
    let dc = 0
    for (let i = 0; i < n; i++) {
      const v = Math.abs(c[i])
      if (v > peak) peak = v
      if (v >= 0.999) clipped++
      sum += c[i] * c[i]
      dc += c[i]
    }
    offset = Math.max(offset, Math.abs(dc / n))
    // Edges: the biggest jump of the first and last 3 ms, silence before and after included.
    const edge = Math.round(rate * 0.003)
    let last = 0
    for (let i = 0; i < edge; i++) { start = Math.max(start, Math.abs(c[i] - last)); last = c[i] }
    last = 0
    for (let i = n - 1; i >= n - edge; i--) { end = Math.max(end, Math.abs(c[i] - last)); last = c[i] }
    // Clicks: a sample-to-sample jump far above its surroundings (second difference against the local level).
    const half = Math.round(rate * 0.004)
    const d = new Float64Array(n)
    for (let i = 2; i < n; i++) d[i] = Math.abs(c[i] - 2 * c[i - 1] + c[i - 2])
    let run = 0
    for (let i = 0; i < Math.min(n, 2 * half); i++) run += d[i]
    for (let i = half; i < n - half - 1; i++) {
      const around = (run - d[i] - d[i - 1] - d[i + 1]) / (2 * half - 3)
      if (d[i] > 0.002) click = Math.max(click, d[i] / (around + 1e-5))
      run += d[i + half] - d[i - half]
    }
  }
  const mono = new Float32Array(n)
  for (const c of channels) for (let i = 0; i < n; i++) mono[i] += c[i] / channels.length
  // Long-term spectrum.
  const size = 4096
  const total = new Float64Array(size / 2)
  let frames = 0
  for (let s = size / 2; s < n + size / 2; s += size / 2) { const p = power(mono, s, size); for (let i = 0; i < p.length; i++) total[i] += p[i]; frames++ }
  let energy = 0, centroid = 0, logs = 0, lin = 0, bins = 0
  const bands = BANDS.map(() => 0)
  for (let i = 1; i < total.length; i++) {
    const hz = (i * rate) / size
    energy += total[i]
    centroid += total[i] * hz
    BANDS.forEach(([lo, hi], b) => { if (hz >= lo && hz < hi) bands[b] += total[i] })
    if (hz > 80 && hz < 12000) { logs += Math.log(total[i] / frames + 1e-16); lin += total[i] / frames; bins++ }
  }
  // Share of all energy that sits in the strongest line of the spectrum: 1 is a bare sine.
  const top = total.indexOf(Math.max(...total))
  const line = total.slice(Math.max(1, top - 2), top + 3).reduce((a, b) => a + b, 0)
  const { integrated, momentary, blocks } = loudness(channels, rate)
  return {
    seconds: n / rate,
    peak: db(peak),
    rms: db(Math.sqrt(sum / n / channels.length)),
    lufs: integrated,
    loudest: momentary,
    blocks,
    clipped,
    offset,
    start: db(start),
    end: db(end),
    click,
    centroid: energy ? centroid / energy : 0,
    flatness: lin ? Math.exp(logs / bins) / (lin / bins) : 0,
    purity: energy ? line / energy : 0,
    bands: bands.map((b) => (energy ? (100 * b) / energy : 0)),
  }
}

// ---------------------------------------------------------------- pictures

const GLYPHS = Object.fromEntries(
  `0:3e4549513e 1:00427f4000 2:4261514946 3:2241494936 4:1814127f10 5:2745454539 6:3c4a494930 7:0171090503 8:3649494936 9:064949291e
A:7e0909097e B:7f49494936 C:3e41414122 D:7f4141413e E:7f49494941 F:7f09090901 G:3e4149493a H:7f0808087f I:00417f4100 J:2040413f01 K:7f08142241 L:7f40404040 M:7f020c027f N:7f0408107f O:3e4141413e P:7f09090906 Q:3e4151215e R:7f09192946 S:2649494932 T:01017f0101 U:3f4040403f V:1f2040201f W:3f4038403f X:6314081463 Y:0708700807 Z:6151494543
.:0060600000 -:0808080808 ::0036360000 %:2313086462 /:2010080402 ,:0050300000 +:08083e0808 (:001c224100 ):0041221c00 _:4040404040`
    .split(/\s+/)
    .map((g) => { const k = g.lastIndexOf(':'); return [g.slice(0, k), g.slice(k + 1).match(/../g).map((h) => parseInt(h, 16))] }),
)

class Picture {
  constructor(width, height, ground = [18, 16, 28]) {
    this.width = width
    this.height = height
    this.data = Buffer.alloc(width * height * 3)
    for (let i = 0; i < width * height; i++) this.data.set(ground, i * 3)
  }
  dot(x, y, [r, g, b], a = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const k = (y * this.width + x) * 3
    this.data[k] += (r - this.data[k]) * a
    this.data[k + 1] += (g - this.data[k + 1]) * a
    this.data[k + 2] += (b - this.data[k + 2]) * a
  }
  text(x, y, words, color = [240, 232, 214]) {
    for (const ch of String(words).toUpperCase()) {
      const glyph = GLYPHS[ch]
      if (glyph) glyph.forEach((column, i) => { for (let b = 0; b < 7; b++) if ((column >> b) & 1) this.dot(x + i, y + b, color) })
      x += 6
    }
  }
  paste(other, x0, y0) {
    for (let y = 0; y < other.height; y++) other.data.copy(this.data, ((y0 + y) * this.width + x0) * 3, y * other.width * 3, (y + 1) * other.width * 3)
  }
  save(path) {
    const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
    const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
    const chunk = (type, body) => {
      const head = Buffer.alloc(4); head.writeUInt32BE(body.length)
      const name = Buffer.concat([Buffer.from(type), body])
      const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(name))
      return Buffer.concat([head, name, tail])
    }
    const header = Buffer.alloc(13)
    header.writeUInt32BE(this.width, 0); header.writeUInt32BE(this.height, 4); header[8] = 8; header[9] = 2
    const rows = Buffer.alloc((this.width * 3 + 1) * this.height)
    for (let y = 0; y < this.height; y++) this.data.copy(rows, y * (this.width * 3 + 1) + 1, y * this.width * 3, (y + 1) * this.width * 3)
    writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]))
  }
}

const HEAT = [[0, [18, 16, 28]], [0.25, [62, 28, 92]], [0.5, [164, 54, 98]], [0.72, [236, 118, 72]], [0.88, [250, 200, 98]], [1, [255, 252, 224]]]
function heat(t) {
  t = Math.min(1, Math.max(0, t))
  let k = 1
  while (HEAT[k][0] < t) k++
  const [a, ca] = HEAT[k - 1]
  const [b, cb] = HEAT[k]
  const f = (t - a) / (b - a)
  return ca.map((v, i) => v + (cb[i] - v) * f)
}

/** Waveform above, log-frequency spectrogram below (long windows for lows, short ones for highs). */
function panel(name, channels, rate, stats, { width = 620, wave = 50, height = 230, range = 78 } = {}) {
  const n = channels[0].length
  const pic = new Picture(width, 24 + wave + height)
  pic.text(4, 3, `${name}  ${stats.seconds.toFixed(2)}S  PEAK ${stats.peak.toFixed(1)}  LUFS ${stats.lufs.toFixed(1)}  MAX ${stats.loudest.toFixed(1)}`)
  pic.text(4, 13, `CENTROID ${stats.centroid.toFixed(0)}  FLAT ${stats.flatness.toFixed(3)}  CLICK ${stats.click.toFixed(0)}  ${stats.bands.map((b, i) => `${BANDS[i][2]} ${b.toFixed(0)}`).join(' ')}`, [160, 150, 170])
  const top = Math.max(...channels.map((c) => c.reduce((a, v) => Math.max(a, Math.abs(v)), 0))) || 1
  const mono = new Float32Array(n)
  for (const c of channels) for (let i = 0; i < n; i++) mono[i] += c[i] / channels.length
  for (let x = 0; x < width; x++) {
    const a = Math.floor((x * n) / width), b = Math.max(a + 1, Math.floor(((x + 1) * n) / width))
    let lo = 0, hi = 0
    for (let i = a; i < b; i++) { lo = Math.min(lo, mono[i]); hi = Math.max(hi, mono[i]) }
    const y0 = Math.round(24 + wave / 2 - (hi / top) * (wave / 2 - 1)), y1 = Math.round(24 + wave / 2 - (lo / top) * (wave / 2 - 1))
    for (let y = y0; y <= y1; y++) pic.dot(x, y, [155, 211, 214])
  }
  const lowest = 40, highest = 20000
  const sizes = stats.seconds < 0.9 ? [2048, 1024, 256] : stats.seconds < 4 ? [4096, 2048, 512] : [8192, 2048, 512]
  const column = new Float64Array(height)
  const image = new Float64Array(width * height)
  let most = 1e-12
  for (let x = 0; x < width; x++) {
    const at = ((x + 0.5) * n) / width
    const spectra = sizes.map((s) => power(mono, at, s))
    for (let y = 0; y < height; y++) {
      const h0 = lowest * (highest / lowest) ** ((height - y - 1) / height)
      const h1 = lowest * (highest / lowest) ** ((height - y) / height)
      const s = h0 < 500 ? 0 : h0 < 3000 ? 1 : 2
      const p = spectra[s]
      const b0 = (h0 * sizes[s]) / rate, b1 = (h1 * sizes[s]) / rate
      let v = 0
      if (b1 - b0 < 1) { const i = Math.floor((b0 + b1) / 2), f = (b0 + b1) / 2 - i; v = (p[i] ?? 0) * (1 - f) + (p[i + 1] ?? 0) * f }
      else for (let i = Math.floor(b0); i < b1; i++) v = Math.max(v, p[i] ?? 0)
      // Even out the window lengths so noise looks alike across the seams.
      column[y] = v * (sizes[s] / 2048) ** 0.5
      image[y * width + x] = column[y]
      most = Math.max(most, column[y])
    }
  }
  const ceiling = 10 * Math.log10(most)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pic.dot(x, 24 + wave + y, heat((10 * Math.log10(image[y * width + x] + 1e-15) - ceiling + range) / range))
  for (const hz of [100, 200, 500, 1000, 2000, 5000, 10000]) {
    const y = 24 + wave + height - Math.round((Math.log(hz / lowest) / Math.log(highest / lowest)) * height)
    for (let x = 0; x < width; x += 4) pic.dot(x, y, [255, 255, 255], 0.22)
    pic.text(2, y - 8, hz >= 1000 ? `${hz / 1000}K` : hz, [190, 190, 200])
  }
  const step = stats.seconds > 20 ? 5 : stats.seconds > 6 ? 1 : stats.seconds > 2 ? 0.5 : stats.seconds > 0.6 ? 0.1 : 0.05
  for (let t = step; t < stats.seconds; t += step) { const x = Math.round((t / stats.seconds) * width); for (let y = 24 + wave; y < pic.height; y += 4) pic.dot(x, y, [255, 255, 255], 0.2) }
  return pic
}

function sheet(panels, columns) {
  const w = Math.max(...panels.map((p) => p.width)) + 6
  const h = Math.max(...panels.map((p) => p.height)) + 6
  const pic = new Picture(w * columns, h * Math.ceil(panels.length / columns), [48, 44, 62])
  panels.forEach((p, i) => pic.paste(p, (i % columns) * w + 3, Math.floor(i / columns) * h + 3))
  return pic
}

function saveWav(path, channels, rate) {
  const n = channels[0].length
  const buf = Buffer.alloc(44 + n * channels.length * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(buf.length - 8, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(channels.length, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * channels.length * 2, 28); buf.writeUInt16LE(channels.length * 2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(n * channels.length * 2, 40)
  for (let i = 0; i < n; i++) channels.forEach((c, k) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), 44 + (i * channels.length + k) * 2))
  writeFileSync(path, buf)
}

// ---------------------------------------------------------------- listening

const words = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const flag = (name) => process.argv.includes(`--${name}`)
const [what = 'all', text = ''] = words
const out = process.env.SHOTS_DIR ?? join(tmpdir(), 'sound-check')
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage()
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)) })
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
// Somebody saving a file must not reload the page in the middle of a measurement.
await page.routeWebSocket(/.*/, () => {})
await page.goto('http://localhost:5173/sound.html')
await page.waitForFunction(() => document.title === 'ready')
const bench = await page.evaluate(() => ({ effects: window.__sound.effects, scenes: window.__sound.scenes }))

/** `lead` seconds of nothing before and `tail` seconds after, so that both edges of a sound can be judged. */
async function render(exhibit, volumes, lead = 0, tail = 0) {
  const calls = exhibit.calls.map(([at, ...call]) => [at + lead, ...call])
  const r = await page.evaluate(([seconds, c, v]) => window.__sound.render(seconds, c, v), [exhibit.seconds + lead + tail, calls, volumes])
  const channel = (text) => { const b = Buffer.from(text, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
  return { rate: r.rate, channels: [channel(r.left), channel(r.right)] }
}

/** What is wrong with a sound, in words. */
function complaints(m, scene) {
  const list = []
  if (!Number.isFinite(m.rms)) list.push('not a number')
  if (m.peak > -1) list.push(`peak ${m.peak.toFixed(1)}`)
  if (m.clipped) list.push(`${m.clipped} clipped`)
  if (m.offset > 0.002) list.push('offset')
  if (scene) return list
  if (m.peak > -8) list.push('too loud')
  if (m.peak < -34) list.push('too quiet')
  if (m.start > -34) list.push('click at start')
  if (m.end > -60) list.push('cut off at end')
  if (m.flatness > 0.4) list.push('only noise')
  if (m.purity > 0.985) list.push('bare sine')
  return list
}

/** Everything a player and a world can ask for, all of it at once and at random, but the same every time. */
function busyPlay(seconds) {
  let state = 1
  const rnd = (from = 0, to = 1) => from + ((to - from) * (state = (state * 48271) % 2147483647)) / 2147483647
  const any = (list) => list[Math.floor(rnd(0, list.length))]
  const near = () => ({ x: rnd(-9, 9), z: rnd(-9, 9) })
  const who = () => any(['mara', 'odo', 'ines', 'bako', 'keeper'])
  const ground = () => any(['sand', 'stone', 'wood', 'grass', 'water', 'metal'])
  const water = () => ({ x: rnd(-40, 40), y: 0, z: rnd(-40, 40), size: rnd(), kind: any(['stream', 'fall', 'pool', 'drip']) })
  // How many seconds lie between two of them, and what is called.
  const habits = [
    [0.1, (t) => ['setListener', { x: 30 * Math.sin(t / 30), y: 1.6, z: 30 * Math.cos(t / 23), yaw: t / 9 }]],
    [0.1, (t) => ['setAir', { wind: 0.5 + 0.5 * Math.sin(t / 31), height: 0.5 + 0.5 * Math.sin(t / 47), speed: 0.5 + 0.5 * Math.sin(t / 12), storm: 0.5 + 0.5 * Math.sin(t / 23), night: 0.5 + 0.5 * Math.sin(t / 40) }]],
    [0.2, (t) => ['skiff', t % 40 < 20 ? 14 + 12 * Math.sin(t / 3) : null]],
    [0.3, () => ['step', { surface: ground(), run: rnd() < 0.5 }]],
    [0.1, (t) => ['valve', t % 9 < 4 ? 0.1 : 0]],
    [0.1, (t) => ['lever', (t % 5) / 4]],
    [0.5, () => [any(['ratchet', 'stone', 'wood', 'metal', 'sand', 'chalk', 'cloth', 'shutter', 'flash']), near()]],
    [2, () => [any(['focus', 'confirm', 'back', 'page', 'paper', 'jump'])]],
    [2, () => ['alarm', Math.floor(rnd(0, 6)), near()]],
    [2, () => ['bell', Math.floor(rnd(0, 8)), near()]],
    [2, () => ['pigment', Math.floor(rnd(0, 8)), near()]],
    [2, () => ['say', who(), Math.floor(rnd(3, 26)), any(['calm', 'warm', 'asking', 'worried', 'stern', 'sad', 'urgent']), Math.floor(rnd(0, 1e6)), near()]],
    [3, () => [any(['waterSplash', 'rope', 'land']), rnd()]],
    [6, () => [any(['door', 'pour', 'fire']), rnd() < 0.5, near()]],
    [6, () => [any(['glide', 'lens']), rnd() < 0.5]],
    [7, () => ['hush', who()]],
    [9, () => [any(['whistle', 'horn', 'gong']), near()]],
    [9, () => [any(['setLife', 'setRoom']), rnd()]],
    [12, () => ['setWaters', Array.from({ length: 12 }, water)]],
    [16, () => ['setScene', { region: Math.floor(rnd(0, 8)), act: any(['calm', 'travel', 'work', 'tension', 'wonder', 'rest']), life: rnd() }]],
    [20, () => ['setVolumes', { [any(['music', 'ambience', 'effects', 'voices'])]: rnd(0.4, 1) }]],
    [70, () => ['awakening', rnd(14, 40)]],
  ]
  const calls = []
  for (const [gap, call] of habits) for (let t = gap * rnd(); t < seconds; t += gap * rnd(0.5, 1.5)) calls.push([t, ...call(t)])
  return { seconds, calls }
}

let bad = 0
function report(name, m, scene) {
  const wrong = complaints(m, scene)
  if (wrong.length) bad++
  const n = (v, d = 1) => v.toFixed(d).padStart(d ? 6 : 5)
  console.log(`${name.padEnd(30)} peak ${n(m.peak)}  rms ${n(m.rms)}  lufs ${n(m.lufs)}  max ${n(m.loudest)}  start ${n(m.start, 0)}  end ${n(m.end, 0)}  click ${n(m.click, 0)}  dc ${m.offset.toExponential(0)}  centre ${n(m.centroid, 0)}  flat ${m.flatness.toFixed(2)}  pure ${m.purity.toFixed(2)}  ${m.bands.map((b) => b.toFixed(0).padStart(3)).join('')}  ${wrong.length ? `<- ${wrong.join(', ')}` : ''}`)
}
const matches = (e) => `${e.group} ${e.name}`.toLowerCase().includes(text.toLowerCase())

if (what === 'all' || what === 'effects') {
  const groups = Map.groupBy(bench.effects.filter(matches), (e) => e.group)
  for (const [group, list] of groups) {
    const panels = []
    for (const e of list) {
      const { rate, channels } = await render(e, { music: 0, ambience: 0 }, 0.2, 1.7)
      const m = measure(channels, rate)
      report(e.name, m, false)
      panels.push(panel(e.name, channels, rate, m, { width: 470, height: 170, wave: 40 }))
      if (flag('wav')) saveWav(join(out, `sound_${e.name.replace(/\W+/g, '_')}.wav`), channels, rate)
    }
    sheet(panels, 4).save(join(out, `sound_${group.toLowerCase()}.png`))
  }
}
if (what === 'all' || what === 'scenes') {
  const apart = { music: { ambience: 0, effects: 0 }, ambience: { music: 0, effects: 0 }, effects: { music: 0, ambience: 0 } }
  for (const e of bench.scenes.filter(matches)) {
    const panels = []
    const stems = [['', {}]]
    if (flag('stems')) for (const [bus, volumes] of Object.entries(apart)) if (bus !== 'effects' || e.calls.some(([, method]) => !method.startsWith('set'))) stems.push([` (${bus})`, volumes])
    for (const [stem, volumes] of stems) {
      const { rate, channels } = await render(e, volumes)
      const m = measure(channels, rate)
      report(e.name + stem, m, true)
      panels.push(panel(e.name + stem, channels, rate, m, { width: 1240, height: 250, wave: 60 }))
      if (flag('wav')) saveWav(join(out, `scene_${(e.name + stem).replace(/\W+/g, '_')}.wav`), channels, rate)
    }
    sheet(panels, 1).save(join(out, `scene_${e.name.replace(/\W+/g, '_')}.png`))
  }
}
if (what === 'play') {
  const cdp = await page.context().newCDPSession(page)
  const living = new Set()
  cdp.on('WebAudio.audioNodeCreated', ({ node }) => living.add(node.nodeId))
  cdp.on('WebAudio.audioNodeWillBeDestroyed', ({ nodeId }) => living.delete(nodeId))
  await cdp.send('WebAudio.enable')
  const census = []
  let playing = true
  const count = async () => {
    while (playing) {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      await cdp.send('HeapProfiler.collectGarbage')
      census.push(living.size)
    }
  }
  const counting = count()
  const { rate, channels } = await render(busyPlay(60 * (Number(text) || 3)), {})
  playing = false
  await counting
  const m = measure(channels, rate)
  report('busy play', m, true)
  panel('busy play', channels, rate, m, { width: 1240, height: 250, wave: 60 }).save(join(out, 'play.png'))
  // Busy moments differ; what is left in the quietest ones must not grow. The beginning does not count.
  const third = Math.floor(census.length / 3)
  const piling = Math.min(...census.slice(-third)) > 1.5 * Math.min(...census.slice(third, -third))
  if (piling) bad++
  console.log(`living audio nodes, every three seconds: ${census.join(' ')}${piling ? '  <- piling up' : ''}`)
}
await browser.close()
console.log(bad ? `${bad} to look at` : 'nothing to complain about')
