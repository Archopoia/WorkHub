import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import wardrobe from '@/data/wardrobe.json'
import type { FigureLook } from '@/engine/figure/look'
import { PAINT } from '@/engine/kit/paint'
import type { StationRecord } from '@/game/StageRunner'
import { cardsFor } from '@/hiring/cards'
import { reusable } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { keepVisit, mayApply, playsOf, termsFor } from '@/journey/ledger'
import { drawLetter } from '@/journey/letter'
import { Belongings, Outfit, type Journey, type VisitRecord } from '@/journey/model'
import { exchange, gather, holds, HUES, pay, pinches, seasonOf, washHands, type Find, type Pinches } from '@/journey/purse'
import { Refusal } from '@/journey/refusal'
import { playerSheet } from '@/journey/sheet'
import { dye, FIRST_OUTFIT, mix, outfitLook, owns, PAINTS, PARTS, pickUp, pricesOf, SHAPES, wear, type Clothes } from '@/journey/wardrobe'
import { dealRoad } from '@/quests/road'
import type { Reading, StationId } from '@/science/evidence'
import { DOMAIN_IDS, type DomainId } from '@/science/taxonomy'
import { applying, cisternVisit, dairy, milkRound, pumpRoom } from './fixtures/dairy'
import { PLACES } from './fixtures/places'

const NOW = '2027-02-03T10:00:00.000Z'
const HEX = /^#[0-9a-f]{6}$/

/** Everything there is, for tests that want to try it all on. */
const RICH: Belongings = {
  purse: Object.fromEntries(DOMAIN_IDS.map((id) => [id, 500])),
  shapes: SHAPES.filter((s) => s.region !== null).map((s) => s.id),
  dyes: [],
  things: [],
  finds: [],
}
const dressed = (belongings: Belongings = RICH): Clothes => ({ outfit: { ...FIRST_OUTFIT }, belongings })

function refusalOf(step: () => unknown): Refusal {
  try {
    step()
  } catch (reason) {
    if (reason instanceof Refusal) return reason
    throw reason
  }
  throw new Error('nothing was refused')
}

const sum = (purse: Pinches): number => DOMAIN_IDS.reduce((all, id) => all + (purse[id] ?? 0), 0)

/** Clothes and belongings as they come out of a thousand and one evenings. */
function anyClothes(rng: Rng): Clothes {
  const outfit: Outfit = Object.fromEntries(
    PARTS.map(({ id, kind }) => {
      const names = kind === 'paint' ? PAINTS.map((p) => p.id) : SHAPES.filter((s) => s.part === id).map((s) => s.id)
      return [id, FIRST_OUTFIT[id] === null && rng.chance(0.5) ? null : rng.pick(names)]
    }),
  )
  const belongings: Belongings = {
    purse: Object.fromEntries(DOMAIN_IDS.filter(() => rng.chance(0.7)).map((id) => [id, rng.int(1, 60)])),
    shapes: SHAPES.filter((s) => s.region !== null && rng.chance(0.5)).map((s) => s.id),
    dyes: PAINTS.filter(() => rng.chance(0.3)).map((p) => p.id),
    things: [],
    finds: Array.from({ length: rng.int(0, 12) }, (_, i) => `${rng.pick(['seam', 'wind', 'work'])}:${i}:${seasonOf(NOW)}`),
  }
  return { outfit, belongings }
}

