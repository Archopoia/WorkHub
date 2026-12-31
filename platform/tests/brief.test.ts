import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import rolesOnFile from '@/data/roles.json'
import { propose, suggest, understand, type Understood } from '@/hiring/brief'
import { lexicon, type Row } from '@/hiring/lexicon'
import { findRoles, ROLES, sourceOf } from '@/hiring/roles'
import { ask, DIRECTIONS, greet, NOTHING_SETTLED, remarks, skillsIn, tick, write, type Offer, type Settled, type Turn } from '@/hiring/talk'
import { MUST, NOT, NOT_A_NO, NOT_NEEDED, WISH } from '@/hiring/words-cues'
import { companyPart } from '@/hiring/words-company'
import { MORE_NAMES, NO_SLIPS } from '@/hiring/words-jobs'
import { FINE, NO_QUEST_SHOWS, NOBODY_MAY_ASK } from '@/hiring/words-limits'
import { AMBIGUOUS } from '@/hiring/words-questions'
import { HINTED, SAID, type SkillRow } from '@/hiring/words-skills'
import { LONG_ENOUGH, mended, oneSlipApart } from '@/hiring/words-spelling'
import { TASKS } from '@/hiring/words-tasks'
import { sentencesOf, wordsOf } from '@/hiring/words-text'
import { TRAPS } from '@/hiring/words-traps'
import type { Lang, Text } from '@/i18n/text'
import { DOMAIN_IDS, facet, FACETS, isFacetId, type FacetId } from '@/science/taxonomy'
import { EVERYDAY, FRESH, KNOWN_GAPS, NEUTRAL, OF_THE_COMPANY, OF_THE_WORK, OPENINGS, TOLD, TRIED, UNTOUCHED, type Brief } from './fixtures/briefs'

/**
 * The chat box in which somebody from human resources describes a job. The briefs come with what a
 * careful recruiter reads in them, so the numbers asked for here are about that, and not about what
 * the program happened to say on the day this was written.
 */

const LANGS = ['en', 'fr'] as const
const skillsOf = (u: Understood): FacetId[] => u.facets.map((f) => f.facet)
const skillsFor = (text: string, language?: Lang): FacetId[] => skillsOf(understand(text, language))
/** One line of a table in the fixtures: "a+b | c | text". */
const table = (block: string): string[][] => block.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(' | '))
const listOf = (cell: string | undefined): string[] => (cell ?? '').split('+').filter(Boolean)
const flat = (needs: Brief['needs']): FacetId[] => needs.flatMap((n) => (typeof n === 'string' ? [n] : [...n]))
const near = (a: string, b: string): boolean => a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase())

/** Of the skills named, how many a recruiter would name too, and of those a recruiter names, how many were found. */
function measure(briefs: readonly Brief[]): { precision: number; recall: number; wrong: string[]; missed: string[] } {
  let right = 0
  let wanted = 0
  const wrong: string[] = []
  const missed: string[] = []
  for (const b of briefs) {
    const found = skillsFor(b.text)
    const good = flat(b.needs)
    right += found.filter((f) => good.includes(f)).length
    wrong.push(...found.filter((f) => !good.includes(f) && !b.may?.includes(f)).map((f) => `${b.id}: ${f}`))
    wanted += b.needs.length
    missed.push(...b.needs.filter((n) => !(typeof n === 'string' ? [n] : n).some((f) => found.includes(f))).map((n) => `${b.id}: ${typeof n === 'string' ? n : n.join(' or ')}`))
  }
  return { precision: right / (right + wrong.length), recall: 1 - missed.length / wanted, wrong, missed }
}

/** The skills the conversation brings up for somebody who ticks exactly those they had in mind. */
function broughtUp(understood: Understood, wanted: readonly FacetId[]): Set<FacetId> {
  const brought = new Set<FacetId>()
  let settled = NOTHING_SETTLED
  for (let turns = 0; turns < 40; turns++) {
    const turn = ask(understood, settled)
    if (turn.kind === 'done' || (turn.kind === 'directions' && turn.about === null)) break
    const ids = 'offers' in turn ? turn.offers.map((o) => o.facet) : []
    if (turn.kind !== 'too-many') for (const id of ids) brought.add(id)
    if (turn.kind === 'task' || turn.kind === 'reason') settled = write(settled, turn, 'Does it every evening at eight.')
    else settled = tick(settled, turn, turn.kind === 'too-many' ? ids.slice(4) : ids.filter((id) => wanted.includes(id)))
  }
  return brought
}

describe('the briefs everything is tried on', () => {
  const all = [...TRIED, ...UNTOUCHED]

  it('are many, half of them in French, and a third was kept aside', () => {
    expect(all.length).toBeGreaterThanOrEqual(60)
    expect(new Set(all.map((b) => b.id)).size).toBe(all.length)
    expect(Math.abs(all.filter((b) => b.lang === 'fr').length - all.length / 2)).toBeLessThanOrEqual(2)
    expect(UNTOUCHED.length).toBeGreaterThanOrEqual(Math.floor(all.length / 3))
  })

  it('never want and rule out the same skill', () => {
    for (const b of all) expect(flat(b.needs).filter((f) => b.never?.includes(f)), b.id).toEqual([])
    for (const lang of LANGS) {
      for (const [wants, may] of [...table(TOLD[lang]), ...table(FRESH[lang])]) expect([...listOf(wants), ...listOf(may)].filter((f) => !isFacetId(f)), wants).toEqual([])
      for (const [wants, text] of [...table(EVERYDAY[lang]), ...table(KNOWN_GAPS[lang])]) expect(listOf(wants).filter((f) => !isFacetId(f)), text).toEqual([])
    }
  })
})

describe('the skills found in a brief', () => {
  it('are nearly all a careful recruiter names, and hardly any other', () => {
    for (const lang of LANGS) {
      const { precision, recall, wrong, missed } = measure(TRIED.filter((b) => b.lang === lang))
      expect(precision, wrong.join(', ')).toBeGreaterThanOrEqual(0.97)
      expect(recall, missed.join(', ')).toBeGreaterThanOrEqual(0.97)
    }
  })

  it('are never those the text rules out', () => {
    expect(TRIED.flatMap((b) => skillsFor(b.text).filter((f) => b.never?.includes(f)).map((f) => `${b.id}: ${f}`))).toEqual([])
  })

  it('come from everyday sentences as well', () => {
    for (const lang of LANGS) {
      const lost = table(EVERYDAY[lang]).filter(([wants, text = '']) => !skillsFor(text, lang).some((f) => listOf(wants).includes(f)))
      expect(lost.map((l) => l.join(' | '))).toEqual([])
    }
  })

  it('come from briefs told freely, mostly', () => {
    for (const lang of LANGS) {
      let found = 0
      let wanted = 0
      let named = 0
      let wrong = 0
      for (const [wants, may, text = ''] of table(TOLD[lang])) {
        const skills = skillsFor(text)
        found += listOf(wants).filter((w) => skills.some((s) => s === w)).length
        wanted += listOf(wants).length
        named += skills.length
        wrong += skills.filter((s) => !listOf(wants).includes(s) && !listOf(may).includes(s)).length
      }
      expect(found / wanted).toBeGreaterThanOrEqual(0.8)
      expect(wrong / named).toBeLessThanOrEqual(0.08)
    }
  })

  it('are found in the briefs kept aside, from which no word table ever learnt anything', () => {
    // The first reading gave 57 right of 64 named, and 57 found of 62 wanted. The tables grew later, but from other
    // texts. Three of the 37 had been seen by accident before that. Without those: 55 of 62 and 55 of 60.
    const { precision, recall, wrong, missed } = measure(UNTOUCHED)
    expect(precision, wrong.join(', ')).toBeGreaterThanOrEqual(0.85)
    expect(recall, missed.join(', ')).toBeGreaterThanOrEqual(0.88)
    expect(UNTOUCHED.flatMap((b) => skillsFor(b.text).filter((f) => b.never?.includes(f)).map((f) => `${b.id}: ${f}`))).toEqual([])
  })

  it('come from the text of a stranger less than half the time at once, and two times in three with one question back', () => {
    // No word table was ever changed because of these. First reading: 19 of 48 found, 33 of 48 found or offered.
    let wanted = 0
    let found = 0
    let offered = 0
    let named = 0
    let wrong = 0
    for (const [wants, may, text = ''] of LANGS.flatMap((l) => table(FRESH[l]))) {
      const skills = skillsFor(text)
      const good = listOf(wants).filter(isFacetId)
      const brought = broughtUp(understand(text), [...good, ...listOf(may).filter(isFacetId)])
      wanted += good.length
      found += good.filter((f) => skills.includes(f)).length
      offered += good.filter((f) => brought.has(f)).length
      named += skills.length
      wrong += skills.filter((f) => !good.includes(f) && !listOf(may).includes(f)).length
    }
    expect(found / wanted).toBeGreaterThanOrEqual(0.35)
    expect(offered / wanted).toBeGreaterThanOrEqual(0.6)
    expect(wrong / named).toBeLessThanOrEqual(0.15)
  })

  it('are none where a sentence asks for none', () => {
    for (const lang of LANGS) {
      for (const [text = ''] of table(NEUTRAL[lang])) {
        const u = understand(text, lang)
        expect([skillsOf(u), u.asks], text).toEqual([[], []])
      }
    }
  })

  it('stand in the order of their weight, between nothing and one', () => {
    for (const { id, text } of TRIED) {
      const weights = understand(text).facets.map((f) => f.weight)
      expect([...weights].sort((a, b) => b - a), id).toEqual(weights)
      for (const w of weights) expect(w > 0 && w < 1, id).toBe(true)
    }
  })
})

