import { ACTS, MOODS, Sound, SURFACES, type Act, type Volumes, type Water } from '@/engine/audio'
import { Foundry } from '@/engine/audio/Foundry'

/**
 * Listening bench. Every sound has a button; `window.__sound` renders the same things
 * offline, faster than real time, so that a script can measure them (tools/sound-check.mjs).
 */

/** One call to the sound machine: when (seconds), which method, with what. */
type Call = [at: number, method: string, ...args: unknown[]]

interface Exhibit {
  name: string
  group: string
  seconds: number
  calls: Call[]
}

const REGIONS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']

const every = (n: number, gap: number, method: string, ...args: unknown[]): Call[] => Array.from({ length: n }, (_, i): Call => [i * gap, method, ...args])

const effects: Exhibit[] = [
  ...SURFACES.flatMap((surface): Exhibit[] => [
    { name: `walk ${surface}`, group: 'Moving', seconds: 2.4, calls: every(4, 0.52, 'step', { surface, run: false }) },
    { name: `run ${surface}`, group: 'Moving', seconds: 2.2, calls: every(6, 0.29, 'step', { surface, run: true }) },
  ]),
  { name: 'jump', group: 'Moving', seconds: 1, calls: [[0, 'jump']] },
  { name: 'land softly', group: 'Moving', seconds: 1, calls: [[0, 'land', 0.15, 'sand']] },
  { name: 'land hard', group: 'Moving', seconds: 1.2, calls: [[0, 'land', 1, 'stone']] },
  { name: 'cloth', group: 'Moving', seconds: 1, calls: [[0, 'cloth']] },
  { name: 'skiff ride', group: 'Moving', seconds: 11, calls: [...Array.from({ length: 90 }, (_, i): Call => [i * 0.1, 'skiff', 27 * Math.sin((Math.PI * i) / 90) ** 0.6]), [9, 'skiff', null]] },
  { name: 'glide', group: 'Moving', seconds: 6, calls: [[0, 'glide', true], [4.5, 'glide', false]] },

  { name: 'valve', group: 'Hands', seconds: 2.2, calls: every(30, 0.05, 'valve', 0.09) },
  { name: 'lever', group: 'Hands', seconds: 2.2, calls: [...Array.from({ length: 21 }, (_, i): Call => [i * 0.05, 'lever', i / 20]), [1.5, 'lever', 0]] },
  { name: 'ratchet', group: 'Hands', seconds: 1.6, calls: every(6, 0.2, 'ratchet') },
  { name: 'stone', group: 'Hands', seconds: 1, calls: [[0, 'stone']] },
  { name: 'wood', group: 'Hands', seconds: 1, calls: [[0, 'wood']] },
  { name: 'metal', group: 'Hands', seconds: 1.4, calls: [[0, 'metal']] },
  { name: 'sand', group: 'Hands', seconds: 2.4, calls: [[0, 'sand']] },
  { name: 'splash small', group: 'Hands', seconds: 1.5, calls: [[0, 'waterSplash', 0]] },
  { name: 'splash big', group: 'Hands', seconds: 2.4, calls: [[0, 'waterSplash', 1]] },
  { name: 'pour', group: 'Hands', seconds: 9, calls: [[0, 'pour', true], [7, 'pour', false]] },
  { name: 'chalk', group: 'Hands', seconds: 1.2, calls: [[0, 'chalk']] },
  { name: 'paper', group: 'Hands', seconds: 1.4, calls: [[0, 'paper']] },
  { name: 'lens on, off', group: 'Hands', seconds: 2.8, calls: [[0, 'lens', true], [1.5, 'lens', false]] },
  { name: 'rope slack', group: 'Hands', seconds: 1.3, calls: [[0, 'rope', 0]] },
  { name: 'rope tight', group: 'Hands', seconds: 1.3, calls: [[0, 'rope', 1]] },
  { name: 'door open', group: 'Hands', seconds: 2.8, calls: [[0, 'door', true]] },
  { name: 'door close', group: 'Hands', seconds: 2.2, calls: [[0, 'door', false]] },
  { name: 'fire', group: 'Hands', seconds: 10, calls: [[0, 'fire', true], [8, 'fire', false]] },
  ...Array.from({ length: 8 }, (_, i): Exhibit => ({ name: `pigment ${i}`, group: 'Pigments', seconds: 2.4, calls: [[0, 'pigment', i]] })),

  { name: 'shutter', group: 'Signals', seconds: 0.9, calls: [[0, 'shutter']] },
  { name: 'flash', group: 'Signals', seconds: 1.7, calls: [[0, 'flash']] },
  { name: 'whistle', group: 'Signals', seconds: 2.4, calls: [[0, 'whistle']] },
  { name: 'horn', group: 'Signals', seconds: 7, calls: [[0, 'horn']] },
  { name: 'gong', group: 'Signals', seconds: 11, calls: [[0, 'gong']] },
  ...Array.from({ length: 8 }, (_, i): Exhibit => ({ name: `bell ${i}`, group: 'Signals', seconds: 6, calls: [[0, 'bell', i]] })),
  ...Array.from({ length: 6 }, (_, i): Exhibit => ({ name: `alarm ${i}`, group: 'Signals', seconds: 3, calls: [[0, 'alarm', i]] })),

  { name: 'focus', group: 'Interface', seconds: 0.5, calls: [[0, 'focus']] },
  { name: 'confirm', group: 'Interface', seconds: 1.3, calls: [[0, 'confirm']] },
  { name: 'back', group: 'Interface', seconds: 1.3, calls: [[0, 'back']] },
  { name: 'page', group: 'Interface', seconds: 0.9, calls: [[0, 'page']] },

  ...MOODS.map((mood, i): Exhibit => ({ name: `Mara, ${mood}`, group: 'Voices', seconds: 5, calls: [[0, 'say', 'mara', 13, mood, i, undefined, 0.7]] })),
  ...(['odo', 'ines', 'bako', 'keeper'] as const).map((id, i): Exhibit => ({ name: `${id}, calm`, group: 'Voices', seconds: 6, calls: [[0, 'say', id, 15, 'calm', i, undefined, [0.05, 1, 0.3, undefined][i]]] })),
]