describe('what a traveller wears', () => {
  it('dresses everybody alike at the start: a short ochre coat, a bare head and a satchel', () => {
    const look = outfitLook(newJourney(NOW).outfit)
    expect(look).toMatchObject({ garment: 'coat', garmentColor: PAINT.ochre, headwear: 'none', cape: null, scarf: null, faceWear: 'bare', pack: 'satchel', packColor: PAINT.wood, size: 1, build: 1 })
    expect(newJourney(NOW).outfit).toEqual(newJourney('2031-05-05T05:05:05.000Z').outfit)
    // A copy each: what one traveller puts on, nobody else wears.
    expect(newJourney(NOW).outfit).not.toBe(newJourney(NOW).outfit)
    expect(Outfit.parse(FIRST_OUTFIT)).toEqual(FIRST_OUTFIT)
  })

  it('is always complete, whatever the outfit says', () => {
    const rng = createRng('any outfit')
    const odd = ['', 'cone', 'none', 'skinA', 'ochre', 'a crown', '#ff0000', null]
    for (let i = 0; i < 2000; i++) {
      const outfit = Object.fromEntries(PARTS.filter(() => rng.chance(0.8)).map((p) => [p.id, rng.chance(0.4) ? rng.pick(odd) : anyClothes(rng).outfit[p.id] ?? null]))
      const look = outfitLook(outfit)
      expect(look.size === 1 && look.build === 1).toBe(true)
      for (const color of [look.skin, look.hairColor, look.headColor, look.headTrim, look.faceColor, look.garmentColor, look.garmentTrim, look.sash, look.trousers, look.boots, look.packColor]) expect(color).toMatch(HEX)
      for (const color of [look.cape, look.scarf]) if (color !== null) expect(color).toMatch(HEX)
      expect(look.headwear === 'cone' && look.cape !== null).toBe(false)
    }
  })

  it('never puts the tall hat and a cape together', () => {
    const hats = SHAPES.filter((s) => s.part === 'headwear').map((s) => s.id)
    expect(hats).toContain('cone')
    for (const headwear of hats) for (const cape of ['cape', null]) {
      const look = outfitLook({ ...FIRST_OUTFIT, headwear, cape })
      expect(look.headwear).toBe(headwear)
      expect(look.cape !== null).toBe(cape !== null && headwear !== 'cone')
    }
    const hat = wear(dressed(), 'headwear', 'cone')
    const cape = wear(dressed(), 'cape', 'cape')
    expect(refusalOf(() => wear(hat, 'cape', 'cape')).text.en).toMatch(/Take one of them off first/)
    expect(refusalOf(() => wear(cape, 'headwear', 'cone')).text.fr).toMatch(/Retirez d’abord l’un des deux/)
    // Taking one off is all it needs.
    expect(outfitLook(wear(wear(cape, 'cape', null), 'headwear', 'cone').outfit)).toMatchObject({ headwear: 'cone', cape: null })
  })

  it('offers exactly the shapes that the figure knows', () => {
    const source = readFileSync(join(SRC, 'engine/figure/look.ts'), 'utf8')
    const known = (type: string): string[] => [...(source.match(new RegExp(`export type ${type} = ([^\\n]+)`))?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1] ?? '').sort()
    const offered = (part: string): string[] => SHAPES.filter((s) => s.part === part).map((s) => s.id).sort()
    for (const [part, type] of [['headwear', 'Headwear'], ['faceWear', 'FaceWear'], ['garment', 'Garment'], ['pack', 'Pack'], ['hair', 'HairStyle']] as const) {
      expect(known(type).length, type).toBeGreaterThan(3)
      expect(offered(part), part).toEqual(known(type))
      for (const id of offered(part)) expect(outfitLook({ ...FIRST_OUTFIT, [part]: id })[part]).toBe(id)
    }
  })

  it('is dyed with the colours of the world and no others', () => {
    const { skinA, skinB, skinC, skinD, ...pots } = PAINT
    expect(Object.fromEntries(PAINTS.map((p) => [p.id, p.hex]))).toEqual(pots)
    expect(wardrobe.skins).toEqual({ skinA, skinB, skinC, skinD })
    for (const { id, kind } of PARTS.filter((p) => p.kind === 'paint')) {
      const field = ({ capeColor: 'cape', scarfColor: 'scarf' } as const)[id as 'capeColor'] ?? (id as keyof FigureLook)
      const worn = { ...FIRST_OUTFIT, scarf: 'scarf', cape: 'cape', faceWear: 'goggles' }
      for (const paint of PAINTS) expect(outfitLook({ ...worn, [id]: paint.id })[field], `${kind} ${id}`).toBe(paint.hex)
    }
    // A beard grows in the colour of the hair. Only what is put on has a colour of its own.
    const face = (faceWear: string): string => outfitLook({ ...FIRST_OUTFIT, faceWear, hairColor: 'terracotta', faceColor: 'azure' }).faceColor
    expect(['beard', 'moustache', 'goggles', 'veil', 'mask'].map(face)).toEqual([PAINT.terracotta, PAINT.terracotta, PAINT.azure, PAINT.azure, PAINT.azure])
  })

  it('lies about in all eight regions, two or three pieces in each', () => {
    const found = SHAPES.filter((s) => s.region !== null)
    expect(found).toHaveLength(19)
    // Belongings only keep the name of a piece, so no two may share one.
    expect(new Set(found.map((s) => s.id)).size).toBe(found.length)
    for (const id of DOMAIN_IDS) expect([2, 3]).toContain(found.filter((s) => s.region === id).length)
    for (const { lies } of found) expect(lies?.en && lies.fr).toBeTruthy()
    // What belongs to a body was there from the start, for everybody.
    for (const s of SHAPES.filter((x) => x.part === 'skin' || x.part === 'hair')) expect(owns(newJourney(NOW).belongings, s)).toBe(true)
  })

  it('is found by going there, once and for good', () => {
    const { belongings } = newJourney(NOW)
    const one = pickUp(belongings, 'brim')
    expect(one.shapes).toEqual(['brim'])
    expect(pickUp(one, 'brim')).toBe(one)
    expect(outfitLook(wear({ outfit: FIRST_OUTFIT, belongings: one }, 'headwear', 'brim').outfit).headwear).toBe('brim')
    const early = refusalOf(() => wear({ outfit: FIRST_OUTFIT, belongings }, 'headwear', 'brim'))
    expect(early.text.en).toContain('The Stepfields')
    expect(early.text.fr).toContain('Les Paliers')
    for (const step of [() => pickUp(belongings, 'crown'), () => pickUp(belongings, 'coat'), () => wear(dressed(), 'headwear', 'crown'), () => wear(dressed(), 'garment', null), () => wear(dressed(), 'wings', 'cape')]) refusalOf(step)
  })

  it('costs nothing to change, and only pigment to dye', () => {
    const rng = createRng('dyer')
    const paints = PARTS.filter((p) => p.kind === 'paint').map((p) => p.id)
    let clothes = dressed()
    for (let i = 0; i < 400; i++) {
      const before = clothes
      const [part, paint] = [rng.pick(paints), rng.pick(PAINTS).id]
      const ways = pricesOf(part, paint)
      const already = before.outfit[part] === paint
      const step = holds(before.belongings.purse, ways[0] ?? {}) || ways.some((w) => holds(before.belongings.purse, w))
      if (!already && !step) {
        refusalOf(() => dye(before, part, paint))
        clothes = { ...before, belongings: { ...before.belongings, purse: RICH.purse } }
        continue
      }
      clothes = dye(before, part, paint)
      expect(clothes.outfit).toEqual({ ...before.outfit, [part]: paint })
      const paid = sum(before.belongings.purse) - sum(clothes.belongings.purse)
      expect(paid).toBe(already ? 0 : sum(ways[0] ?? {}))
      expect([0, 3, 4]).toContain(paid)
      expect(clothes.belongings.shapes).toBe(before.belongings.shapes)
      expect(() => Belongings.parse(clothes.belongings)).not.toThrow()
    }
    // Every colour that was mixed is remembered once.
    expect(new Set(clothes.belongings.dyes).size).toBe(clothes.belongings.dyes.length)
  })
})