/* ───────── what it points at ───────── */

describe('every skill found', () => {
  const plain = (text: string): string => text.replace(/\s+/g, ' ')

  it('points at the words of the text it comes from', () => {
    for (const { id, text } of TRIED) {
      const { mentions, facets } = understand(text)
      for (const m of mentions) {
        const words = text.slice(m.start, m.end)
        // Whole words, with nothing hanging on at either end.
        expect(words, id).toMatch(/^[\p{L}\p{N}](?:.*[\p{L}\p{N}%€$+)])?$/su)
        expect(text.charAt(m.start - 1) + words.charAt(0), id).not.toMatch(/^\p{L}\p{L}$/u)
        expect(words.slice(-1) + text.charAt(m.end), id).not.toMatch(/^\p{L}\p{L}$/u)
        expect(m.because.en, id).toContain(`“${plain(words)}”`)
        expect(m.because.fr, id).toContain(`« ${plain(words)} »`)
      }
      expect(new Set(mentions.map((m) => m.facet)), id).toEqual(new Set(facets.map((f) => f.facet)))
      expect([...mentions].sort((a, b) => a.start - b.start || a.end - b.end), id).toEqual(mentions)
      for (const { facet: own } of facets) {
        const places = mentions.filter((m) => m.facet === own)
        places.slice(1).forEach((m, i) => expect(m.start, `${id}: ${own} twice at one place`).toBeGreaterThanOrEqual(places[i]?.end ?? 0))
      }
    }
  })

  it('gives as its reason words that are really there', () => {
    for (const { id, text } of TRIED) {
      for (const { because } of understand(text).facets) {
        expect(plain(text), id).toContain(/“(.+?)”/.exec(because.en)?.[1])
        expect(plain(text), id).toContain(/« (.+?) »/.exec(because.fr)?.[1])
      }
    }
  })

  it('brings the sentences that describe the work, word for word', () => {
    let quoted = 0
    for (const { id, text } of TRIED) {
      for (const { tasks } of understand(text).facets) {
        expect(tasks.length, id).toBeLessThanOrEqual(3)
        expect(new Set(tasks).size, id).toBe(tasks.length)
        for (const task of tasks) expect(plain(text), id).toContain(task)
        quoted += tasks.length
      }
    }
    expect(quoted).toBeGreaterThan(100)
    // The first one is the sentence the reason quotes.
    const [precision] = understand('You keep the files tidy and precise. You check every invoice against the delivery note.').facets.filter((f) => f.facet === 'precision')
    expect(precision?.tasks).toContain('You check every invoice against the delivery note.')
    // A list of qualities describes no work.
    expect(understand('Precise, reliable, creative.').facets.flatMap((f) => f.tasks)).toEqual([])
  })

  it('never hands on a sentence in which something is asked for that nobody may ask for', () => {
    for (const text of ['Must be a native English speaker who checks every invoice twice.', 'Femme de moins de 35 ans qui vérifie chaque facture deux fois.']) {
      const { facets, declined } = understand(text)
      expect(facets.map((f) => [f.facet, f.tasks]), text).toEqual([['precision', []]])
      expect(declined.some((d) => d.goes === 'nowhere'), text).toBe(true)
    }
  })
})

/* ───────── how much it is wanted ───────── */

describe('a wish', () => {
  const weight = (text: string, id: FacetId): number => understand(text).facets.find((f) => f.facet === id)?.weight ?? 0

  it.each([
    ['precision', 'Ideally you check every figure twice.', 'You check every figure twice.', 'You must check every figure twice.'],
    ['briefing', 'It would be nice if you could explain things clearly.', 'You explain things clearly.', 'It is essential that you explain things clearly.'],
    ['initiative', 'Initiative is a plus.', 'You show initiative.', 'Initiative is indispensable.'],
    ['precision', 'Idéalement, vous vérifiez chaque chiffre deux fois.', 'Vous vérifiez chaque chiffre deux fois.', 'Vous devez impérativement vérifier chaque chiffre deux fois.'],
    ['briefing', 'Savoir expliquer clairement serait un plus.', 'Vous expliquez clairement.', 'Il est indispensable de savoir expliquer clairement.'],
    ['sharing', 'L’esprit d’équipe est un atout.', 'Vous avez l’esprit d’équipe.', 'L’esprit d’équipe est indispensable.'],
  ] as const)('for %s weighs less when it is only welcome and more when it is a must', (id, welcome, asked, must) => {
    expect(weight(welcome, id), welcome).toBeGreaterThan(0)
    expect(weight(welcome, id), welcome).toBeLessThan(weight(asked, id))
    expect(weight(asked, id), asked).toBeLessThan(weight(must, id))
  })

  it('weighs more the more often it is said, and never as much as one', () => {
    const once = 'You check every invoice.'
    const twice = `${once} No detail escapes you.`
    expect(weight(twice, 'precision')).toBeGreaterThan(weight(once, 'precision'))
    expect(weight(Array.from({ length: 30 }, () => twice).join(' '), 'precision')).toBeLessThan(1.001)
  })
})

describe('a no', () => {
  it.each([
    ['No team to lead.', 'leading'],
    ['You will not lead anybody.', 'leading'],
    ['Leadership experience is not required.', 'leading'],
    ['No need to be creative.', 'ideas'],
    ['The job does not involve any negotiating.', 'negotiation'],
    ['You don’t have to be a team player.', 'sharing'],
    ['Pas d’équipe à diriger.', 'leading'],
    ['Aucune équipe à encadrer.', 'leading'],
    ['La créativité n’est pas nécessaire.', 'ideas'],
    ['Vous n’avez pas besoin d’être créatif.', 'ideas'],
    ['Sans responsabilité d’encadrement.', 'leading'],
    ['Pas de négociation avec les clients.', 'negotiation'],
  ] as const)('is heard: %s', (text, id) => {
    const u = understand(text)
    expect(skillsOf(u)).not.toContain(id)
    expect(u.notNeeded).toContain(id)
  })

  it.each([
    ['No mistakes in the accounts.', 'precision'],
    ['She does not give up after the first no.', 'persistence'],
    ['Nobody has to tell him what to do.', 'initiative'],
    ['Nothing gets lost between two shifts.', 'sharing'],
    ['Pas une erreur dans les comptes.', 'precision'],
    ['Ne lâche rien avant d’avoir trouvé.', 'persistence'],
    ['Personne ne doit lui dire quoi faire.', 'initiative'],
    ['Rien ne se perd entre deux équipes.', 'sharing'],
  ] as const)('that asks for something is no refusal: %s', (text, id) => {
    const u = understand(text)
    expect(skillsOf(u)).toContain(id)
    expect(u.notNeeded).toEqual([])
  })

  it('reaches no further than its own part of the sentence', () => {
    expect(skillsFor('Most nights are not quiet, and then you have to decide whether to ring the doctor.')).toContain('judgement')
    expect(skillsFor('Vous ne dirigez personne, mais vous expliquez clairement.')).toEqual(['briefing'])
    expect(skillsFor('You do not lead anybody but you explain things in plain words.')).toEqual(['briefing'])
  })
})