const cisternWaters: Water[] = [
  { x: 3, y: -1, z: -5, size: 0.7, kind: 'drip' },
  { x: -6, y: -1, z: -2, size: 0.4, kind: 'drip' },
  { x: 0, y: -1, z: -9, size: 0.5, kind: 'pool' },
]

const scenes: Exhibit[] = [
  { name: 'bare desert, calm', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.35 }], [0, 'setLife', 0.04], [0, 'setScene', { region: 0, act: 'calm', life: 0.04 }]] },
  { name: 'green valley, calm', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.2 }], [0, 'setLife', 0.95], [0, 'setScene', { region: 5, act: 'calm', life: 0.95 }], [0, 'setWaters', [{ x: 5, y: 0, z: -4, size: 0.6, kind: 'stream' }]]] },
  { name: 'travel by skiff', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.4, speed: 0.6 }], [0, 'setLife', 0.3], [0, 'setScene', { region: 1, act: 'travel', life: 0.3 }], [0.5, 'skiff', 9], [2, 'skiff', 16], [30, 'skiff', null], [30, 'setAir', { speed: 0.1 }]] },
  { name: 'work in the cistern', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.5 }], [0, 'setLife', 0.1], [0, 'setRoom', 1], [0, 'setWaters', cisternWaters], [0, 'setScene', { region: 0, act: 'work', life: 0.1 }]] },
  { name: 'work in the open', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.7, storm: 0.6 }], [0, 'setLife', 1], [0, 'setScene', { region: 0, act: 'work', life: 1 }]] },
  { name: 'storm, tension', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.95, storm: 0.9 }], [0, 'setScene', { region: 4, act: 'tension', life: 0 }]] },
  { name: 'night, rest by the fire', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.12, night: 1 }], [0, 'setLife', 0.6], [0, 'fire', true, { x: 1.5, z: -2 }], [0, 'setScene', { region: 6, act: 'rest', life: 0.6 }]] },
  { name: 'wonder', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.25, height: 0.6 }], [0, 'setLife', 0.4], [0, 'setScene', { region: 2, act: 'wonder', life: 0.4 }]] },
  { name: 'awakening', group: 'Scenes', seconds: 40, calls: [[0, 'setAir', { wind: 0.2 }], [0, 'setLife', 0.1], [0, 'setScene', { region: 0, act: 'wonder', life: 0.1 }], [1, 'awakening', 30], [22, 'setLife', 0.8]] },
]

/** The question as each region asks it, in half-grown land. */
const regions = REGIONS.map((name, region): Exhibit => ({ name: `music of the ${name}`, group: 'Regions', seconds: 40, calls: [[0, 'setVolumes', { ambience: 0 }], [0, 'setScene', { region, act: 'calm', life: 0.7 }]] }))

const RATE = 48000
const foundry = new Foundry()

function call(sound: Sound, method: string, args: unknown[]): unknown {
  return (sound as unknown as Record<string, (...args: unknown[]) => unknown>)[method]?.(...args)
}

function base64(samples: Float32Array<ArrayBuffer>): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '')
    reader.readAsDataURL(new Blob([samples]))
  })
}

