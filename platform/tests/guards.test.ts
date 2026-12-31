import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import skills from '@/data/skills.json'
import { checkJob, checkReason, checkWords, doubtsIn, KEEP_OUT, type Finding } from '@/hiring/guards'
import { Job, type House, type Need } from '@/hiring/model'
import { fold } from '@/hiring/words-text'
import type { Text } from '@/i18n/text'
import { facet, FACETS, type FacetId } from '@/science/taxonomy'
import { dairy, milkRound, pumpRoom } from './fixtures/dairy'
import { faults, otherNumbers } from './fixtures/wording'
import wordings from './fixtures/wordings.json'

const LANGS = ['en', 'fr'] as const
const words = (findings: readonly Finding[]): string => findings.map((f) => `${f.stops ? 'stops' : 'advice'} [${f.words}]`).join(', ')
const stops = (findings: readonly Finding[]): Finding[] => findings.filter((f) => f.stops)
const places = (findings: readonly Finding[]): string[] => findings.map((f) => f.where)
const without = ({ why, words: quoted }: Finding): Text => (quoted === null ? why : { en: why.en.replaceAll(quoted, 'x'), fr: why.fr.replaceAll(quoted, 'x') })

/** A finding helps only when it says what to do next. */
const SAYS_WHAT = {
  en: /\b(write|choose|describe|keep|name|take|promise|leave|ask|lay|tell|make them|make it|write in its place)\b/i,
  fr: /(?<!\p{L})(écrivez|choisissez|décrivez|gardez|citez|enlevez|promettez|abordez|tracez|informez|ajoutez|raccourcit|raccourcissent|se dessine)(?!\p{L})/iu,
}

describe('wishes that may not stand in a job', () => {
  it.each(LANGS)('are named and stopped, in the words that were typed (%s)', (lang) => {
    expect(wordings.forbidden[lang].length).toBeGreaterThan(150)
    for (const entry of wordings.forbidden[lang]) {
      const [sentence = '', ...named] = [entry].flat()
      const found = stops(checkWords(sentence, lang))
      expect(found.length, sentence).toBeGreaterThan(0)
      for (const { words: quoted } of found) expect(sentence, sentence).toContain(quoted)
      const parts = (text: string): string[] => fold(text).match(/[a-z0-9]+/g) ?? []
      for (const name of named) expect(found.some((f) => parts(f.words ?? '').some((part) => part.length > 1 && parts(name).includes(part))), `“${name}” in “${sentence}”: ${words(found)}`).toBe(true)
    }
  })

  it.each(LANGS)('are not seen where the words speak of customers, children in a class, machines or a herd (%s)', (lang) => {
    expect(wordings.harmless[lang].length).toBeGreaterThan(130)
    for (const sentence of wordings.harmless[lang]) expect(words(stops(checkWords(sentence, lang))), sentence).toBe('')
  })

  it('are looked for in the language that was typed, whichever field it is in', () => {
    expect(places(checkWords('Nous cherchons un homme pour la nuit.', 'en'))).toHaveLength(1)
    expect(checkWords('Nous cherchons un homme pour la nuit.', 'en')).toEqual(checkWords('Nous cherchons un homme pour la nuit.', 'fr'))
  })

  it('are read one by one in a list, however somebody types its dashes', () => {
    for (const [first, between] of [['', ', '], ['- ', ' - '], ['-', ' -'], ['', ' – '], ['• ', ' • ']] as const) {
      expect(checkWords(first + ['jeune', 'célibataire', 'dynamique'].join(between), 'fr').map((f) => f.words), `“${between}”`).toEqual(['jeune', 'célibataire', 'dynamique'])
    }
    // A hyphen inside a word begins nothing new.
    expect(checkWords('Teaches half- and full-day classes', 'en')).toEqual([])
  })

  it('are left alone when a law asks for them, and the House is told to name the law', () => {
    const [found] = checkWords('Applicants must have Swiss nationality, by law.', 'en')
    expect(found).toMatchObject({ stops: false, why: { en: expect.stringContaining('name that law') } })
    expect(checkWords('Applicants must have Swiss nationality.', 'en')).toMatchObject([{ stops: true }])
  })

  it('come with the rule itself, because no list of words is ever complete', () => {
    // These pass. They are kept here so that nobody takes the table for more than it is.
    expect(wordings.unseen.length).toBeGreaterThan(5)
    for (const sentence of wordings.unseen) expect([...stops([...checkWords(sentence, 'en'), ...checkWords(sentence, 'fr')]), ...checkReason(sentence)], sentence).toEqual([])
    for (const [text, last] of [[KEEP_OUT.job, 'former pay'], [KEEP_OUT.reason, 'the cards of the quest']] as const) {
      for (const ground of ['age', 'sex', 'family', 'origin', 'health', 'looks', 'faith', 'home', last]) expect(text.en.toLowerCase()).toContain(ground)
      expect(faults(text)).toEqual([])
    }
  })
})