/* ───────── what cannot be shown and what may not be asked ───────── */

describe('a wish nobody may voice', () => {
  const nowhere = (text: string, language?: Lang): string[] => understand(text, language).declined.filter((d) => d.goes === 'nowhere').map((d) => d.words)

  it.each([
    'Not older than 35.',
    'We want somebody young and dynamic.',
    'A digital native.',
    'Native English speaker.',
    'English mother tongue.',
    'Swiss nationals only.',
    'No small children at home, please.',
    'Must not be pregnant.',
    'You are in perfect health.',
    'No disabilities.',
    'We would prefer a man for this job.',
    'A pretty hostess for the evening.',
    'Christians preferred.',
    'No headscarf.',
    'No trade union members.',
    'Moins de 35 ans.',
    'Une équipe jeune cherche un jeune collègue.',
    'Langue maternelle française.',
    'De nationalité suisse uniquement.',
    'Sans enfants.',
    'Pas de femme enceinte.',
    'En parfaite santé.',
    'De préférence un homme.',
    'Une hôtesse au physique agréable.',
    'Pas de voile.',
    'Pas de syndicaliste.',
    'Né en Suisse.',
    'We want a lady for the front desk.',
    'Nous cherchons une dame pour le ménage.',
  ])('is noticed and gets an answer: %s', (text) => {
    const { declined, facets } = understand(text)
    const [first] = declined.filter((d) => d.goes === 'nowhere')
    expect(first).toBeDefined()
    expect(first && text.replace(/\s+/g, ' ')).toContain(first?.words.split(', ')[0])
    // The answer says what can be asked instead, in at most three short sentences.
    for (const lang of LANGS) expect(first?.answer[lang].length).toBeGreaterThan(30)
    expect(facets.flatMap((f) => f.tasks)).toEqual([])
  })

  it.each([
    'You look after children aged 3 to 6.',
    'A home for people over 80.',
    'You work with young people.',
    'English at level C1.',
    'You need a valid work permit.',
    'The team is made up of men and women of all ages.',
    'Applicants must be 18 or older because of the night shifts.',
    'We welcome applications regardless of age, origin or religion.',
    'Our clients have disabilities.',
    'Vous accompagnez des enfants de 3 à 6 ans.',
    'Un foyer pour personnes âgées.',
    'Français, niveau C1.',
    'Permis de travail valable.',
    'Nous étudions toutes les candidatures, sans distinction d’âge, d’origine ou de religion.',
    'Vous conseillez des familles avec de jeunes enfants.',
    'Santé et sécurité au travail.',
    'Avoir 18 ans révolus, à cause du travail de nuit.',
    'Explains to a lady of eighty how to take her drops.',
    'Hairdresser for ladies and gentlemen.',
    'Accompagne un monsieur en fauteuil roulant.',
    'Sent que la dame est fatiguée avant qu’elle le dise.',
  ])('is not seen where there is none: %s', (text) => expect(nowhere(text)).toEqual([]))

  it('is answered as the brief says, on every text it was tried on', () => {
    for (const b of TRIED) {
      const { declined } = understand(b.text)
      const words = declined.flatMap((d) => [d.words, ...d.places.map((p) => b.text.slice(p.start, p.end))])
      for (const w of b.declined ?? []) expect(words.some((x) => near(x, w)), `${b.id}: ${w} in ${words.join(' | ')}`).toBe(true)
      for (const { goes, words: own, places } of declined) {
        const quoted = places.map((p) => b.text.slice(p.start, p.end))
        if (goes === 'nowhere') expect((b.declined ?? []).some((w) => quoted.some((q) => near(q, w))), `${b.id}: ${own}`).toBe(true)
        for (const w of b.fine ?? []) expect(goes === 'nowhere' && quoted.some((q) => near(q, w)), `${b.id}: ${w}`).toBe(false)
      }
    }
  })
})

describe('what no quest shows', () => {
  it('becomes a subject for the interview or a line for the first day', () => {
    for (const b of TRIED) {
      const { unseen } = understand(b.text)
      for (const w of b.unseen ?? []) expect(unseen.some((n) => near(n.words, w)), `${b.id}: ${w} in ${unseen.map((n) => n.words).join(' | ')}`).toBe(true)
      expect(new Set(unseen.map((n) => JSON.stringify(n.topic))).size, b.id).toBe(unseen.length)
    }
    expect(understand('Good knowledge of Excel and a driving licence.').unseen.map((n) => n.when)).toEqual(['interview', 'first-day'])
    expect(understand('Bonne maîtrise d’Excel et permis de conduire.').unseen.map((n) => n.when)).toEqual(['interview', 'first-day'])
  })

  it('is not required on the first day when it is only welcome', () => {
    expect(understand('A driving licence is an advantage.').unseen.map((n) => n.when)).toEqual(['interview'])
    expect(understand('Permis de conduire souhaité.').unseen.map((n) => n.when)).toEqual(['interview'])
  })
})

/* ───────── words with several meanings ───────── */

describe('a word that means several things', () => {
  it('leads to a question, and what is plain beside it does not', () => {
    const { facets, asks } = understand('Rigoureux, autonome, esprit d’équipe.')
    expect(facets.map((f) => f.facet).sort()).toEqual(['initiative', 'sharing'])
    expect(asks.map((a) => [a.words, a.choices.map((c) => c.facet)])).toEqual([['Rigoureux', ['precision', 'reliability']]])
    expect(understand('Rigorous, independent team player.').asks.map((a) => a.words)).toEqual(['Rigorous'])
  })

  it('needs no question when the text says elsewhere what is meant', () => {
    expect(understand('A good communicator.').asks).toHaveLength(1)
    expect(understand('A good communicator who explains the form in plain words.').asks).toEqual([])
    expect(understand('Bonne communication.').asks).toHaveLength(1)
    expect(understand('Bonne communication : vous expliquez le formulaire avec des mots simples.').asks).toEqual([])
  })

  it('is asked about once, with at least two meanings to choose from', () => {
    for (const { question, choices } of AMBIGUOUS) {
      expect(choices.length, question.en).toBeGreaterThanOrEqual(2)
      expect(new Set(choices.map((c) => c.facet)).size, question.en).toBe(choices.length)
      for (const lang of LANGS) expect(question[lang], question.en).toMatch(/\?$/)
    }
    expect(understand('Motivated. Really motivated. Motivation counts.').asks).toHaveLength(1)
  })

  it('is asked about as the brief says, on every text it was tried on', () => {
    for (const b of TRIED) {
      const words = understand(b.text).asks.map((a) => a.words)
      for (const w of b.asks ?? []) expect(words.some((x) => near(x, w)), `${b.id}: ${w}`).toBe(true)
    }
  })
})

/* ───────── writing the way people write ───────── */

