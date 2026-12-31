import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import kit from '@/data/interview.json'
import { checkWords } from '@/hiring/guards'
import { averageOf, described, draftGuide, INTERVIEW_TEXTS, minutesFor, slotsIn, topicsOf } from '@/hiring/guide'
import { Guide, Member, type GuideQuestion, type Moment, type Need, type Rating } from '@/hiring/model'
import { pickMoments, talkingPoints } from '@/hiring/moments'
import { answeredRight, finishTraining, TRAINING_CARDS, TRAINING_PASS, TRAINING_QUESTIONS, type TrainingAnswer } from '@/hiring/training'
import type { StationId } from '@/science/evidence'
import { ASSUMPTIONS } from '@/science/measure'
import { facet, FACETS, type FacetId } from '@/science/taxonomy'
import { milkRound } from './fixtures/dairy'
import { faults, otherNumbers, textsIn } from './fixtures/wording'

/** Skills a House may ask for. */
const OFFERED = FACETS.filter((f) => f.offer !== 'no').map((f) => f.id)
const need = (id: FacetId, main = false): Need => ({ facet: id, task: 'Une tâche du poste', main, reason: null })

describe('the interview kit', () => {
  it('has a question about the past, a situation, three descriptions and a word for the talk about the quest, for every skill a House may ask for', () => {
    expect(Object.keys(kit.skills).toSorted()).toEqual([...OFFERED].toSorted())
    for (const [id, { past, situation, anchors, probe }] of Object.entries(kit.skills)) {
      for (const text of [past, situation, probe, anchors.low, anchors.middle, anchors.high]) for (const words of [text.en, text.fr]) expect(words.length, id).toBeGreaterThan(15)
      expect(described(anchors), id).toBe(true)
      expect(new Set([anchors.low.fr, anchors.middle.fr, anchors.high.fr]).size, id).toBe(3)
      for (const question of [past, situation, probe]) expect([question.en, question.fr].map((words) => words.includes('?')), id).toEqual([true, true])
    }
  })

  it('is typed with care in both languages, and never uses a word the platform has promised not to use', () => {
    const texts = textsIn(kit)
    expect(texts.length).toBeGreaterThan(130)
    expect(texts.flatMap(({ at, text }) => [...faults(text), ...otherNumbers(text)].map((f) => `${at} ${f}`))).toEqual([])
  })

  it('asks for nothing that may not be asked', () => {
    for (const { at, text } of textsIn(kit)) for (const lang of ['en', 'fr'] as const) expect(checkWords(text[lang], lang), `${at}: ${text[lang]}`).toEqual([])
  })

  it('leaves blanks only in situations, the same number in both languages, for an example from the job', () => {
    for (const [id, { past, situation, anchors }] of Object.entries(kit.skills)) {
      expect(slotsIn({ ask: past }), id).toEqual([])
      expect(slotsIn({ ask: situation.en }).length, id).toBe(slotsIn({ ask: situation.fr }).length)
      for (const anchor of Object.values(anchors)) expect(slotsIn({ ask: anchor }), id).toEqual([])
    }
    expect(slotsIn({ ask: 'What do you do with [a machine], and with [a guest]?' })).toEqual(['[a machine]', '[a guest]'])
  })

  it('does not promise more than research does: the better rated of two is the better one about 6 times in 10', () => {
    // For two people drawn at random, a validity of .42 (Sackett and others, 2023) puts them in the right order in 1/2 + asin(.42)/pi of all cases.
    expect(Math.round(10 * (0.5 + Math.asin(0.42) / Math.PI))).toBe(6)
    expect(INTERVIEW_TEXTS.humility.en).toContain('6 times in 10')
    expect(INTERVIEW_TEXTS.humility.fr).toContain('6 fois sur 10')
  })
})