describe('words that everybody understands differently', () => {
  it('get the question that helps to replace them, for every one in the list of skills', () => {
    for (const { term, ask } of skills.ambiguousTerms) {
      for (const lang of LANGS) {
        const [found, ...more] = checkWords(lang === 'en' ? `Wanted: ${term.en}` : `Profil : ${term.fr}`, lang)
        expect(more, term[lang]).toEqual([])
        expect(found, term[lang]).toMatchObject({ stops: false, why: { en: expect.stringContaining(ask.en), fr: expect.stringContaining(ask.fr) } })
      }
    }
  })

  it('get a task to write in their place, and stop nothing', () => {
    expect(checkWords('Dynamic, flexible, with a car', 'en').map((f) => f.words)).toEqual(['Dynamic', 'flexible'])
    expect(checkWords('Une personne dynamique, souple, ponctuelle', 'fr').map((f) => f.words)).toEqual(['dynamique', 'souple', 'ponctuelle'])
    // The same word is told once, however often it stands there.
    expect(checkWords('Dynamic, flexible. You are dynamic.', 'en').map((f) => f.words)).toEqual(['Dynamic', 'flexible'])
    for (const f of [...checkWords('Dynamic, flexible, friendly, honest', 'en'), ...checkWords('dynamique, souple, honnête', 'fr')]) expect(f).toMatchObject({ stops: false, why: { en: expect.stringContaining('for example “'), fr: expect.stringContaining('par exemple « ') } })
  })

  it('may ask for years or a diploma, once another way in is open', () => {
    expect(checkWords('At least five years of experience', 'en')).toMatchObject([{ stops: false }])
    expect(checkWords('At least five years of experience, or learnt elsewhere', 'en')).toEqual([])
    expect(checkWords('Diplôme universitaire ou appris ailleurs', 'fr')).toEqual([])
  })
})

describe('the reason of a decision', () => {
  it('may not rest on age, family, origin, health, looks, faith or a card', () => {
    expect(wordings.noReason.stopped.length).toBeGreaterThan(120)
    for (const reason of wordings.noReason.stopped) expect(checkReason(reason), reason).not.toEqual([])
  })

  it('asks the decider back where a word only comes near such a ground', () => {
    for (const reason of wordings.noReason.asked) {
      expect(checkReason(reason), reason).toEqual([])
      expect(doubtsIn(reason).length, reason).toBeGreaterThan(0)
      expect(stops(doubtsIn(reason)), reason).toEqual([])
    }
    // Whatever may not be a reason at all is not asked about as well.
    const both = 'You limp, and you are too old for this work.'
    expect(checkReason(both).map((f) => f.words)).toEqual(['too old'])
    expect(doubtsIn(both).map((f) => f.words)).toEqual(['limp'])
  })

  it('goes through when it speaks of the work', () => {
    expect(wordings.reason.length).toBe(100)
    for (const reason of wordings.reason) expect(words(checkReason(reason)), reason).toBe('')
    // Asking back too often would teach people to look away: fewer than one good reason in ten.
    expect(wordings.reason.filter((r) => doubtsIn(r).length > 0).length).toBeLessThan(10)
  })

  it('is quoted back in its longest form, once', () => {
    expect(checkReason('As a father of three you will not like the hours.').map((f) => f.words)).toEqual(['father of three'])
    expect(checkReason('Your mother tongue is not French.').map((f) => f.words)).toEqual(['mother tongue'])
  })

  it('may say that something played no part', () => {
    expect(checkReason('This has nothing to do with your age. The licence for lorries is needed on the first day.')).toEqual([])
    expect(checkReason('Votre accent ne joue aucun rôle. Il faut un permis poids lourd dès le premier jour.')).toEqual([])
    // A "not" that belongs to something else denies nothing.
    expect(checkReason('We did not take you because of your age.')).toMatchObject([{ words: 'your age', stops: true }])
  })
})