/** Plays calls into an offline context and returns both channels as base64 of 32-bit floats. */
async function render(seconds: number, calls: Call[], volumes: Partial<Volumes> = {}): Promise<{ rate: number; left: string; right: string }> {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)
  const sound = new Sound({ context, foundry })
  sound.setVolumes(volumes)
  const due = calls.map((c, i) => ({ c, i })).sort((a, b) => a.c[0] - b.c[0] || a.i - b.i)
  const look = async (now: number): Promise<void> => {
    while (due[0] && due[0].c[0] <= now + 1e-6) {
      const [, method, ...args] = (due.shift() as { c: Call }).c
      call(sound, method, args)
    }
    sound.tick()
    await sound.settled()
  }
  sound.unlock()
  await sound.prepare()
  for (let t = 0.05; t < seconds - 0.01; t += 0.05) void context.suspend(t).then(() => look(t)).then(() => context.resume())
  await look(0)
  const done = await context.startRendering()
  sound.dispose()
  return { rate: RATE, left: await base64(done.getChannelData(0)), right: await base64(done.getChannelData(1)) }
}

declare global {
  interface Window {
    __sound: { effects: Exhibit[]; scenes: Exhibit[]; render: typeof render }
  }
}
window.__sound = { effects, scenes: [...scenes, ...regions], render }

// ---------------------------------------------------------------- the page

const sound = new Sound({ foundry })
const bench = document.getElementById('bench') as HTMLElement
addEventListener('pointerdown', () => sound.unlock())
addEventListener('keydown', () => sound.unlock())
document.addEventListener('visibilitychange', () => (document.hidden ? sound.suspend() : sound.resume()))

function element<K extends keyof HTMLElementTagNameMap>(name: K, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(name)
  e.textContent = text
  parent.append(e)
  return e
}

function section(title: string): HTMLElement {
  const s = element('section', bench)
  element('h2', s, title)
  return s
}

function row(parent: HTMLElement): HTMLElement {
  const r = element('div', parent)
  r.className = 'row'
  return r
}

function button(parent: HTMLElement, name: string, act: () => void): HTMLButtonElement {
  const b = element('button', parent, name)
  b.type = 'button'
  b.onclick = act
  return b
}

function slider(parent: HTMLElement, name: string, value: number, act: (v: number) => void): void {
  const label = element('label', parent)
  element('span', label, name)
  const input = element('input', label)
  const shown = element('output', label, value.toFixed(2))
  Object.assign(input, { type: 'range', min: '0', max: '1', step: '0.01', value: String(value) })
  input.oninput = () => {
    shown.textContent = Number(input.value).toFixed(2)
    act(Number(input.value))
  }
  act(value)
}

/** Buttons of which one stays pressed. */
function choice<T>(parent: HTMLElement, options: ReadonlyArray<readonly [string, T]>, act: (v: T) => void): void {
  const r = row(parent)
  const buttons = options.map(([name, v]) =>
    button(r, name, () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.textContent === name))
      act(v)
    }),
  )
  buttons[0]?.setAttribute('aria-pressed', 'true')
}

function play(exhibit: Exhibit): void {
  for (const [at, method, ...args] of exhibit.calls) setTimeout(() => call(sound, method, args), at * 1000)
}

const scene = { region: 0, act: 'calm' as Act, life: 0.2 }
const weather = section('Weather and place')
for (const [name, value] of [['wind', 0.3], ['height', 0], ['speed', 0], ['storm', 0], ['night', 0]] as const) slider(weather, name, value, (v) => sound.setAir({ [name]: v }))
slider(weather, 'life', 0.2, (v) => {
  scene.life = v
  sound.setLife(v)
  sound.setScene(scene)
})
slider(weather, 'room', 0, (v) => sound.setRoom(v))
slider(weather, 'skiff', 0, (v) => sound.skiff(v > 0 ? v * 27 : null))
const near = (kind: Water['kind']): [string, Water[]] => [kind, [{ x: 3, y: 0, z: -4, size: 0.7, kind }]]
choice<Water[]>(weather, [['no water', []], near('stream'), near('fall'), near('pool'), near('drip')], (w) => sound.setWaters(w))

const music = section('Music')
choice(music, REGIONS.map((name, i) => [name, i] as const), (region) => {
  scene.region = region
  sound.setScene(scene)
})
choice(music, ACTS.map((act) => [act, act] as const), (act) => {
  scene.act = act
  sound.setScene(scene)
})
const spring = row(music)
for (const s of [16, 26, 36]) button(spring, `awakening, ${s} s`, () => sound.awakening(s))

const volumes = section('Volumes')
for (const name of ['master', 'music', 'ambience', 'effects', 'voices'] as const) slider(volumes, name, 1, (v) => sound.setVolumes({ [name]: v }))

for (const group of new Set(effects.map((e) => e.group))) {
  const r = row(section(group))
  for (const e of effects.filter((x) => x.group === group)) button(r, e.name, () => play(e))
}

document.title = 'ready'