describe('a text written in a hurry', () => {
  it('means the same in capitals and without accents', () => {
    const bare = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    for (const { id, text, lang } of TRIED) {
      const skills = skillsFor(text).sort()
      expect(skillsFor(text.toUpperCase(), lang).sort(), `${id} in capitals`).toEqual(skills)
      expect(skillsFor(bare(text), lang).sort(), `${id} without accents`).toEqual(skills)
    }
  })

  it.each([
    ['Shows inititative.', 'initiative'],
    ['Good negociation skills.', 'negotiation'],
    ['Works autonomusly, realiable.', 'reliability'],
    ['Flexibilty and a sense of humour.', 'flexibility'],
    ['Perserverance.', 'persistence'],
    ['Must be able to prioritse.', 'prioritising'],
    ['Autonomme et ponctuel.', 'initiative'],
    ['Persévérence.', 'persistence'],
    ['Sens des responsabilitées.', 'reliability'],
    ['Esprit d’équippe.', 'sharing'],
    ['Flexibilitée.', 'flexibility'],
    ['Aptitude à la négotiation.', 'negotiation'],
  ] as const)('is read in spite of a slip: %s', (text, id) => expect(skillsFor(text)).toContain(id))

  it('keeps every real word that lies one letter away from a listed one', () => {
    const real = 'premise premises college colleges derailed detained meditation francis serveuse serveuses solitaire reduction revolution souvenir recoudre influente consigned'.split(' ')
    for (const word of real) expect(mended(word), word).toBeNull()
    for (const word of NO_SLIPS) if (word.length >= LONG_ENOUGH) expect(mended(word), word).toBeNull()
    expect(skillsFor('The premises are large.')).toEqual([])
    expect(skillsFor('Deux serveuses pour le soir.')).toEqual([])
  })

  it('counts one slip as one letter too many, one too few, a wrong one or two swapped', () => {
    for (const other of ['initiatives', 'initiatve', 'inltiative', 'intiiative']) expect(oneSlipApart('initiative', other), other).toBe(true)
    for (const other of ['initiative', 'intiatve', 'imagination', 'initiativess']) expect(oneSlipApart('initiative', other), other).toBe(false)
  })

  it('may use every French way of writing both genders', () => {
    for (const text of ['Vous êtes organisé·e.', 'Vous êtes organisé(e).', 'Vous êtes organisé.e.', 'Vous êtes organisé/e.', 'Vous êtes organisé-e.']) expect(understand(text).asks, text).toHaveLength(1)
    for (const text of ['Un(e) comptable créatif·ve.', 'Un·e comptable créatif/ve.', 'Un ou une comptable créatif(ve).']) {
      expect(understand(text).role?.role.id, text).toBe('accountant')
      expect(skillsFor(text), text).toContain('ideas')
    }
  })

  it('may mix both languages', () => {
    const u = understand('On cherche un vrai teamplayer, good communicator. Vous vérifiez chaque facture deux fois et vous la rangez avec les autres. Must be able to work under pressure.')
    expect(u.lang).toBe('fr')
    expect(skillsOf(u).sort()).toEqual(['precision', 'pressure', 'sharing'])
  })

  it('is answered in the language it is written in, and in that of the page when nothing tells', () => {
    for (const { id, text, lang } of TRIED.filter((b) => wordsOf(b.text).length > 4)) {
      expect(understand(text).lang, id).toBe(lang)
      expect(understand(text, lang === 'en' ? 'fr' : 'en').lang, id).toBe(lang)
    }
    for (const lang of LANGS) expect(understand('Marie 2027', lang).lang).toBe(lang)
  })

  it('leaves a third language alone and says so', () => {
    const u = understand('Wir suchen eine zuverlässige Person für unser Team.\nYou check every delivery against the order.')
    expect(u.foreign).toEqual(['Wir suchen eine zuverlässige Person für unser Team.'])
    expect(skillsOf(u)).toEqual(['precision'])
    expect(understand('Cerchiamo una persona precisa e affidabile per il nostro negozio.').foreign).toHaveLength(1)
    expect(understand('Buscamos una persona responsable y creativa para nuestra tienda.').foreign).toHaveLength(1)
    // A name or a town is no language.
    expect(understand('Bakery Müller in Zürich needs somebody who explains things clearly.').foreign).toEqual([])
  })

  it('may be empty, a joke or very long', () => {
    for (const text of ['', '   ', '\n\n', '?', '...', '12345', '🙂🙂', 'asdf qwer', 'a', '…', '«»', '()', '•', 'x'.repeat(5000), '\u0000', '<b>hello</b>', '{words}']) {
      const u = understand(text)
      expect([u.mentions, u.facets, u.asks, u.declined, u.unseen, u.role, u.experience], JSON.stringify(text)).toEqual([[], [], [], [], [], null, null])
    }
    const long = TRIED.map((b) => b.text).join('\n')
    expect(understand(long).facets.length).toBeGreaterThan(15)
  })

  it('may be one word', () => {
    for (const [text, id] of [['teamwork', 'sharing'], ['creativity', 'ideas'], ['leadership', 'leading'], ['punctuality', 'reliability'], ['empathie', 'empathy'], ['autonomie', 'initiative'], ['persévérance', 'persistence'], ['minutie', 'precision']] as const) {
      expect(skillsFor(text), text).toEqual([id])
    }
  })
})

/* ───────── pasted adverts ───────── */

describe('a pasted advert', () => {
  const ADVERT = `BOOKSELLER (m/f/d), 80 %

About us
We are a creative, ambitious bookshop with a passion for precision. Our team is curious and flexible.

Your tasks
- You recommend books to people who do not know what they are looking for
- You check the deliveries against the order
- You plan the readings for the coming season

Your profile
- You are reliable and you explain things in plain words

Nice to have
- Creativity

What we offer
- A flexible, dynamic team and room for initiative
- 5 weeks of holiday`

  it('is read under the headings that speak of the person, and nowhere else', () => {
    const { facets } = understand(ADVERT)
    const found = facets.map((f) => f.facet)
    for (const id of ['precision', 'sequencing', 'reliability', 'briefing', 'ideas'] as const) expect(found).toContain(id)
    for (const id of ['initiative', 'flexibility', 'challenge', 'leading'] as const) expect(found).not.toContain(id)
    // What is nice to have weighs least.
    expect(facets.at(-1)?.facet).toBe('ideas')
    expect(facets.find((f) => f.facet === 'precision')?.tasks).toEqual(['You check the deliveries against the order'])
  })

  it('asks nothing where the company speaks of itself', () => {
    for (const lang of LANGS) for (const [text = ''] of table(OF_THE_COMPANY[lang])) expect(skillsFor(text, lang), text).toEqual([])
  })

  it('is not mistaken for one where somebody works in a company', () => {
    for (const lang of LANGS) {
      for (const [text = ''] of table(OF_THE_WORK[lang])) for (const sentence of sentencesOf(text)) expect(companyPart(sentence), text).toBeLessThan(sentence.text.length)
    }
  })
})

/* ───────── the job on file ───────── */