describe('the first draft of an interview', () => {
  it('asks twice about main skills, once about the others and once about everything the quest cannot show', () => {
    const guide = draftGuide(milkRound)
    expect(Guide.parse(guide)).toEqual(guide)
    expect(guide.questions.map((q) => q.id)).toEqual(['cause.past', 'cause.situation', 'sequencing.past', 'sequencing.situation', 'briefing.past', 'precision.past', 'unseen.1', 'unseen.2', 'unseen.3'])
    expect(guide.questions.map((q) => q.weight)).toEqual([2, 2, 2, 2, 1, 1, 1, 1, 1])
    // 3 to say hello, 9 times 4, 4 for the two moments, 5 for the person's own questions.
    expect(guide).toMatchObject({ lockedOn: null, minutes: 48 })
    expect(guide.questions[0]?.ask).toEqual(kit.skills.cause.past)
    expect(guide.questions[1]?.anchors).toEqual(kit.skills.cause.anchors)
  })

  it('takes 40 minutes for three skills and 48 for four, as the kit was planned', () => {
    const four = [need('cause', true), need('briefing'), need('precision'), need('ideas')]
    expect(draftGuide({ needs: four.slice(0, 3), unseen: ['Le permis C'] }).minutes).toBe(40)
    expect(draftGuide({ needs: four, unseen: ['Le permis C'] }).minutes).toBe(48)
    expect([1, 7, 9, 12].map(minutesFor)).toEqual([16, 40, 48, 60])
  })

  it('has at most twelve questions and an hour, forgets nothing, and gives up situations of the lesser skills first', () => {
    const rng = createRng('guides')
    for (let i = 0; i < 400; i++) {
      const needs = rng.shuffle(OFFERED).slice(0, rng.int(1, 4)).map((id) => need(id, rng.chance(0.4)))
      const unseen = Array.from({ length: rng.int(0, 8) }, (_, n) => `Une chose ${n + 1}`)
      const { questions, minutes } = draftGuide({ needs, unseen })
      expect(questions.length).toBeLessThanOrEqual(12)
      expect(minutes).toBeLessThanOrEqual(60)
      expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length)
      const about = (kind: GuideQuestion['kind']): string[] => questions.filter((q) => q.kind === kind).map((q) => q.about)
      expect(about('past')).toEqual(needs.map((n) => n.facet))
      expect(about('unseen')).toHaveLength(unseen.length)
      // As many situations as fit into nine questions, and never one for a lesser skill while a main one goes without.
      const situations = about('situation')
      expect(situations).toHaveLength(Math.min(needs.length, Math.max(0, 9 - needs.length - unseen.length)))
      const without = needs.filter((n) => !situations.includes(n.facet))
      if (without.some((n) => n.main)) expect(needs.filter((n) => situations.includes(n.facet) && !n.main)).toEqual([])
      for (const q of questions) expect(q.weight).toBe(needs.some((n) => n.facet === q.about && n.main) ? 2 : 1)
    }
  })

  it('stays within an hour while a form still holds too much', () => {
    const needs = OFFERED.slice(0, 6).map((id) => need(id))
    expect(draftGuide({ needs, unseen: Array.from({ length: 10 }, (_, n) => `Une chose ${n + 1}`) })).toMatchObject({ minutes: 60, questions: { length: 12 } })
  })

  it('never asks a House’s question about a skill that is told to the player alone', () => {
    expect(draftGuide({ needs: [need('cause'), need('fairness'), need('curiosity')], unseen: [] }).questions.map((q) => q.about)).toEqual(['cause', 'cause'])
  })

  it('puts what the quest cannot show into the question as the House wrote it, in one language or in both', () => {
    const { questions } = draftGuide({ needs: [need('cause')], unseen: ['Permis C valable', { en: 'A little Swiss German', fr: 'Un peu de suisse allemand' }] })
    const [first, second] = questions.filter((q) => q.kind === 'unseen').map((q) => q.ask)
    expect(first).toEqual({
      en: 'This job also needs something the quest did not show: “Permis C valable”. When did you last have to do with it, and what did you do?',
      fr: 'Ce poste demande aussi une chose que la quête n’a pas montrée : « Permis C valable ». Quand y avez-vous eu affaire pour la dernière fois, et qu’avez-vous fait ?',
    })
    expect(second).toMatchObject({ en: expect.stringContaining('“A little Swiss German”'), fr: expect.stringContaining('« Un peu de suisse allemand »') })
  })

  it('tells the person who is invited what it is about, and none of the questions', () => {
    const topics = topicsOf(milkRound)
    expect(topics.map((t) => t.fr)).toEqual([...milkRound.needs.map((n) => facet(n.facet).name.fr), ...milkRound.unseen])
    const said = JSON.stringify(topics)
    for (const { ask } of draftGuide(milkRound).questions) expect(said).not.toContain(typeof ask === 'string' ? ask : ask.fr)
  })
})