describe('what a finding says', () => {
  it('is always a way out, typed with care, in both languages', () => {
    const all = [
      ...LANGS.flatMap((lang) => wordings.forbidden[lang].flatMap((entry) => checkWords([entry].flat()[0] ?? '', lang))),
      ...wordings.noReason.stopped.flatMap(checkReason),
      ...wordings.noReason.asked.flatMap(doubtsIn),
      ...checkWords('Dynamic, honest, ninja, always available, own car, clean criminal record, recent graduate, waitress, excellent French, expected salary', 'en'),
      ...checkJob({}, dairy),
    ]
    expect(new Set(all.map((f) => without(f).en)).size).toBeGreaterThan(40)
    for (const found of all) {
      // The words somebody typed are quoted as they are. The rest is ours.
      const ours = without(found)
      expect([...faults(ours), ...otherNumbers(ours)]).toEqual([])
      expect(ours.en, ours.en).toMatch(SAYS_WHAT.en)
      expect(ours.fr, ours.fr).toMatch(SAYS_WHAT.fr)
      expect(found.why.en + found.why.fr).not.toMatch(/[{}]/)
      if (found.words !== null && found.why.en.includes('“')) expect(found.why.en).toContain('“')
    }
  })
})

describe('a whole job', () => {
  const NOTHING_YET = [
    'title', 'contract', 'place', 'start', 'pay',
    'work.hours', 'work.place', 'work.pace', 'work.company', 'work.public', 'work.travel',
    'ordinaryDay.0', 'ordinaryDay.1', 'ordinaryDay.2',
    'level', 'needs', 'unseen', 'questions', 'pledge',
  ]

  it('has nothing to be said about it when it is written with care', () => {
    expect(checkJob(milkRound, dairy)).toEqual([])
  })

  it('hears about everything that is missing, in the order of the form', () => {
    const found = checkJob({}, dairy)
    expect(places(found)).toEqual(NOTHING_YET)
    expect(found.every((f) => f.stops && f.words === null)).toBe(true)
    // Once there is a skill, there has to be a quest as well.
    expect(places(checkJob({ needs: milkRound.needs }, dairy))).toEqual([...NOTHING_YET.filter((p) => p !== 'needs'), 'quest'])
  })

  const need = (change: Partial<Need>, at = 2): Pick<Job, 'needs'> => ({ needs: milkRound.needs.map((n, i) => (i === at ? { ...n, ...change } : n)) })
  const promise = (change: Partial<Job['pledge']>): Pick<Job, 'pledge'> => ({ pledge: { ...milkRound.pledge, ...change } })
  const [q1, q2] = milkRound.questions
  if (!q1 || !q2) throw new Error('two questions')
  const several = (n: number, what: string): string[] => Array.from({ length: n }, (_, i) => `${what} numéro ${i + 1}`)

  it.each<[what: string, change: Partial<Job>, where: string[], stops: boolean]>([
    ['an empty title', { title: '  ' }, ['title'], true],
    ['a title for one sex', { title: 'Vendeuse' }, ['title'], false],
    ['a title for both', { title: 'Vendeur ou vendeuse' }, [], false],
    ['a title with a wish in it, and none in French yet', { title: { en: 'Young baker', fr: '' } }, ['title', 'title'], true],
    ['an English title that looks like a French one', { title: 'Teacher for the evening classes' }, [], false],
    ['a title that asks for young people', { title: 'Jeune responsable de tournée' }, ['title'], true],
    ['one language of two left empty', { place: { en: 'Bulle', fr: '' } }, ['place'], true],
    ['pay from high to low', { pay: { from: 6300, to: 5600, currency: 'CHF', per: 'month' } }, ['pay'], true],
    ['one amount of pay', { pay: { from: 5600, to: 5600, currency: 'CHF', per: 'month' } }, [], false],
    ['no word about the hours', { work: { ...milkRound.work, hours: '' } }, ['work.hours'], true],
    ['a description of the work that sounds like a question', { work: { ...milkRound.work, public: 'Avez-vous des enfants ? Voilà ce que demandent les fermes.' } }, [], false],
    ['nothing dull in the day', { ordinaryDay: [milkRound.ordinaryDay[0], '', milkRound.ordinaryDay[2]] }, ['ordinaryDay.1'], true],
    ['a first day before the answers', { start: '2027-03-01' }, ['start'], false],
    ['a first day on which everybody has an answer', { start: '2027-03-05' }, [], false],
    ['a first day, and no real day for the answers', { start: '2027-02-20', ...promise({ answersBy: '2027-02-30' }) }, ['pledge.answersBy'], true],
    ['as soon as possible', { start: null }, [], false],
    ['no skill', { needs: [] }, ['needs', 'quest', 'quest', 'quest', 'quest'], true],
    ['a skill without a task', need({ task: '' }), ['needs.2.task'], true],
    ['a task that repeats the skill', need({ task: facet('briefing').name.fr }), ['needs.2.task'], true],
    ['a task in two words', need({ task: 'Bien expliquer' }), ['needs.2.task'], true],
    ['a task in three words', need({ task: 'Compter les bidons' }), [], false],
    ['a task with a wish that may not be asked', need({ task: 'Expliquer aux chauffeurs ce qui change, en français langue maternelle.' }), ['needs.2.task'], true],
    ['the same skill twice', need({ facet: 'cause' }), ['needs.2', 'quest'], true],
    ['a day that does not exist', promise({ closesOn: '2027-02-30' }), ['pledge.closesOn'], true],
    ['three main skills', need({ main: true }), ['needs'], false],
    ['five skills', { needs: [...milkRound.needs, { facet: 'ideas', task: 'Proposer de nouvelles tournées à la fromagerie.', main: false, reason: null }] }, ['needs', 'needs.4'], true],
    ['a skill that is told to the player alone', need({ facet: 'fairness' }), ['needs.2', 'needs.2', 'quest'], true],
    ['pressure without a reason', need({ facet: 'pressure' }), ['needs.2.reason', 'needs.2', 'quest'], true],
    ['nothing that no quest can show', { unseen: [] }, ['unseen'], true],
    ['nine things no quest can show', { unseen: several(9, 'La machine') }, ['unseen'], true],
    ['an interview of an hour', { unseen: several(8, 'La machine') }, ['unseen'], false],
    ['somebody’s strength', { unseen: ['Force physique'] }, ['unseen.0'], true],
    ['somebody’s character', { unseen: ['Le permis C', 'Confiance en soi'] }, ['unseen.1'], true],
    ['an empty line for the first day', { dayOne: ['Permis C valable', ''] }, ['dayOne.1'], true],
    ['four facts for the first day', { dayOne: several(4, 'Le permis') }, [], false],
    ['five facts for the first day', { dayOne: several(5, 'Le permis') }, ['dayOne'], true],
    ['no question about the work', { questions: [] }, ['questions'], true],
    ['a question nobody has written yet', { questions: [q1, { ...q2, ask: ' ' }] }, ['questions.1.ask'], true],
    ['a question that may not be asked', { questions: [{ ...q1, ask: 'Avez-vous des enfants ?' }, q2] }, ['questions.0.ask'], true],
    ['the same description for two answers', { questions: [q1, { ...q2, anchors: { ...q2.anchors, high: q2.anchors.middle } }] }, ['questions.1.anchors'], true],
    ['the same question twice', { questions: [q1, { ...q2, ask: q1.ask }] }, ['questions.1'], true],
    ['three questions about the work', { questions: [q1, q2, { ...q2, id: 'q3', ask: 'Deux fermes appellent en même temps. À laquelle répondez-vous ?' }] }, ['questions'], true],
    ['applications closed before the job is online', promise({ closesOn: '2027-01-18' }), ['pledge.closesOn'], true],
    ['reading while people still apply', promise({ readingOn: '2027-02-13' }), ['pledge.readingOn'], true],
    ['reading from the last day to apply', promise({ readingOn: '2027-02-14' }), [], false],
    ['answers before reading', promise({ answersBy: '2027-02-15' }), ['pledge.answersBy'], true],
    ['nobody to be met', promise({ interviews: 0 }), ['pledge.interviews'], true],
    ['one person to be met', promise({ interviews: 1 }), [], false],
    ['one and a half people to be met', promise({ interviews: 1.5 }), ['pledge.interviews'], true],
    ['sixty people to be met', promise({ interviews: 60 }), [], false],
    ['sixty-one people to be met', promise({ interviews: 61 }), ['pledge.interviews'], true],
    ['nobody who decides', promise({ decider: { name: ' ', role: 'Cheffe d’exploitation' } }), ['pledge.decider.name'], true],
    ['somebody who decides, and nobody knows as what', promise({ decider: { name: 'Maude Corminboeuf', role: '' } }), ['pledge.decider.role'], true],
    ['a quest that looks at a skill the job no longer needs', { needs: milkRound.needs.slice(0, 3) }, ['quest'], true],
    ['a quest that does not look at a skill', { quest: { ...milkRound.quest, stops: milkRound.quest.stops.slice(0, 2) } }, ['needs.2', 'needs.3'], false],
    ['a quest of 50 minutes', { quest: { ...milkRound.quest, minutes: 50 } }, [], false],
    ['a quest of 51 minutes', { quest: { ...milkRound.quest, minutes: 51 } }, ['quest'], false],
    ['a day of forty lines', { ordinaryDay: ['Vous préparez les tournées. '.repeat(400), milkRound.ordinaryDay[1], milkRound.ordinaryDay[2]] }, ['ordinaryDay.0'], true],
  ])('with %s', (what, change, where, stopping) => {
    const found = checkJob({ ...milkRound, ...change }, dairy)
    expect(places(found), JSON.stringify(found.map((f) => f.why.en))).toEqual(where)
    expect(found.some((f) => f.stops)).toBe(stopping)
    // The general sentence is a last resort, for a fault that has no sentence of its own.
    expect(found.some((f) => f.why.en.startsWith('This part cannot be kept'))).toBe(what === 'a day of forty lines')
  })

  it('says what is wrong in one sentence and what to do in the next', () => {
    const told = (change: Partial<Job>): Text | undefined => checkJob({ ...milkRound, ...change }, dairy)[0]?.why
    expect(told(need({ task: 'Bien expliquer' }))).toEqual({
      en: '“Bien expliquer” is too short to picture the work. Write who does what, and when.',
      fr: '« Bien expliquer » est trop court pour se représenter le travail. Écrivez qui fait quoi, et quand.',
    })
    expect(told(promise({ readingOn: '2027-02-13' }))).toEqual({
      en: 'You would begin to read on 13 February 2027, while people can still apply. Choose 14 February 2027 or later.',
      fr: 'Vous commenceriez à lire le 13 février 2027, alors que l’on peut encore postuler. Choisissez le 14 février 2027 ou plus tard.',
    })
    expect(checkJob(pumpRoom, dairy).map((f) => [f.where, f.stops, f.why.en])).toEqual([['needs.1', false, `“${facet('systems').name.en}” and “${facet('cause').name.en}” tell nearly the same story. Keep the one that is closer to the job.`]])
  })

  it('needs a House that answers for personal data and holds a key, unless the House is an example', () => {
    const early: House = { ...dairy, privacy: null, key: null }
    expect(places(checkJob(milkRound, early))).toEqual(['house.privacy', 'house.key'])
    expect(checkJob(milkRound, { ...early, example: true })).toEqual([])
  })

  it('is written in French in France, and the works council hears of it first', () => {
    const annecy: House = { ...dairy, place: 'Annecy, France' }
    expect(checkJob(milkRound, annecy)).toMatchObject([{ where: 'house', stops: false }])
    const english: Partial<Job> = { ...milkRound, title: 'Head of the milk round, for the farms around the lake' }
    expect(checkJob(english, annecy)).toMatchObject([{ where: 'title', stops: true }, { where: 'house', stops: false }])
    expect(checkJob({ ...english, title: { en: 'Head of the milk round', fr: 'Responsable de la tournée du lait' } }, annecy)).toMatchObject([{ where: 'house', stops: false }])
    expect(checkJob(english, dairy)).toEqual([])
  })

  it('never asks a House for a skill it may not be told', () => {
    for (const { id, offer } of FACETS) {
      const found = checkJob({ needs: [{ facet: id, task: 'Une tâche du poste, décrite en une phrase', main: true, reason: null }] }, dairy).filter((f) => f.where.startsWith('needs'))
      expect(places(found), id).toEqual(offer === 'no' ? ['needs.0'] : offer === 'conditional' ? ['needs.0.reason'] : [])
    }
  })

  it('stops whatever could not be opened again later, however a form is filled in', () => {
    const rng = createRng('broken forms')
    const long = 'un mot de trop '.repeat(300)
    const facets: FacetId[] = FACETS.map((f) => f.id)
    const line = (): string => rng.pick(['', ' ', 'Un', 'Le permis C', 'Trois camions partent à cinq heures.', long])
    const lines = (most: number): string[] => Array.from({ length: rng.int(0, most) }, line)
    const day = (): string => rng.pick(['', '2027-02-14', '2027-02-30', '14.02.2027', '2026-01-01', '2027-12-31'])
    const changes: Array<() => Partial<Job>> = [
      () => ({ title: line() }),
      () => ({ place: { en: line(), fr: line() } }),
      () => ({ start: rng.pick([null, day()]) }),
      () => ({ pay: { from: rng.pick([-1, 0, 4000, Number.NaN]), to: rng.pick([0, 3000, 5000]), currency: 'CHF', per: 'month' } }),
      () => ({ work: { ...milkRound.work, pace: line() } }),
      () => ({ ordinaryDay: [line(), line(), line()] }),
      () => ({ needs: Array.from({ length: rng.int(0, 6) }, () => ({ facet: rng.pick(facets), task: line(), main: rng.chance(0.5), reason: rng.pick([null, line()]) })) }),
      () => ({ unseen: lines(10) }),
      () => ({ dayOne: lines(6) }),
      () => ({ questions: Array.from({ length: rng.int(0, 3) }, (_, i) => ({ id: rng.pick([`q${i + 1}`, 'q1']), ask: line(), anchors: { low: line(), middle: line(), high: line() } })) }),
      () => ({ pledge: { closesOn: day(), readingOn: day(), answersBy: day(), interviews: rng.pick([0, 1, 6, 61, 2.5, Number.NaN]), decider: { name: rng.pick(['', 'M', 'Maude Corminboeuf', long]), role: line() } } }),
      () => ({ quest: { ...milkRound.quest, minutes: rng.pick([0, 32, 900]), stops: milkRound.quest.stops.slice(rng.int(0, 3)) } }),
    ]
    let refused = 0
    for (let i = 0; i < 300; i++) {
      const draft = rng.shuffle(changes).slice(0, rng.int(1, 3)).reduce<Job>((job, change) => ({ ...job, ...change() }), milkRound)
      const found = checkJob(draft, dairy)
      if (Job.safeParse(draft).success) continue
      refused++
      expect(stops(found).length, JSON.stringify(draft).slice(0, 600)).toBeGreaterThan(0)
    }
    expect(refused).toBeGreaterThan(150)
  })
})