describe('the name of a job', () => {
  it('is found for every job on file, by each of its names', () => {
    expect(ROLES).toHaveLength(68)
    // "Teacher" alone may teach anybody. Such names count only beside a word that settles it.
    const open = new Set(MORE_NAMES.filter((m) => m.beside).flatMap((m) => [...m.names.en, ...m.names.fr]))
    for (const role of ROLES) {
      for (const lang of LANGS) {
        expect(understand(role.title[lang], lang).role?.role.id, role.title[lang]).toBe(role.id)
        for (const name of role.aliases[lang]) if (!open.has(name)) expect(understand(name, lang).role, `${role.id}: ${name}`).not.toBeNull()
      }
    }
    for (const { role, names, beside } of MORE_NAMES) {
      expect(ROLES.some((r) => r.id === role), role).toBe(true)
      for (const lang of LANGS) for (const name of names[lang]) expect(understand([name, ...(beside ?? []).slice(0, 1)].join(' '), lang).role, `${role}: ${name}`).not.toBeNull()
    }
  })

  it('may be written for women and men in one, in every way in use', () => {
    const ways = ['Vendeur/euse', 'Vendeur/-euse', 'Vendeur·euse', 'Vendeur(se)', 'Vendeur-se', 'Vendeur / vendeuse', 'Vendeur ou vendeuse', 'Vendeuse', 'Vendeurs', 'Vendeur (h/f)', 'VENDEUR/EUSE']
    for (const way of ways) expect(understand(way).role?.role.id, way).toBe('retail-salesperson')
    for (const way of ['Un·e chef·fe de projet', 'Chef/fe de projet', 'Chef ou cheffe de projet', 'Une cheffe de projet']) expect(understand(way).role?.role.id, way).toBe('project-manager')
    for (const way of ['Project manager (m/f/d)', 'PROJECT MANAGER', 'Project managers wanted']) expect(understand(way).role?.role.id, way).toBe('project-manager')
  })

  it('is found at the beginning of a text, however it is put', () => {
    for (const lang of LANGS) for (const [id, text = ''] of table(OPENINGS[lang])) expect(understand(text).role?.role.id ?? '-', text).toBe(id)
    for (const b of TRIED) if (b.role !== undefined) expect(understand(b.text).role?.role.id ?? null, b.id).toBe(b.role)
  })

  it('alone names no skill, and what is usual in the job comes with its source', () => {
    for (const role of ROLES) {
      for (const lang of LANGS) {
        const u = understand(role.title[lang], lang)
        // Only who leads a team is named after the skill.
        expect(skillsOf(u).filter((id) => id !== 'leading'), role.id).toEqual([])
        const { named, usual } = propose(u)
        expect(usual.length, role.id).toBeGreaterThan(0)
        expect(usual.filter((id) => named.includes(id)), role.id).toEqual([])
        expect(sourceOf(role)[lang], role.id).toMatch(/\S/)
      }
    }
  })

  it('is found while it is being typed', () => {
    for (const [query, lang, id] of [['nur', 'en', 'nurse'], ['infirm', 'fr', 'nurse'], ['electri', 'en', 'electrician'], ['ÉLECTRI', 'fr', 'electrician'], ['compt', 'fr', 'accountant'], ['warehouse', 'en', 'warehouse-worker'], ['cuisin', 'fr', 'chef']] as const) {
      expect(findRoles(query, lang).map((r) => r.id), query).toContain(id)
    }
    for (const query of ['', '  ', 'zzzz', '123']) expect(findRoles(query, 'en'), query).toEqual([])
    expect(findRoles('e', 'en').length).toBeLessThanOrEqual(6)
    expect(findRoles('manager', 'en', 3)).toHaveLength(3)
  })
})

/* ───────── experience ───────── */

describe('how much experience a text asks for', () => {
  it.each([
    ['Cook with ten years of experience.', 3],
    ['At least 5 years in a similar role.', 3],
    ['Two years of experience in sales.', 2],
    ['Some experience at a counter.', 2],
    ['No experience needed, we will show you everything.', 1],
    ['School leavers are welcome.', 1],
    ['Senior accountant.', 3],
    ['Junior accountant.', 1],
    ['Cuisinier avec dix ans d’expérience.', 3],
    ['Au moins 5 ans dans un poste similaire.', 3],
    ['Deux ans d’expérience dans la vente.', 2],
    ['Débutants acceptés.', 1],
    ['Aucune expérience requise.', 1],
    ['Première expérience souhaitée.', 1],
    ['Comptable senior.', 3],
  ] as const)('is read: %s', (text, level) => expect(understand(text).experience?.level).toBe(level))

  it.each(['We need a cook.', 'Our company has 30 years of experience.', 'Two people, five days a week.', 'Une cuisinière pour la cantine.', 'Notre maison existe depuis 30 ans.', 'Vous gérez deux ans de factures.'])('is left open when nothing is said: %s', (text) =>
    expect(understand(text).experience).toBeNull())

  it('counts one step less when it is only wished for', () => {
    expect(understand('Ten years in the trade are a must.').experience?.level).toBe(3)
    expect(understand('Ten years in the trade would be nice, but it is not a must.').experience?.level).toBe(2)
  })
})

/* ───────── the word tables ───────── */

describe('the word tables', () => {
  const lines = (block: string): string[] => block.split(/[,\n]/).map((l) => l.trim()).filter(Boolean)

  /** What a line of a table stands for: every word that it allows, each at least once. */
  function spelt(line: string): string[] {
    const tokens = line.split(/\s+/).filter((t) => t !== '…' && t !== '_')
    const forms = tokens.map((t) => t.replace(/^\(|\)$/g, '').split('/').map((f) => (f === '#' ? '3' : f.replace(/^=|\*$/g, ''))))
    const plain = forms.map((f) => f[0] ?? '')
    const texts = [plain, ...forms.flatMap((own, i) => own.slice(1).map((form) => plain.with(i, form)))]
    const short = tokens.some((t) => t.startsWith('(')) ? [plain.filter((_, i) => !tokens[i]?.startsWith('('))] : []
    return [...texts, ...short].map((words) => words.join(' '))
  }

  it('can be read by the program line by line, and every line finds what it says', () => {
    let count = 0
    for (const [name, rows] of Object.entries({ SAID, HINTED, TASKS, TRAPS, AMBIGUOUS, NOBODY_MAY_ASK, NO_QUEST_SHOWS, FINE, NOT_NEEDED, NOT, NOT_A_NO, MUST, WISH })) {
      const all: readonly Row[] = rows
      const { find } = lexicon(all)
      for (const row of all) {
        for (const lang of LANGS) {
          for (const line of lines(row[lang])) {
            count++
            const deaf = spelt(line).filter((text) => !find(wordsOf(text), lang).some((h) => h.row === row && h.phrase === line))
            expect(deaf, `${name}, ${lang}: ${line}`).toEqual([])
          }
        }
      }
    }
    expect(count).toBeGreaterThan(4000)
  })

  it.each(['step-by-step', 'don’t wait', '=tidy* work', 'ab*', '… first', 'first …', '(very) tidy', 'keep _'])('are refused when a line is not in their notation: %s', (line) => {
    expect(() => lexicon([{ en: line, fr: 'propre' }])).toThrow(line)
  })

  it('never give one phrase to two skills, nor ask about a phrase that is plain', () => {
    const [said, tasks, hinted, unclear] = [lexicon(SAID), lexicon(TASKS), lexicon(HINTED), lexicon(AMBIGUOUS)]
    const all: readonly SkillRow[] = [...SAID, ...TASKS, ...HINTED]
    for (const row of all) {
      for (const lang of LANGS) {
        for (const text of lines(row[lang]).flatMap(spelt)) {
          const words = wordsOf(text)
          const whole = [said, tasks, hinted].flatMap((t) => t.find(words, lang)).filter((h) => h.on.length === words.length)
          expect([...new Set(whole.map((h) => h.row.facet))], `${lang}: ${text}`).toEqual([row.facet])
          expect(unclear.find(words, lang).filter((h) => h.on.length === words.length).map((h) => h.phrase), `${lang}: ${text}`).toEqual([])
        }
      }
    }
  })

  it('speak in both languages of every skill that can be asked for', () => {
    for (const { id } of FACETS.filter((f) => f.offer !== 'no')) for (const lang of LANGS) expect(lines(SAID.filter((r) => r.facet === id).map((r) => r[lang]).join('\n')).length, `${id} in ${lang}`).toBeGreaterThan(5)
  })

  it.each([
    ['Creative accounting is not what we do.', 'ideas'],
    ['You use Adobe Creative Suite.', 'ideas'],
    ['Precision mechanics since 1920.', 'precision'],
    ['Critical care nurse.', 'judgement'],
    ['Pressure cookers and steam ovens.', 'pressure'],
    ['Flexible working hours.', 'flexibility'],
    ['We are a leading company.', 'leading'],
    ['You lead a healthy life.', 'leading'],
    ['A team of twelve.', 'sharing'],
    ['Cuve sous pression.', 'pressure'],
    ['Horaires flexibles.', 'flexibility'],
    ['Entreprise leader sur son marché.', 'leading'],
    ['Mécanique de précision.', 'precision'],
    ['Loisirs créatifs.', 'ideas'],
    ['Chef de projet.', 'leading'],
    ['Equipe de douze personnes.', 'sharing'],
    ['Prise de courant et rallonge.', 'initiative'],
  ] as const)('do not take one word for another: %s', (text, id) => expect(skillsFor(text)).not.toContain(id))
})