describe('the average of an interview', () => {
  const guide = draftGuide({ needs: [need('cause', true), need('briefing')], unseen: ['Permis C'] })
  const rating = (question: string, value: Rating['value'], by = 'Maude Corminboeuf'): Rating => ({ by, question, value, note: '', on: '2027-02-22T10:00:00.000Z' })

  it('counts main skills double', () => {
    // Twice 4, twice 5, then 1, 2 and 3 once: (8 + 10 + 1 + 2 + 3) / 7.
    expect(averageOf(guide, [rating('cause.past', 4), rating('cause.situation', 5), rating('briefing.past', 1), rating('briefing.situation', 2), rating('unseen.1', 3)])).toBeCloseTo(24 / 7, 12)
    expect(averageOf(guide, [rating('cause.past', 4), rating('briefing.past', 1)])).toBe(3)
  })

  it('leaves out what was not answered, which is never a low rating', () => {
    expect(averageOf(guide, [rating('cause.past', 4), rating('briefing.past', null)])).toBe(4)
    expect(averageOf(guide, [rating('cause.past', null)])).toBeNull()
    expect(averageOf(guide, [])).toBeNull()
  })

  it('takes everybody who rated together, and nothing that is not part of the interview', () => {
    expect(averageOf(guide, [rating('briefing.past', 2), rating('briefing.past', 5, 'Yvan Pasquier'), rating('q1', 1), rating('briefing.gone', 1)])).toBe(3.5)
  })

  it('needs three different descriptions behind a rating', () => {
    expect(described({ low: 'Rien', middle: 'Un peu', high: 'Tout' })).toBe(true)
    expect(described({ low: 'Rien', middle: ' rien ', high: 'Tout' })).toBe(false)
    expect(described({ low: 'Rien', middle: 'Un peu', high: '  ' })).toBe(false)
  })
})

describe('two moments from the quest', () => {
  const PLACES: readonly StationId[] = ['cistern', 'caravan', 'herald', 'watch']
  const moment = (station: StationId, tone: Moment['tone'], n = 0, id: FacetId = 'cause'): Moment => ({ facet: id, station, tone, text: { en: `${station} ${tone} ${n}`, fr: `${station} ${tone} ${n}` } })
  const some = (rng: Rng, most = 7): Moment[] => Array.from({ length: rng.int(0, most) }, (_, n) => moment(rng.pick(PLACES), rng.pick(['strong', 'open', 'plain'] as const), n, rng.pick(['cause', 'briefing'] as const)))
  const tones = (picked: readonly Moment[]): string => picked.map((m) => m.tone).join(' and ')

  it('are one strong and one open, from two places, whenever there are such two', () => {
    const rng = createRng('moments')
    let met = 0
    for (let i = 0; i < 600; i++) {
      const moments = some(rng)
      const picked = pickMoments(moments, i)
      expect(picked.length).toBeLessThanOrEqual(2)
      expect(new Set(picked).size).toBe(picked.length)
      for (const m of picked) expect(moments).toContain(m)
      const pairs = moments.flatMap((a) => moments.flatMap((b) => (a.tone === 'strong' && b.tone === 'open' ? [a.station !== b.station] : [])))
      if (pairs.length > 0) expect(tones(picked)).toBe('strong and open')
      if (pairs.includes(true)) {
        met++
        expect(picked[0]?.station).not.toBe(picked[1]?.station)
      }
      // Two of the same kind would paint a one-sided picture.
      expect(['strong and strong', 'open and open']).not.toContain(tones(picked))
    }
    expect(met).toBeGreaterThan(200)
  })

  it('let a plain scene stand in for a tone that is missing, and come back alone rather than one-sided', () => {
    const [strong, plain, open] = [moment('cistern', 'strong'), moment('caravan', 'plain'), moment('herald', 'open')]
    expect(tones(pickMoments([plain, strong], 1))).toBe('strong and plain')
    expect(tones(pickMoments([open, plain], 1))).toBe('plain and open')
    expect(tones(pickMoments([strong, moment('caravan', 'strong')], 1))).toBe('strong')
    expect(pickMoments([], 1)).toEqual([])
    // One of each from the same place comes before a plain one from elsewhere.
    expect(tones(pickMoments([strong, moment('cistern', 'open'), plain], 1))).toBe('strong and open')
  })

  it('do not depend on the order in which they were sent, and are the same every time', () => {
    const rng = createRng('same moments')
    for (let i = 0; i < 200; i++) {
      const moments = some(rng)
      expect(pickMoments(rng.shuffle(moments), i)).toEqual(pickMoments(moments, i))
    }
  })

  it('are picked by the seed alone, each as often as any other', () => {
    const moments = [0, 1, 2].flatMap((n) => [moment('cistern', 'strong', n), moment('caravan', 'open', n)])
    const times = new Map<string, number>()
    const runs = 6000
    for (let seed = 0; seed < runs; seed++) for (const m of pickMoments(moments, seed)) times.set(m.text.en, (times.get(m.text.en) ?? 0) + 1)
    // Each of three has a chance of one third: 2000 times, give or take 37. Five times that is far out.
    expect(times.size).toBe(6)
    for (const n of times.values()) expect(Math.abs(n - runs / 3)).toBeLessThan(5 * Math.sqrt(runs * (1 / 3) * (2 / 3)))
  })

  it('give everybody two things to talk about, however little there is to tell', () => {
    const rng = createRng('two things')
    for (let i = 0; i < 200; i++) {
      const moments = some(rng, 3)
      const points = talkingPoints(moments, i)
      expect(points).toHaveLength(2)
      expect(new Set(points.map((p) => p.en)).size).toBe(2)
      expect(points.slice(0, pickMoments(moments, i).length)).toEqual(pickMoments(moments, i).map((m) => m.text))
    }
    expect(talkingPoints([], 1)).toEqual(kit.instead)
  })
})

