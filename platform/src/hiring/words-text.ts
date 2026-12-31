import type { Lang } from '@/i18n/text'

/**
 * Turns what somebody typed into words, clauses and sentences that never lose their place in the
 * text. Everything the reader says about a word can therefore point at the very letters it means.
 */

/** One word of a text, under the forms by which the tables know it. */
export interface Word {
  /** Lower case, without accents. */
  form: string
  /** The family it belongs to, read as English and as French: solves, solved and solving share one. */
  family: Record<Lang, string>
  /** Place in the text. */
  start: number
  end: number
  /** Written with a capital first. */
  large: boolean
  accented: boolean
  /** A comma or a bracket stands just before it. */
  breaks: boolean
}

export interface Stretch {
  start: number
  end: number
  text: string
}

export interface Clause extends Stretch {
  words: Word[]
}

const PLAIN: Record<string, string> = { œ: 'oe', æ: 'ae', ß: 'ss', '’': "'", '‘': "'", ʼ: "'", '`': "'", '–': '-', '—': '-', '‑': '-' }

/** Lower case, no accents, one kind of apostrophe and of dash: "Étudié" and "ETUDIE" become the same. */
export function fold(text: string): string {
  let out = ''
  for (const c of text.toLowerCase()) out += PLAIN[c] ?? c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return out
}

/** English word families. Deliberately light: both the tables and the texts go through it, so it only has to be the same for both. */
function englishRule(form: string): string {
  let w = form
  if (w.length <= 3) return w
  w = w.replace(/isation/, 'ization').replace(/is(e|es|ed|ing|er|ers)$/, 'iz$1').replace(/yz(e|es|ed|ing|er|ers)$/, 'ys$1').replace(/our(s?)$/, 'or$1')
  if (/(ss|us|is)$/.test(w)) return w
  if (/ies$/.test(w) && w.length > 4) w = `${w.slice(0, -3)}y`
  else if (/(?:(?:ch|sh|ss|z)es$|..xes$)/.test(w) && w.length > 4 && !/^.{1,3}zes$/.test(w)) w = w.slice(0, -2)
  else if (/s$/.test(w)) w = w.slice(0, -1)
  // "getting" lost nothing but its ending, "making" also lost an e.
  const undouble = (x: string): string => (/([bdgklmnprt])\1$/.test(x) && !/(ll|ss)$/.test(x) ? x.slice(0, -1) : /^[^aeiou]?[aeiouy][^aeiouwxy]$/.test(x) ? `${x}e` : x)
  if (/ing$/.test(w) && w.length > 5) w = undouble(w.slice(0, -3))
  else if (/ied$/.test(w) && w.length > 4) w = `${w.slice(0, -3)}y`
  else if (/ed$/.test(w) && w.length > 4) w = undouble(w.slice(0, -2))
  else if (/ly$/.test(w) && w.length > 5) w = w.slice(0, -2)
  if (/e$/.test(w) && w.length > 4) w = w.slice(0, -1)
  if (/i$/.test(w)) w = `${w.slice(0, -1)}y`
  return w
}

const FRENCH_ENDINGS = ['issons', 'issez', 'issent', 'issant', 'aient', 'erons', 'eront', 'erez', 'era', 'ait', 'ant', 'ent', 'ons', 'ez', 'er', 'ir', 'it', 'e', 'i']

/** French word families: feminine, plural and the common verb endings fall away. */
function frenchRule(form: string): string {
  let w = form
  if (w.length <= 3) return w
  if (/eaux$/.test(w)) return w.slice(0, -1)
  if (/[sx]$/.test(w) && !/(eux|oux|aux|ss)$/.test(w)) w = w.slice(0, -1)
  if (/aux$/.test(w)) w = `${w.slice(0, -3)}al`
  if (/(euses?|eux)$/.test(w)) return w.replace(/(euses?|eux)$/, 'eu')
  if (/(ive|if)$/.test(w) && w.length > 4) return w.replace(/(ive|if)$/, 'i')
  if (/ivite$/.test(w)) return w.replace(/ivite$/, 'i')
  if (/(iere|ier)$/.test(w) && w.length > 6) return w.replace(/(iere|ier)$/, 'i')
  if (/ement$/.test(w) && w.length > 8) w = w.slice(0, -5)
  if (/(ation|ition)$/.test(w) && w.length > 7) return w.slice(0, -5)
  if (/ees?$/.test(w)) w = w.replace(/ees?$/, 'e')
  // « produire, produit, produisez », then « apprendre, apprenez », « répondre », « transmettre ».
  if (/..ui(?:re|t|te|sez|sent|sons)$/.test(w)) return w.replace(/(?:re|t|te|sez|sent|sons)$/, '')
  if (/prenn?(?:ez|ent|ons|ne)$/.test(w)) return w.replace(/nn?(?:ez|ent|ons|ne)$/, 'nd')
  if (/(?:[nr]d|tt)re$/.test(w) && w.length > 5) w = w.slice(0, -2)
  for (const ending of FRENCH_ENDINGS) {
    if (w.endsWith(ending) && w.length - ending.length >= (ending.length > 1 ? 4 : 3)) {
      w = w.slice(0, -ending.length)
      break
    }
  }
  // "motivé" loses its accent and then looks like "active": both roads must end at the same family.
  if ((/(.)\1$/.test(w) || /iv$/.test(w)) && w.length > 4) return w.slice(0, -1)
  // « essuyer, essuie », « envoyez, envoie ».
  return /..[aou]y$/.test(w) ? `${w.slice(0, -1)}i` : w
}