describe('the pigments', () => {
  it('make every colour there is, by hand or by mixing two', () => {
    const pairs = DOMAIN_IDS.flatMap((a, i) => DOMAIN_IDS.slice(i + 1).map((b) => [a, b] as const))
    expect(pairs).toHaveLength(28)
    const mixed = pairs.map(([a, b]) => {
      const paint = mix(a, b)
      expect(paint, `${a} and ${b}`).not.toBeNull()
      expect(mix(b, a)).toBe(paint)
      return paint
    })
    for (const id of DOMAIN_IDS) expect(mix(id, id)).toBeNull()
    const made = new Set([...wardrobe.undyed, ...HUES.map((h) => h.paint), ...mixed])
    expect([...made].sort()).toEqual(PAINTS.map((p) => p.id).sort())
  })

  it('cost three of one, or two and two of a pair, and some colours are a gift', () => {
    const pigment = new Set(HUES.map((h) => h.paint))
    for (const { id: part } of PARTS.filter((p) => p.kind === 'paint')) for (const { id: paint } of PAINTS) {
      const ways = pricesOf(part, paint)
      expect(ways.length, `${paint} on ${part}`).toBeGreaterThan(0)
      const gift = FIRST_OUTFIT[part] === paint || (part === 'hairColor' ? wardrobe.hairs : wardrobe.undyed).includes(paint)
      for (const way of ways) expect(Object.values(way)).toEqual(gift ? [] : pigment.has(paint) ? [3] : [2, 2])
    }
    expect(pricesOf('garmentColor', 'invisible')).toEqual([])
    expect(pricesOf('headwear', 'azure')).toEqual([])
    // A coat dyed jade: two of azurite and two of malachite, or of azurite and ochre.
    expect(pricesOf('garmentColor', 'jade')).toEqual([{ reasoning: 2, rigour: 2 }, { reasoning: 2, tenacity: 2 }])
    const nearly = { outfit: FIRST_OUTFIT, belongings: { ...newJourney(NOW).belongings, purse: { reasoning: 2, tenacity: 3 } } }
    expect(dye(nearly, 'garmentColor', 'jade').belongings).toMatchObject({ purse: { tenacity: 1 }, dyes: ['jade'] })
    const why = refusalOf(() => dye(nearly, 'garmentColor', 'jade', { reasoning: 2, rigour: 2 }))
    expect(why.text.en).toBe('This takes 2 pinches of azurite and 2 of malachite. Pigment is found by going to places, however they go.')
    expect(why.text.fr).toBe('Il faut 2 pincées d’azurite et 2 de malachite. On trouve du pigment en allant dans les lieux, quoi qu’il s’y passe.')
  })

  it('can be exchanged, two for one, so that no colour can be read as a skill', () => {
    const start = pay({ ...newJourney(NOW).belongings, purse: { planning: 5 } }, {})
    const after = exchange(start, 'planning', 'creativity')
    expect(after.purse).toEqual({ planning: 3, creativity: 1 })
    expect(start.purse).toEqual({ planning: 5 })
    refusalOf(() => exchange(start, 'rigour', 'planning'))
    refusalOf(() => exchange(start, 'planning', 'planning'))
    // Whoever only ever goes to one kind of place can still wear every colour.
    for (const { id } of PAINTS) {
      const [price = {}] = pricesOf('sash', id)
      expect(sum(price) * 2).toBeLessThanOrEqual(8)
    }
    expect(pinches({})).toEqual({ en: 'no pigment', fr: 'aucun pigment' })
    expect(DOMAIN_IDS.map((id) => pinches({ [id]: 1 }).fr.replace('1 pincée ', ''))).toEqual(['d’azurite', 'de vert-de-gris', 'de malachite', 'd’ocre', 'de safran', 'de cinabre', 'de garance', 'd’orseille'])
    expect(pinches({ tenacity: 1 })).toEqual({ en: '1 pinch of ochre', fr: '1 pincée d’ocre' })
  })

  it('lie in the basin of every place, six pinches once a season', () => {
    const stations = PLACES.map((p) => p.station)
    expect(stations.every((s) => s in wardrobe.places)).toBe(true)
    expect(new Set(Object.values(wardrobe.places)).size).toBe(8)
    let { belongings } = newJourney(NOW)
    belongings = washHands(belongings, 'cistern', NOW)
    expect(belongings.purse).toEqual({ reasoning: 6 })
    expect(washHands(belongings, 'cistern', '2027-03-31T23:00:00.000Z')).toBe(belongings)
    belongings = washHands(belongings, 'cistern', '2027-04-01T01:00:00.000Z')
    expect(belongings.purse).toEqual({ reasoning: 12 })
    // Marks of the season that is over are not kept.
    expect(belongings.finds).toEqual(['place:cistern:2027-2'])
    // The first steps are not a place yet.
    expect(washHands(belongings, 'baseline', NOW)).toBe(belongings)
  })

  it('give nobody a reason to comb the sand', () => {
    const rng = createRng('comb')
    let { belongings } = newJourney(NOW)
    for (let i = 0; i < 3000; i++) belongings = gather(belongings, { kind: rng.pick<Find['kind']>(['seam', 'wind', 'work']), id: `x${rng.int(0, 900)}`, hue: rng.pick(DOMAIN_IDS) }, NOW)
    // 96 seams, 24 winds and 24 works of two pinches: what a season holds, by hand.
    expect(sum(belongings.purse)).toBe(96 + 24 + 48)
    expect(gather(belongings, { kind: 'seam', id: 'one more', hue: 'rigour' }, NOW)).toBe(belongings)
    const clue: Find = { kind: 'clue', id: 'a button', hue: 'rigour' }
    const once = gather(belongings, clue, NOW)
    expect(sum(once.purse)).toBe(sum(belongings.purse) + 1)
    // A clue is a thing of its own: it lies there once, in whatever season.
    expect(gather(once, clue, '2029-01-01T00:00:00.000Z')).toBe(once)
    expect(() => Belongings.parse(once)).not.toThrow()
  })
})