describe('a sentence in which no phrase stands', () => {
  it('is handed back with the skills its words come closest to', () => {
    for (const lang of LANGS) {
      const lost = table(KNOWN_GAPS[lang])
      expect(lost.length).toBeGreaterThan(10)
      let guessed = 0
      for (const [wants, text = ''] of lost) {
        const { facets, unplaced } = understand(`${lang === 'en' ? 'We are looking for a new colleague for our workshop' : 'Nous cherchons une nouvelle personne pour notre atelier'}.\n${text}`, lang)
        const near = [...facets.map((f) => f.facet), ...unplaced.flatMap((u) => u.near.slice(0, 3))]
        if (listOf(wants).some((w) => near.some((n) => n === w))) guessed++
        for (const { sentence, near: guesses } of unplaced) {
          expect(text, text).toContain(sentence)
          expect(new Set(guesses).size).toBe(guesses.length)
          for (const id of guesses) expect(facet(id).offer, id).not.toBe('no')
        }
      }
      // A guess is a guess. It only has to be worth the question.
      expect(guessed / lost.length, lang).toBeGreaterThan(0.25)
    }
  })

  it('is left alone when it only names the job, the hours or the pay', () => {
    for (const text of ['We are looking for a cook for our canteen.', 'You work from seven to four, Monday to Friday.', 'Send your papers to the office before the end of May.', 'Nous cherchons une cuisinière pour notre cantine.', 'Vous travaillez de sept à seize heures, du lundi au vendredi.', 'Envoyez votre dossier au bureau avant la fin du mois de mai.']) {
      expect(understand(text).unplaced, text).toEqual([])
    }
  })
})

/* ───────── what is suggested ───────── */

describe('what is suggested', () => {
  type Weights = Partial<Record<FacetId, number>>
  const everything = (weight: number): Weights => Object.fromEntries(FACETS.map((f) => [f.id, weight]))

  it('comes to the same skills as the table of jobs, for every job', () => {
    for (const { id, suggested } of rolesOnFile) expect(suggest(ROLES.find((r) => r.id === id)?.weights ?? {}, 6), id).toEqual(suggested)
  })

  it('keeps all its rules, whatever the weights', () => {
    const rng = createRng(20)
    for (let round = 0; round < 500; round++) {
      const all = rng.chance(0.5)
      const weights: Weights = Object.fromEntries(FACETS.filter(() => all || rng.chance(0.4)).map((f) => [f.id, Math.round(rng.next() * 100) / 100]))
      const most = 1 + Math.floor(rng.next() * 8)
      const got = suggest(weights, most)
      // Worked out the long way round: what each skill is worth, and what stands in the way of those left out.
      const worth = (id: FacetId): number => Math.max(weights[id] ?? 0, ...FACETS.filter((f) => f.mergedWith === id).map((f) => weights[f.id] ?? 0))
      const allowed = FACETS.filter((f) => f.offer !== 'no' && f.mergedWith === null && !(all && f.offer === 'conditional') && worth(f.id) > 0).map((f) => f.id)
      expect(got.length).toBeLessThanOrEqual(most)
      expect(new Set(got).size).toBe(got.length)
      for (const id of got) expect(allowed).toContain(id)
      got.slice(1).forEach((id, i) => expect(worth(id)).toBeLessThanOrEqual(worth(got[i] ?? id)))
      for (const direction of DOMAIN_IDS) {
        const own = got.filter((id) => facet(id).domain === direction)
        expect(own.length).toBeLessThanOrEqual(3)
        const [, , third] = own
        if (third !== undefined) expect(worth(third)).toBeGreaterThanOrEqual(0.9)
      }
      for (const id of allowed.filter((x) => !got.includes(x))) {
        const ahead = got.filter((g) => worth(g) >= worth(id))
        const sameWay = ahead.filter((g) => facet(g).domain === facet(id).domain).length
        expect(ahead.length === most || sameWay >= 3 || (sameWay === 2 && worth(id) < 0.9), `${id} left out`).toBe(true)
      }
    }
  })

  it('counts what belongs together once, with the higher of the two weights', () => {
    expect(suggest({ systems: 0.8, cause: 0.3, precision: 0.5 })).toEqual(['cause', 'precision'])
    expect(suggest({ systems: 0.2, cause: 0.3, precision: 0.5 })).toEqual(['precision', 'cause'])
  })

  it('never puts forward what nobody can show, and the two special ones only when a text asks for them', () => {
    expect(suggest({ fairness: 1, curiosity: 1 })).toEqual([])
    expect(suggest({ vigilance: 0.6, pressure: 0.5 })).toEqual(['vigilance', 'pressure'])
    for (const id of suggest(everything(0.8), 30)) expect(facet(id).offer).not.toBe('conditional')
  })

  it('names what stands in the text first, and beside it what is usual, never one as the other', () => {
    const { named, usual } = propose(understand('Receptionist in a hotel. You explain the bill to every guest in plain words.'))
    expect(named).toEqual(['briefing'])
    expect(usual.length).toBeGreaterThan(0)
    expect(usual).not.toContain('briefing')
    expect(propose(understand('You explain the bill in plain words.')).usual).toEqual([])
    // What the text rules out is not brought back by the job.
    const chef = understand('Head chef without a team to lead.')
    expect(chef.notNeeded).toContain('leading')
    expect(propose(chef).usual).not.toContain('leading')
  })
})

/* ───────── the conversation ───────── */

/**
 * Somebody at the other end who ticks a little of everything, passes questions over now and then
 * and writes a sentence when asked for one. The page would do the same with what it is handed.
 */
function converse(understood: Understood, rng: Rng): { turns: Turn[]; settled: Settled } {
  const turns: Turn[] = []
  let settled = NOTHING_SETTLED
  const some = (offers: readonly Offer[]): FacetId[] => offers.filter(() => rng.chance(0.4)).map((o) => o.facet)
  while (turns.length < 200) {
    const turn = ask(understood, settled)
    turns.push(turn)
    if (turn.kind === 'done') break
    if (turn.kind === 'task' || turn.kind === 'reason') settled = write(settled, turn, rng.chance(0.2) ? '  ' : 'Does it every evening at eight.')
    else settled = tick(settled, turn, 'offers' in turn ? some(turn.offers) : [])
    if (turn.kind === 'directions' && rng.chance(0.8)) {
      const list = skillsIn(rng.pick(DOMAIN_IDS), understood.lang, turn.about)
      turns.push(list)
      settled = tick(settled, list, 'offers' in list ? some(list.offers) : [])
    }
  }
  return { turns, settled }
}

/** Reading a text gives the same every time, so each is read once for all the conversations about it. */
const TALKS = [...TRIED.map((b) => b.text), ...LANGS.flatMap((l) => table(TOLD[l]).map((c) => c[2] ?? '')), 'Hello', 'Bonjour', '', 'nurse', 'infirmière', 'Comptable'].map((text) => ({ text, u: understand(text) }))
/** A space that never breaks reads like any other. */
const easy = (words: string): string => words.replace(/[\u00a0\u202f]/g, ' ')
/** What the platform itself says in a turn. */
const spoken = (turn: Turn): string[] => ('offers' in turn ? [turn.say, ...turn.offers.map((o) => o.because)] : turn.kind === 'directions' ? [turn.say, ...turn.directions.map((d) => d.say)] : [turn.say])