describe('what everybody learns before the first cards', () => {
  const NOW = '2027-02-01T09:00:00.000Z'
  const maude: Member = { name: 'Maude Corminboeuf', role: 'Cheffe d’exploitation', trainedOn: null }
  const answers = (right: readonly boolean[], way: 0 | 1 = 0): TrainingAnswer[] => TRAINING_QUESTIONS.map((q, i) => ({ question: q.id, way, option: right[i] ? q.ways[way].right : (q.ways[way].right + 1) % 3 }))

  it('is six cards and five questions, and every question goes back to a card', () => {
    expect(TRAINING_CARDS.map((c) => c.id)).toEqual(['count', 'gap', 'empty', 'limits', 'motives', 'order'])
    expect(TRAINING_QUESTIONS).toHaveLength(5)
    for (const { card, ways } of TRAINING_QUESTIONS) {
      expect(TRAINING_CARDS.some((c) => c.id === card)).toBe(true)
      expect(ways[0].ask.en).not.toBe(ways[1].ask.en)
      for (const { options } of ways) expect(new Set(options.map((o) => o.fr)).size).toBe(3)
    }
    // Word for word, because a wrong position would teach the opposite.
    expect(TRAINING_QUESTIONS.flatMap(({ ways }) => ways.map(({ options, right }) => options[right].en))).toEqual([
      'Very little. A gap like this often comes from luck.',
      'One delivery cannot tell me. I ask both the same questions.',
      'Nothing. I ask about the skill in the interview.',
      'I ask about the skill, and not about the empty card.',
      'Nothing, and it is not on my screen either.',
      'A quest cannot tell. I ask everybody what draws them to the job.',
      'When I have rated every answer of the interview.',
      'Because I would listen for what the cards say.',
      'I ask everybody the same question about it.',
      'No. The quest shows neither the trade nor the languages, nor what the person wants.',
    ])
    // Nobody gets through by always choosing the same place.
    for (const way of [0, 1] as const) for (const at of [0, 1, 2]) expect(TRAINING_QUESTIONS.filter((q) => q.ways[way].right === at).length).toBeLessThan(TRAINING_PASS)
    expect([...textsIn(TRAINING_CARDS), ...textsIn(TRAINING_QUESTIONS)].flatMap(({ text }) => [...faults(text), ...otherNumbers(text)])).toEqual([])
  })

  it('tells true numbers: 14 of 18 can come from anything between 10 and 16', () => {
    // Every usual result under which 14 would lie within 1.96 standard errors, tried one after the other.
    const usual = Array.from({ length: 180_001 }, (_, i) => i / 10_000).filter((u) => Math.abs(14 - u) <= 1.96 * Math.sqrt(u * (1 - u / 18)))
    expect([usual[0], usual.at(-1)].map((u) => Math.round(u ?? 0))).toEqual([10, 16])
    expect(TRAINING_CARDS[0]?.text.en).toContain('from 10 to 16')
  })

  it('tells true numbers: with a gap of two out of 18, the higher count belongs to the more skilled person 58 times in 100', () => {
    // No people are drawn here. Skill and everything beside it are cut into thin slices and summed up.
    const slices = Array.from({ length: 81 }, (_, i) => (i - 40) / 10)
    const density = slices.map((z) => Math.exp((-z * z) / 2))
    const whole = density.reduce((a, b) => a + b)
    const share = density.map((d) => d / whole)
    const beside = Math.hypot(ASSUMPTIONS.ease, ASSUMPTIONS.knack.ability, ASSUMPTIONS.form.ability)
    const choose = (n: number, k: number): number => Array.from({ length: k }, (_, i) => (n - i) / (i + 1)).reduce((a, b) => a * b, 1)
    /** How often somebody of this skill gets each count from 0 to 18. */
    const counts = slices.map((skill) =>
      Array.from({ length: 19 }, (_, k) =>
        slices.reduce((sum, z, i) => {
          const p = 0.1 + 0.9 / (1 + Math.exp(-1.3 * (skill + beside * z)))
          return sum + (share[i] ?? 0) * choose(18, k) * p ** k * (1 - p) ** (18 - k)
        }, 0),
      ),
    )
    let right = 0
    let all = 0
    for (const [a, higher] of counts.entries()) {
      for (const [b, lower] of counts.entries()) {
        const pair = (share[a] ?? 0) * (share[b] ?? 0) * higher.slice(2).reduce((sum, p, k) => sum + p * (lower[k] ?? 0), 0)
        all += pair
        right += a > b ? pair : a === b ? pair / 2 : 0
      }
    }
    expect(Math.round((100 * right) / all)).toBe(58)
    expect(TRAINING_CARDS[1]?.text.en).toContain('in about 58 of them')
    expect(TRAINING_CARDS[1]?.text.fr).toContain('dans 58 paires environ')
  })

  it('is passed with four right answers of five, whichever they are, and never with three', () => {
    for (let pattern = 0; pattern < 32; pattern++) {
      const right = Array.from({ length: 5 }, (_, i) => (pattern & (1 << i)) !== 0)
      const result = finishTraining(maude, answers(right), NOW)
      expect(result.ok, right.join()).toBe(right.filter(Boolean).length >= 4)
      if (result.ok) expect(Member.parse(result.value)).toEqual({ ...maude, trainedOn: NOW })
    }
  })

  it('asks again in other words, and then the later answer counts', () => {
    const wrong = answers([true, false, false, true, true])
    const [, second, third] = answers([true, true, true, true, true], 1)
    if (!second || !third) throw new Error('five answers')
    expect(finishTraining(maude, wrong, NOW)).toEqual({
      ok: false,
      why: {
        en: 'Four of the five answers have to be right, and you have 3. Read these cards once more: “Empty is not low”, “Playing is not wanting”.',
        fr: 'Il faut quatre bonnes réponses sur cinq, et vous en avez 3. Relisez ces cartes : « Vide ne veut pas dire peu », « Jouer n’est pas vouloir ».',
      },
    })
    expect(finishTraining(maude, [...wrong, second], NOW).ok).toBe(true)
    expect(finishTraining(maude, [...wrong, second, ...wrong.slice(1, 2)], NOW).ok).toBe(false)
    expect(answeredRight(third)).toBe(true)
    expect(answeredRight({ ...third, way: 0 })).toBe(third.option === TRAINING_QUESTIONS[2]?.ways[0].right)
    expect(answeredRight({ question: 'nothing', way: 0, option: 0 })).toBe(false)
  })

  it('wants all five, once in a lifetime', () => {
    expect(finishTraining(maude, answers([true, true, true, true, true]).slice(1), NOW)).toEqual({ ok: false, why: { en: 'Answer all five questions first.', fr: 'Répondez d’abord aux cinq questions.' } })
    const before = { ...maude, trainedOn: '2026-11-03T08:00:00.000Z' }
    expect(finishTraining(before, [], NOW)).toEqual({ ok: true, value: before })
  })
})