/** Forms that no rule brings together: they follow the first word of their line. */
const IRREGULAR: Record<Lang, readonly string[]> = {
  en: [
    'child children', 'life lives', 'keep kept', 'hold held', 'lead led', 'run ran', 'tell told', 'make made', 'take took taken', 'give gave given', 'come came', 'know knew known',
    'teach taught', 'bring brought', 'sell sold', 'buy bought', 'write wrote written', 'speak spoke spoken', 'understand understood', 'deal dealt', 'meet met', 'lose lost',
    'break broke broken', 'say said', 'find found', 'see saw seen', 'catch caught', 'stand stood', 'stick stuck', 'win won', 'throw threw thrown', 'have has had', 'get got gotten',
    'choose chose chosen', 'feel felt', 'forget forgot forgotten', 'pay paid', 'send sent', 'spend spent', 'think thought', 'draw drew drawn', 'begin began begun', 'grow grew grown',
    'show shown', 'build built', 'seek sought', 'learn learnt', 'sit sat', 'fall fell fallen', 'rise rose risen', 'fight fought', 'use uses using', 'go goes went gone',
  ],
  fr: [
    'tenir tient tiens tiennent tienne tenez tenons tiendra tiendrez tenant', 'prendre prend prends prenez prenons prennent prenne prendra prendrez prenant', 'mettre met mets mettez mettons mettent mette mettra mettrez',
    'savoir sait sais savez savent saura saurez sache sachez', 'voir voit vois voyez voient verra verrez', 'dire dit dis dites disent dira direz dise', 'faire fait fais faites faisons font fera ferez feront fasse',
    'aller va vas allez vont ira irez', 'pouvoir peut peux pouvez peuvent pourra pourrez', 'vouloir veut veux voulez veulent', 'recevoir recoit recevez recoivent', 'connaitre connait connaissez connaissent',
    'suivre suit suivez suivent suivra suivrez', 'resoudre resout resolvez resolvent resolu', 'atteindre atteint atteinte atteignez atteignent', 'obtenir obtient obtenez obtiennent', 'prevenir previent previens previennent', 'maintenir maintient maintenez maintiennent',
    'conduire conduit conduisez conduisent', 'construire construit construisez construisent', 'servir sert servez servent', 'vendre vend vends vendez vendent vendra vendrez', 'attendre attend attends attendez attendent attendra', 'confondre confond confonds confondez confondent',
    'oeil yeux', 'travail travaux', 'falloir faut faudra fallait', 'payer paie paye paient payez payons', 'agir agit agis agissez agissent', 'finir finit finis finissez finissent',
    'ecrire ecrit ecris ecrits ecrite ecrites ecrivez ecrivent', 'decrire decrit decrivez decrivent', 'lire lit lisez lisent', 'convaincre convainc convainquez convainquent convaincant', 'battre bat battez battent',
    'joindre joint joignez joignent', 'rejoindre rejoint rejoignez rejoignent', 'craindre craint craignez craignent', 'soutenir soutient soutenez soutiennent soutien', 'retenir retient retenez retiennent',
    'intervenir intervient intervenez interviennent', 'devenir devient devenez deviennent', 'convenir convient conviennent', 'revenir revient revenez reviennent', 'venir vient venez viennent',
    'conclure conclut concluez concluent', 'croire croit croyez croient', 'jeter jette jetez jettent jetons', 'oser ose osez osent', 'poursuivre poursuit poursuivez poursuivent',
    'apercevoir apercoit apercevez apercoivent', 'percevoir percoit percevez percoivent', 'concevoir concoit concevez concoivent', 'acquerir acquiert acquerez acquierent',
  ],
}