describe('the conversation', () => {
  it('always comes to an end, with one to four skills and a task for each', () => {
    const rng = createRng(7)
    for (const { text, u } of TALKS) {
      for (let round = 0; round < 4; round++) {
        const { turns, settled } = converse(u, rng)
        expect(turns.at(-1)?.kind, text).toBe('done')
        expect(settled.needs.length, text).toBeGreaterThanOrEqual(1)
        expect(settled.needs.length, text).toBeLessThanOrEqual(4)
        expect(new Set(settled.needs.map((n) => n.facet)).size, text).toBe(settled.needs.length)
        for (const { facet: id, task, reason } of settled.needs) {
          expect(task, `${text}: ${id}`).not.toBeNull()
          expect(facet(id).offer, text).not.toBe('no')
          if (facet(id).offer === 'conditional') expect(reason, `${text}: ${id}`).not.toBeNull()
        }
      }
    }
  })

  it('offers no skill twice and asks about no words twice', () => {
    const rng = createRng(8)
    for (const { text, u } of TALKS) {
      const { turns } = converse(u, rng)
      const asked = turns.flatMap((t) => (t.kind === 'meaning' || (t.kind === 'directions' && t.about !== null) ? [t.about] : []))
      expect(new Set(asked).size, text).toBe(asked.length)
      // A direction somebody picks shows its skills again. Everything the platform brings up itself comes once.
      const own = turns.flatMap((t, i) => (t.kind === 'skills' && turns[i - 1]?.kind !== 'directions' ? t.offers.map((o) => o.facet) : []))
      expect(new Set(own).size, text).toBe(own.length)
      for (const t of turns) if ('offers' in t) expect(new Set(t.offers.map((o) => o.facet)).size, text).toBe(t.offers.length)
    }
  })

  it('says at most two short sentences at a time and asks at most one thing', () => {
    const rng = createRng(9)
    for (const { u } of TALKS) {
      for (const turn of [greet(u.lang), ...remarks(u), ...converse(u, rng).turns]) {
        // What stands in quotes was written by somebody else.
        const say = easy(turn.say).replace(/“[^”]*”|« [^»]* »/g, 'x')
        const sentences = say.split(/(?<=[.?])\s+/)
        expect(sentences.length, turn.say).toBeLessThanOrEqual(2)
        expect(say.match(/\?/g)?.length ?? 0, turn.say).toBeLessThanOrEqual(1)
        for (const sentence of sentences) expect(sentence.match(/\p{L}+/gu)?.length ?? 0, sentence).toBeLessThanOrEqual(20)
      }
    }
  })

  it('answers in the language of whoever writes', () => {
    const rng = createRng(10)
    const english = new Set<string>()
    const french = new Set<string>()
    for (const { u } of TALKS) {
      for (const turn of [greet(u.lang), ...remarks(u), ...converse(u, rng).turns]) (u.lang === 'en' ? english : french).add(easy(turn.say).replace(/“[^”]*”|« [^»]* »/g, ''))
    }
    expect([...english].filter((say) => french.has(say))).toEqual([])
    for (const say of english) expect(say, say).toMatch(/\b(the|is|this|it|your|of|not|for|as|on|or|a|in)\b/i)
    for (const say of french) expect(say, say).toMatch(/(?<!\p{L})(le|la|les|une?|ce|cette|votre|pas|des?|du|est|vous|par|ou|pour)(?!\p{L})/iu)
  })

  it('gives every offer a reason, and a task where the text has one', () => {
    const [turn] = [ask(understand('Baker. You weigh every ingredient to the gram. You show the apprentice how to shape the loaves.'), NOTHING_SETTLED)]
    expect(turn.kind).toBe('skills')
    if (turn.kind !== 'skills') return
    expect(turn.offers.map((o) => [o.facet, o.task])).toEqual([
      ['precision', 'You weigh every ingredient to the gram.'],
      ['support', 'You show the apprentice how to shape the loaves.'],
    ])
    for (const offer of turn.offers) expect(offer.because).toMatch(/^“.+” .+ “.+”\.$/)
  })

  it('says of a bare title that it is only a title, and where the picture comes from', () => {
    const turn = ask(understand('Infirmière'), NOTHING_SETTLED)
    expect(turn.kind).toBe('skills')
    if (turn.kind !== 'skills') return
    expect(turn.say).toMatch(/^D’après le seul intitulé/)
    for (const offer of turn.offers) {
      expect(easy(offer.because)).toMatch(/^Ressort souvent pour « Infirmier \/ infirmière »\. Source : .+\.$/)
      expect(offer.task).toBeNull()
    }
  })

  it('offers the eight directions when it finds nothing at all', () => {
    for (const [text, lang] of [['Hello there', 'en'], ['Bonjour', 'fr'], ['', 'fr']] as const) {
      const turn = ask(understand(text, lang), NOTHING_SETTLED)
      expect(turn.kind).toBe('directions')
      if (turn.kind !== 'directions') return
      expect(turn.directions.map((d) => d.domain)).toEqual([...DOMAIN_IDS])
      expect(turn.directions.map((d) => d.say)).toEqual(DOMAIN_IDS.map((id) => DIRECTIONS[id][lang]))
    }
    // Every direction leads somewhere.
    for (const id of DOMAIN_IDS) {
      const list = skillsIn(id, 'en', 'Mends the nets.')
      expect(list.kind === 'skills' && list.offers.length, id).toBeGreaterThan(0)
      if (list.kind === 'skills') for (const offer of list.offers) expect(offer.task).toBe('Mends the nets.')
    }
  })

  it('asks about a sentence it could not read, as long as the picture is not clear', () => {
    const u = understand('Caretaker for a school.\nThe lift has its moods, and so has the front door.')
    expect(u.facets).toEqual([])
    expect(u.unplaced.map((x) => x.sentence)).toEqual(['The lift has its moods, and so has the front door.'])
    const clear = { ...NOTHING_SETTLED, needs: (['precision', 'briefing', 'sharing'] as const).map((id) => ({ facet: id, task: 'x', reason: null })) }
    expect(ask(u, { ...clear, seen: FACETS.map((f) => f.id) }).kind).toBe('done')
    const asked = ask(u, NOTHING_SETTLED)
    expect(asked).toMatchObject({ kind: 'meaning', about: 'The lift has its moods, and so has the front door.' })
    // Passed over once, it does not come back.
    expect(ask(u, tick(NOTHING_SETTLED, asked, []))).toMatchObject({ kind: 'directions', about: null })
  })

  it('first says what nobody may ask for, and nothing twice when more is written', () => {
    const first = understand('Waiter under 30 for our terrace. French at level C1.')
    const [answer, ...others] = remarks(first)
    expect(answer).toMatchObject({ kind: 'remark', about: 'Waiter under 30' })
    expect(others.map((t) => t.say)).toEqual(['No quest checks “French at level C1”. Put it on the list for the first day.'])
    const more = understand('Waiter under 30 for our terrace. French at level C1. You explain the menu in plain words. A driving licence is required.')
    expect(remarks(more, first).map((t) => t.say)).toEqual(['No quest checks “driving licence”. Put it on the list for the first day.'])
    expect(remarks(more, more)).toEqual([])
    // A second wish about age is answered, too, and only its own words are quoted.
    const again = understand('Waiter under 30 for our terrace. French at level C1. Somebody young and quick.')
    expect(remarks(again, first)).toMatchObject([{ kind: 'remark', about: 'young' }])
  })

  it('begins with a day that reads alike in both languages', () => {
    const seen = new Set<string>()
    for (let jobs = 0; jobs < 6; jobs++) {
      const [en, fr] = LANGS.map((lang) => greet(lang, jobs))
      if (en?.kind !== 'greeting' || fr?.kind !== 'greeting') throw new Error('no greeting')
      seen.add(en.example)
      expect(en.example.split(/(?<=\.) /)).toHaveLength(3)
      expect(fr.example.split(/(?<=\.) /)).toHaveLength(3)
      const [english, french] = [understand(en.example), understand(fr.example)]
      expect(english.lang).toBe('en')
      expect(french.lang).toBe('fr')
      expect(skillsOf(english).sort()).toEqual(skillsOf(french).sort())
      expect(skillsOf(english).length).toBeGreaterThanOrEqual(3)
      expect([...english.declined, ...french.declined, ...english.unplaced, ...french.unplaced]).toEqual([])
    }
    expect(seen.size).toBe(3)
  })
})