/* ───────── the promise ───────── */

const SRC = resolve(__dirname, '../src')

/** The files that a file imports for their values or runs by naming them. What is imported as a type is gone once the program runs. */
function importsOf(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(/(?:^|\n)\s*(?:import|export)\s+(type\s)?[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g)].flatMap(([, type, from, dynamic, bare]) => {
    const spec = from ?? dynamic ?? bare
    if (type || !spec || !/^[@.]/.test(spec)) return []
    const base = spec.startsWith('@/') ? join(SRC, spec.slice(2)) : resolve(dirname(file), spec)
    return [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].filter((f) => existsSync(f) && statSync(f).isFile()).slice(0, 1)
  })
}

/** Everything that runs because a file runs, as paths below src. */
function reach(entry: string): string[] {
  const seen = new Set<string>()
  const todo = [join(SRC, entry)]
  for (let file = todo.pop(); file; file = todo.pop()) {
    if (seen.has(file)) continue
    seen.add(file)
    if (/\.tsx?$/.test(file)) todo.push(...importsOf(file))
  }
  return [...seen].map((f) => relative(SRC, f))
}

function filesUnder(dir: string): string[] {
  return readdirSync(join(SRC, dir), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f))
}

describe('the character never helps the player', () => {
  const CHARACTER = ['journey/wardrobe.ts', 'journey/purse.ts', 'data/wardrobe.json']

  it('keeps everything that moves, deals, records or counts unaware of clothes and pigment', () => {
    const entries = ['engine/player/Mover.ts', 'game/StageRunner.ts', ...['science', 'quests', 'hiring'].flatMap(filesUnder), ...filesUnder('stations').filter((f) => /\/(rules|policy|observables|index)\.ts$/.test(f))]
    expect(entries.length).toBeGreaterThan(40)
    // The search does find it where it is.
    expect(reach('store/journey.ts')).toEqual(expect.arrayContaining(CHARACTER))
    for (const entry of entries) expect(reach(entry).filter((f) => CHARACTER.includes(f)), entry).toEqual([])
  })

  it('keeps clothes and pigment unaware of everything that moves, deals or counts', () => {
    const names = /^(core|i18n|data)\/|^science\/(schema|evidence|taxonomy)\.ts$|^journey\/(refusal|purse|wardrobe)\.ts$/
    for (const entry of ['journey/purse.ts', 'journey/wardrobe.ts']) expect(reach(entry).filter((f) => !names.test(f)), entry).toEqual([])
  })

  it('lets only the ledger hand out pigment, and only the first day dress anybody', () => {
    const inside = filesUnder('journey')
    const users = (file: string): string[] => inside.filter((f) => importsOf(join(SRC, f)).includes(join(SRC, 'journey', file)))
    expect(users('purse.ts').sort()).toEqual(['journey/ledger.ts', 'journey/wardrobe.ts'])
    expect(users('wardrobe.ts')).toEqual(['journey/journey.ts'])
  })

  const reading = (hits: number, of: number): Reading => ({ evidence: [{ observable: 'planned.oasis.0', episode: 0, level: 2, hits, of }], facts: [], flags: [], commitments: [], measures: {} })
  const recordOf = (v: VisitRecord): StationRecord => ({ station: v.station, edition: v.edition, deal: v.deal, familiar: v.familiar, counts: true, way: v.route, at: v.startedOn, seconds: v.seconds, finished: v.dose === 1, dose: v.dose, actions: v.actions.map(([t, a]) => ({ t, a })), conditions: v.conditions })

  it('gives for an application exactly what a free visit gives, however it went', () => {
    const rng = createRng('same water')
    const stations = Object.keys(wardrobe.places).filter((s): s is StationId => PLACES.some((p) => p.station === s))
    for (let i = 0; i < 400; i++) {
      const visit = cisternVisit('v-000000000001', { band: rng.pick([1, 2, 3]), family: rng.int(0, 2), seed: rng.int(0, 1e6) }, { station: rng.pick(stations), edition: 1, startedOn: new Date(Date.parse(NOW) + rng.int(0, 900) * 86_400_000).toISOString(), dose: rng.range(0.05, 1), seconds: rng.range(1, 3000), route: rng.pick(['world', 'plain']), actions: [], conditions: { frameTime: rng.range(0.008, 0.2), device: 'keyboard', lang: 'en', away: 0 } })
      const journey: Journey = { ...newJourney(NOW), ...anyClothes(rng), candidacies: [applying(milkRound, [visit], { state: 'playing', visits: [null] })] }
      const applied = keepVisit(journey, recordOf(visit), reading(rng.int(0, 9), 9), 'apply', 'a-milkround001', PLACES)
      const free = keepVisit(journey, { ...recordOf(visit), deal: { ...visit.deal, free: true }, counts: false, dose: rng.next(), seconds: 5, way: 'plain' }, rng.chance(0.5) ? reading(9, 9) : reading(0, 9), 'explore', null, PLACES)
      expect(applied.belongings).toEqual(free.belongings)
      expect(applied.outfit).toBe(journey.outfit)
      expect(sum(applied.belongings.purse) - sum(journey.belongings.purse)).toBe(6)
    }
  })

  it('changes no visit, no deal, no card, no sheet and no letter, whatever somebody wears or owns', async () => {
    const rng = createRng('two travellers')
    const without = ({ visits }: Journey): Array<Omit<VisitRecord, 'id'>> => visits.map(({ id: _, ...rest }) => rest)
    for (let i = 0; i < 25; i++) {
      const days = [0, rng.int(1, 200), rng.int(201, 300)]
      const visits = days.map((d, k) => cisternVisit(`v-00000000000${k}`, { family: rng.int(0, 1), seed: rng.int(0, 1e6) }, { startedOn: new Date(Date.parse(NOW) + d * 86_400_000).toISOString(), dose: 1 }))
      const later = new Date(Date.parse(NOW) + 330 * 86_400_000).toISOString()
      const base = newJourney(NOW)
      const open = applying(pumpRoom, [visits[2] ?? null], { state: 'playing', visits: [null] })
      const [one, two] = [anyClothes(rng), anyClothes(rng)].map((c): Journey => ({ ...base, ...c, visits, candidacies: [open] }))
      if (!one || !two) throw new Error('two travellers are needed')
      const job = { ...pumpRoom, id: 'j-anotherjob01', pledge: { ...pumpRoom.pledge, closesOn: '2028-12-01' } }
      expect(mayApply(one, job, later)).toEqual(mayApply(two, job, later))
      const entropy = Uint8Array.from({ length: 32 }, () => rng.int(0, 255))
      expect(await dealRoad(job, 'a-sameroad0001', entropy, playsOf(one), PLACES)).toEqual(await dealRoad(job, 'a-sameroad0001', entropy, playsOf(two), PLACES))
      const next = cisternVisit('v-00000000000x', { seed: rng.int(0, 1e6) }, { startedOn: later })
      expect(termsFor(one, 'cistern', next.deal, later)).toEqual(termsFor(two, 'cistern', next.deal, later))
      const kept = [one, two].map((j) => keepVisit(j, recordOf(next), next.reading, 'explore', null))
      const [a, b] = kept
      if (!a || !b) throw new Error('two travellers are needed')
      expect(without(a)).toEqual(without(b))
      expect(cardsFor(pumpRoom, a.visits)).toEqual(cardsFor(pumpRoom, a.visits.map((v, k) => b.visits[k] ?? v)))
      expect(playerSheet(one)).toEqual(playerSheet(two))
      expect(reusable(one, open.id, later)).toEqual(reusable(two, open.id, later))
      const done = { ...open, visits: [visits[0]?.id ?? null] }
      expect(drawLetter(done)).toEqual(drawLetter({ ...done, house: { ...dairy } }))
    }
  })

  it('finds the same for everybody: nothing about the person is ever asked', () => {
    const rng = createRng('everybody')
    for (let i = 0; i < 200; i++) {
      const find: Find = { kind: rng.pick(['work', 'clue', 'seam', 'wind']), id: `f${i}`, hue: rng.pick<DomainId>(DOMAIN_IDS) }
      const empty = newJourney(NOW).belongings
      expect(gather(empty, find, NOW)).toEqual(gather(newJourney('2030-01-01T00:00:00.000Z').belongings, find, NOW))
      expect(sum(gather(empty, find, NOW).purse)).toBe(find.kind === 'work' ? 2 : 1)
    }
  })
})