/** French verbs too short for the rule about endings: it would cut « aide » but not « aider ». */
const SHORT_VERBS = 'aider aimer creer gerer jouer juger lever mener noter peser poser tirer trier viser'.split(' ')
const SHORT_VERB_ENDINGS = ['e', 'es', 'ez', 'ent', 'ons', 'ant', 'era', 'erez']

const exceptions = (lines: readonly string[], rule: (form: string) => string): ReadonlyMap<string, string> =>
  new Map(lines.flatMap((line) => line.split(' ').map((form, _, [first = form]): [string, string] => [form, rule(first)])))

const FAMILY_OF: Record<Lang, ReadonlyMap<string, string>> = {
  en: exceptions(IRREGULAR.en, englishRule),
  fr: exceptions([...IRREGULAR.fr, ...SHORT_VERBS.map((verb) => [verb, ...SHORT_VERB_ENDINGS.map((ending) => verb.slice(0, -2) + ending)].join(' '))], frenchRule),
}

/** The family of a folded word in one language. */
export function familyOf(form: string, language: Lang): string {
  return FAMILY_OF[language].get(form) ?? (language === 'fr' ? frenchRule(form) : englishRule(form))
}

// "organisé·e·s", "motivé(e)", "rigoureux/se", "vendeur/-euse", "chef·fe": the first form is enough.
const INCLUSIVE = /^(?:\/-|[·•∙⋅‧./-]|\()(?:e|s|es|se|ses|ve|ves|ne|nes|le|les|te|tes|fe|fes|euse|euses|rice|rices|trice|trices|ere|eres|iere|ieres|ive|ives|elle|elles|enne|ennes|esse)\)?(?:[·•∙⋅‧.](?:s|e|es))?\)?(?![a-z])/