/* ───────── wording ───────── */

describe('what the platform says itself', () => {
  const inside = (value: unknown): Text[] => {
    if (typeof value !== 'object' || value === null) return []
    if ('en' in value && 'fr' in value && typeof value.en === 'string' && typeof value.fr === 'string') return [{ en: value.en, fr: value.fr }]
    return Object.values(value).flatMap(inside)
  }
  /** Tables hold patterns beside their texts. Only the texts are ever read by anybody. */
  const WRITTEN: Text[] = [
    ...AMBIGUOUS.flatMap(({ question, choices }) => [question, ...choices.map((c) => c.text)]),
    ...NOBODY_MAY_ASK.map((r) => r.answer),
    ...NO_QUEST_SHOWS.flatMap((r) => [r.answer, ...(r.topic ? [r.topic] : [])]),
    ...inside(DIRECTIONS),
  ]
  const turnsIn = (lang: Lang): string[] => {
    const rng = createRng(11)
    const texts = TALKS.map(({ u }) => u).filter((u) => u.lang === lang)
    const turns = texts.flatMap((u) => [...remarks(u), ...converse(u, rng).turns])
    // Quoted words belong to whoever wrote them, and so do the tasks.
    return [...new Set([greet(lang), greet(lang, 1), greet(lang, 2)].flatMap((t) => (t.kind === 'greeting' ? [t.say, t.example] : [])).concat(turns.flatMap(spoken)).map((s) => easy(s).replace(/“[^”]*”/g, '“x”').replace(/« [^»]* »/g, '« x »')))]
  }
  const ENGLISH = [...WRITTEN.map((t) => t.en), ...turnsIn('en')]
  const FRENCH = [...WRITTEN.map((t) => t.fr), ...turnsIn('fr')]

  it('stands in both languages', () => {
    expect(WRITTEN.length).toBeGreaterThan(60)
    for (const { en, fr } of WRITTEN) {
      expect(en.trim(), fr).not.toBe('')
      expect(fr.trim(), en).not.toBe('')
      if (en.includes(' ')) expect(en).not.toBe(fr)
    }
  })

  it('never uses a word that judges a person or promises what nobody has shown', () => {
    const EN = /\b(emotion\w*|stress\w*|anxi\w*|frustrat\w*|moods?|calm\w*|composure|honest\w*|integrity|personalit\w*|potentials?|talent\w*|culture fit|fit score|match\w*|rank\w*|top candidate|intelligen\w*|IQ|resilien\w*|agil\w*|weak\w*|poor\w*|fail\w*|cheat\w*|suspicious\w*|scientifically validated|unbiased|predict\w*)\b/i
    // The definitions of the skills belong to the taxonomy, which has checks of its own.
    const defined = new Set(FACETS.flatMap((f) => [f.definition.en, f.definition.fr].map(easy)))
    const FR = /(?<!\p{L})(émotion\p{L}*|stress\p{L}*|anxi\p{L}*|frustr\p{L}*|humeurs?|calmes?|sang-froid|honnête\p{L}*|intégrité|personnalités?|potentiels?|talent\p{L}*|compatibilité culturelle|classements?|meilleur candidat|intelligen\p{L}*|QI|résilien\p{L}*|agil\p{L}*|faibles?|faiblesse\p{L}*|échecs?|échou\p{L}*|trich\p{L}*|suspect\p{L}*|scientifiquement|sans biais|prédi\p{L}*)(?!\p{L})/iu
    for (const words of ENGLISH) if (!defined.has(words)) expect(EN.exec(words)?.[0] ?? null, words).toBeNull()
    for (const words of FRENCH) if (!defined.has(words)) expect(FR.exec(words)?.[0] ?? null, words).toBeNull()
  })

  it('sounds like a colleague and not like a machine that is happy to help', () => {
    for (const words of ENGLISH) expect(words, words).not.toMatch(/\b(happy to|glad to|great|awesome|sure thing|of course|sorry|unfortunately|please|let me|I|I’m)\b/)
    for (const words of FRENCH) expect(words, words).not.toMatch(/(?<!\p{L})(ravie?|heureux de|super|bien sûr|désolée?|malheureusement|s’il vous plaît|je|tu|ton|tes|parfait)(?!\p{L})/iu)
  })

  it('is typed the way each language wants it', () => {
    for (const words of [...ENGLISH, ...FRENCH]) expect(words, words).not.toMatch(/['"!—]|\u00a0|\u202f| {2}|\.\.\.|^ | $/)
    for (const words of FRENCH) expect(words, words).not.toMatch(/[^ ][;:?»%](?!\d)|«[^ ]|[“”]/)
    for (const words of ENGLISH) expect(words, words).not.toMatch(/ [;:?%]|[«»]/)
  })
})

/* ───────── time ───────── */

describe('the time it takes', () => {
  it('stays under twenty milliseconds for any text', () => {
    for (const { id, text } of [...TRIED].sort((a, b) => b.text.length - a.text.length).slice(0, 12)) {
      // Work done, not time passed: the machine may be busy with other things.
      const work = Array.from({ length: 5 }, () => {
        const from = process.cpuUsage()
        understand(text)
        return process.cpuUsage(from).user / 1000
      })
      expect(Math.min(...work), id).toBeLessThan(20)
    }
  })
})

describe('an answer', () => {
  const turn: Turn = { kind: 'skills', say: '', offers: (['precision', 'cause', 'vigilance'] as const).map((id) => ({ facet: id, name: '', because: '', task: id === 'cause' ? 'Finds out why the lift stops.' : null })) }

  it('keeps what was ticked, with its sentence, and remembers what was not', () => {
    const settled = tick(NOTHING_SETTLED, turn, ['cause', 'vigilance'])
    expect(settled.needs).toEqual([
      { facet: 'cause', task: 'Finds out why the lift stops.', reason: null },
      { facet: 'vigilance', task: null, reason: null },
    ])
    expect(settled.seen).toEqual(['precision', 'cause', 'vigilance'])
    // Nothing that was not on the list gets in.
    expect(tick(NOTHING_SETTLED, turn, ['leading'])).toEqual({ ...settled, needs: [] })
  })

  it('never puts one skill on the list twice, nor two that no quest can tell apart', () => {
    const settled = tick(NOTHING_SETTLED, turn, ['precision', 'cause'])
    const again = tick(settled, { kind: 'meaning', say: '', about: 'the boiler', offers: (['systems', 'precision'] as const).map((id) => ({ facet: id, name: '', because: '', task: 'Minds the boiler.' })) }, ['systems', 'precision'])
    expect(again.needs).toEqual([
      { facet: 'precision', task: 'Minds the boiler.', reason: null },
      { facet: 'cause', task: 'Finds out why the lift stops.', reason: null },
    ])
    expect(again.meant).toEqual(['the boiler'])
  })

  it('writes a task and a reason where they belong, and takes no blank line for an answer', () => {
    const settled = tick(NOTHING_SETTLED, turn, ['vigilance', 'precision'])
    const task: Turn = { kind: 'task', say: '', facet: 'vigilance' }
    const reason: Turn = { kind: 'reason', say: '', facet: 'vigilance' }
    expect(write(settled, task, '   ')).toEqual(settled)
    expect(write(write(settled, task, ' Watches the pool. '), reason, 'Four hours at a time.').needs.find((n) => n.facet === 'vigilance')).toEqual({ facet: 'vigilance', task: 'Watches the pool.', reason: 'Four hours at a time.' })
  })

  it('takes off the list what can wait for the interview, and does not ask about it again', () => {
    const settled = tick(NOTHING_SETTLED, turn, ['precision', 'cause', 'vigilance'])
    const fewer = tick(settled, { ...turn, kind: 'too-many' }, ['cause'])
    expect(fewer.needs.map((n) => n.facet)).toEqual(['precision', 'vigilance'])
    expect(fewer.seen).toContain('cause')
  })
})