/** The words of a text. `offset` is where the text begins inside a larger one. */
export function wordsOf(text: string, offset = 0): Word[] {
  const words: Word[] = []
  const word = /[\p{L}\p{N}]+(?:\+\d?)?|[+#&%€$]/gu
  let last = 0
  for (let m = word.exec(text); m; m = word.exec(text)) {
    const raw = m[0]
    const form = fold(raw)
    let end = m.index + raw.length
    if (form.length >= 4 || /[·•∙⋅‧(]/.test(text.charAt(end))) {
      const suffix = INCLUSIVE.exec(fold(text.slice(end, end + 9)))?.[0]
      // "motivé.e" is one word; in "arrive.Les" a sentence ends.
      const sentenceEnds = suffix !== undefined && /^\.(?:se|les?|es?|s)$/.test(suffix) && /^\s/.test(text.slice(end + 1, end + 2))
      if (suffix !== undefined && !sentenceEnds) {
        end += suffix.length
        word.lastIndex = end
      }
    }
    words.push({
      form,
      family: { en: familyOf(form, 'en'), fr: familyOf(form, 'fr') },
      start: offset + m.index,
      end: offset + end,
      large: /^\p{Lu}/u.test(raw),
      accented: /[àâçéèêëîïôœùûÿ]/i.test(raw),
      breaks: /[,()]/.test(text.slice(last, m.index)),
    })
    last = end
  }
  return words
}

// « Un bébé ne dit pas ce qu’il a. » ends there, so "a" and "y" are not among the letters that stand for a word.
const ABBREVIATION = /(?<!\p{L})(?:[b-xz]|ex|cf|min|max|approx|incl|env|resp|vs|no|nr|st|mr|mrs|dr)$/iu

/** Sentences and lines, without the bullets and blanks around them. */
export function sentencesOf(text: string): Stretch[] {
  const found: Stretch[] = []
  const add = (from: number, to: number): void => {
    let start = from
    let end = to
    while (start < end && /[\s•·●▪◦*\-–—➡✔✅►▶○■□,;]/.test(text.charAt(start))) start++
    while (end > start && /\s/.test(text.charAt(end - 1))) end--
    if (end > start) found.push({ start, end, text: text.slice(start, end) })
  }
  let from = 0
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i)
    const stops = c === '\n' || (/[.!?…]/.test(c) && /^[\s»”")\]]*(?:\s|$)/.test(text.slice(i + 1, i + 4)) && !(c === '.' && ABBREVIATION.test(text.slice(Math.max(0, i - 6), i))))
    if (!stops) continue
    add(from, c === '\n' ? i : i + 1)
    from = i + 1
  }
  add(from, text.length)
  return found
}

const BORDER = /[;:]|\s[-–—]\s|(?<!\p{L})(?:but|however|whereas|although|mais|en revanche|par contre|cependant|toutefois)(?!\p{L})/giu

/** Pieces of a sentence that stand for themselves. Commas do not cut: an idiom may span one. */
export function clausesOf(sentence: Stretch): Clause[] {
  const cuts = [0, ...Array.from(sentence.text.matchAll(BORDER), (m) => m.index), sentence.text.length]
  const clauses: Clause[] = []
  for (let i = 0; i + 1 < cuts.length; i++) {
    const from = cuts[i] ?? 0
    const to = cuts[i + 1] ?? from
    const text = sentence.text.slice(from, to)
    const words = wordsOf(text, sentence.start + from)
    if (words.length > 0) clauses.push({ words, text, start: sentence.start + from, end: sentence.start + to })
  }
  return clauses
}

const set = (words: string): ReadonlySet<string> => new Set(words.split(' '))

const SMALL: Record<Lang, ReadonlySet<string>> = {
  en: set('the a an and or of to in for with is are be you your we our who that this it as on at by from will not have has can must should their they no need able he she his her them what when how so if'),
  fr: set('le la les un une des du de et ou on en pour avec est sont etre vous votre vos nous notre nos qui que ce cette il elle au aux par sur dans ne pas avoir savoir doit sera son sa ses leur tu ton sans d l qu s c j n quand elles ils faut'),
}

/** A word that holds sentences together and says nothing about the work. */
export const isSmall = (form: string, language: Lang): boolean => SMALL[language].has(form)

/** Which of the two languages a stretch is written in, by its small words and accents. Null when nothing tells. */
export function languageOf(words: readonly Word[]): Lang | null {
  let en = 0
  let fr = 0
  for (const w of words) {
    if (SMALL.en.has(w.form) && !w.accented) en++
    if (SMALL.fr.has(w.form) || w.accented) fr++
  }
  return en === fr ? null : en > fr ? 'en' : 'fr'
}

// Small words of the neighbours: German, Italian, Spanish, Portuguese, Dutch.
const NEIGHBOURS = set(
  'und oder mit das dem den ein eine einen einer eines fur von vom zu zum zur ist sind sie wir ihr ihre unser unsere nicht auch bei im auf durch sowie werden haben suchen suche deine dein ' +
    'il gli lo di del della delle dei degli alla nel nella che con una sono siamo anche piu ed dal cerchiamo cerco ' +
    'el los las y para su sus como somos buscamos busco eres ' +
    'os da das em na nas com uma um ao voce nossa nosso procuramos ' +
    'het een voor wij je jij zijn aan te naar bij niet ook onze jouw wat dat zoeken',
)
const SHARED = set('de la en un que nos tu no a as is in we of will on par s c d l n j il as es')

function voices(text: string): { ours: number; theirs: number } {
  let en = 0
  let fr = 0
  let theirs = 0
  let names = 0
  for (const raw of text.match(/\p{L}+/gu) ?? []) {
    const form = fold(raw)
    // "Müller" and "Zürich" stand in English adverts too. A capital word alone makes no other language.
    if (/^\p{Lu}\p{Ll}*[äöüñáíóúìòãõ]/u.test(raw)) names++
    else if (/[äöüßñáíóúìòãõ]/i.test(raw) || (NEIGHBOURS.has(form) && !SHARED.has(form))) theirs++
    else if (!SHARED.has(form)) {
      if (SMALL.en.has(form)) en++
      if (SMALL.fr.has(form)) fr++
    }
  }
  return { ours: Math.max(en, fr), theirs: theirs > 0 ? theirs + names : 0 }
}

/** Sentences in neither English nor French. They are named and left unread; guessing at them would be worse. */
export function foreignSentences(sentences: readonly Stretch[]): Stretch[] {
  const all = voices(sentences.map((s) => s.text).join('\n'))
  const mostly = all.theirs >= 2 && all.theirs > all.ours
  return sentences.filter((s) => {
    const v = voices(s.text)
    return mostly ? !(v.ours >= 2 && v.ours > v.theirs) : v.theirs >= 2 && v.theirs > v.ours
  })
}
