import { fold, type Stretch } from '@/hiring/words-text'

/**
 * An advert speaks of the company as much as of the person. "We are a curious, ambitious place"
 * asks nothing of anybody. This tells the two apart: by headings, and sentence by sentence.
 */

/** What a heading says about the lines below it. */
export type Part = 'person' | 'tasks' | 'wish' | 'company'

const HEADINGS: ReadonlyArray<{ part: Part; heading: RegExp }> = [
  {
    part: 'company',
    heading:
      /^(?:what (?:we|you)(?:'ll| will)? (?:offer|get)|benefits|perks|why (?:join|work|choose|us)|about (?!you|your|(?:the|this) (?:role|job|position|work|candidate|person))(?:us|the [a-z]+|[a-z]+$)|our (?:values|culture|offer|benefits|commitment|story|mission|promise)|company (?:description|profile)|who we are|(?:here's )?what's in it|we (?:can )?offer|equal opportunit|diversity|additional information|the (?:recruitment|hiring|application) process|how to apply|closing date|start date|next steps|(?:apply|contact|salary|pay|location|hours)\s*(?::|$))/,
  },
  {
    part: 'company',
    heading:
      /^(?:ce que (?:nous|on) (?:vous |t.)?(?:offr|propos)|(?:les |vos |nos )?avantages|pourquoi (?:nous|rejoindre|travailler)|a propos|qui (?:sommes|est)|(?:notre|l') ?(?:entreprise|culture|groupe|promesse|engagement|histoire|offre|societe|etablissement|association)|nos (?:valeurs|engagements|prestations)|nous (?:vous )?(?:offrons|proposons)|on (?:t'|vous )offre|informations? (?:complementaires|supplementaires|pratiques)|processus de recrutement|egalite des chances|description de l.entreprise|pour postuler|presentation de (?:l|la societe)|(?:remuneration|salaire|diversite|contact|candidature|postuler|conditions|lieu|date|horaires|(?:le )?contexte)\s*(?::|$))/,
  },
  { part: 'wish', heading: /^(?:nice to have|bonus|preferred|desirable|good to have|pluses|(?:would be )?a plus|optional|advantages?|ideally|it would be great)/ },
  { part: 'wish', heading: /^(?:les? (?:petits? )?plus|un plus|(?:vos |les )?atouts?|souhait|serait un plus|appreci|idealement|en bonus|bonus)/ },
  { part: 'person', heading: /^(?:must have|essential|requirements|required|minimum qualifications|what you need|you must|(?:your |the )?(?:ideal )?(?:profile|candidate)|about you|who you are|qualifications|skills|what you bring|you (?:are|bring|have)|what we(?:'re| are) looking for|who we(?:'re| are) looking for|competenc)/ },
  { part: 'person', heading: /^(?:indispensable|requis|exige|prerequis|imperatif|(?:votre |le |ton )?profil|qui etes|vos (?:qualites|competences)|ce que nous (?:recherchons|attendons)|competences|connaissances|qualites|savoir.?etre|vous (?:etes|avez|apportez)|nous (?:cherchons|recherchons|attendons)|on cherche)/ },
  { part: 'tasks', heading: /^(?:your (?:role|mission|tasks|responsibilities|job|day)|(?:main |key )?(?:tasks|duties|responsibilities)|the (?:role|job|work|position)|what you(?:'ll| will)? (?:do|be doing)|job description|role)/ },
  { part: 'tasks', heading: /^(?:(?:vos |les |tes )?(?:missions?|taches?|activites|responsabilites)|le poste|votre (?:role|mission|quotidien|poste)|cahier des charges|description du poste|descriptif|au quotidien|ce que vous (?:ferez|faites))/ },
]

// These also begin ordinary sentences: "You are reliable" asks for something, "You are:" opens a list.
const ALSO_A_SENTENCE = /^(?:you|vous|nous (?:cherchons|recherchons|attendons)|on cherche|skills|competenc|connaissances|qualites|qualifications|required|requis|exige|essential|indispensable|souhait|appreci|preferred|optional|ideally|idealement|bonus|advantages?|role|activites|missions?|taches?)/

/** The part of an advert that a heading opens, or null for an ordinary line. */
export function headingOf(line: string): Part | null {
  const folded = fold(line).replace(/^[^a-z]+/, '')
  const heading = folded.split(':')[0]?.trim() ?? ''
  const words = heading.split(/\s+/).length
  const marked = /[:?]/.test(folded)
  if (words > 9 || (!marked && /[.]$/.test(line))) return null
  if (ALSO_A_SENTENCE.test(heading) && words > 3 && !marked) return null
  return HEADINGS.find((h) => h.heading.test(folded))?.part ?? null
}

/** Words for an organisation. */
const ORG = "company|business|firm|start-?up|agency|consultancy|charity|foundation|organi[sz]ation|group|brand|studio|entreprise|societe|pme|groupe|agence|cabinet|association|fondation|etablissement|marque|maison"
/** Places of work. Jobs are named after them, too: "hotel receptionist", "team leader". */
const HOUSE = 'hotel|school|restaurant|clinic|museum|bank|bakery|shop|hospital|theatre|team|office|ecole|musee|clinique|banque|boulangerie|hopital|equipe|bureau|magasin'
const STATES = 'is|are|has|have|was|were|believes?|stands?|offers?|invests?|employs?|counts?|won|combines?|est|sont|a|ont|offre|propose|compte|emploie|mise|cultive|defend|croit|place|reunit|regroupe|accompagne|developpe|existe|appartient'
const OPENING = '(?:(?:since|for|depuis|en) (?:plus de |more than )?\\d+(?: ans| years)?,? |(?:based|located|situe\\w*|base\\w*|installe\\w*)? ?(?:au co?eu?r|in the heart) [^,]{2,40}, ?)?'

/** How a sentence begins that only speaks of the company. */
const ABOUT_ITSELF: readonly RegExp[] = [
  /^(?:we are|we're|nous sommes|on est|we've been|nous existons)\b/,
  /^(?:we|nous|on) (?:believe|offer|invest|foster|promote|encourage|croyons|cultivons|encourageons|offrons|proposons|investissons|misons|favorisons)\b/,
  new RegExp(`^${OPENING}(?:our|notre|nos|the|la|le|l') ?(?:[\\w'-]+ ){0,2}(?:${ORG}|${HOUSE})(?<name>(?: [\\w'.&-]+){0,3}?),? (?:${STATES})\\b(?! on\\b| sur\\b)`),
  new RegExp(`^(?:[\\w'-]+ )?(?:${ORG})\\b[ ,]+(?:familiale?|founded|based|with|in|of \\d|creative?|dynamique|innovante?|jeune|ambitieuse?|leader|speciali|fondee?|basee?|situee?|implantee?|de \\d|depuis|since|en pleine|au co|active?|reconnue?)`),
  /^(?:[\w-]+ )?leader (?:in|of|europeen|mondial|francais|suisse|national|du|de|des|dans|sur|incontest)/,
  new RegExp(`^(?:our|notre|nos) (?:mission|vision|culture|values|valeurs|ambition|story|histoire|promise|promesse|success|succes) (?:${STATES})\\b`),
  /^(?:founded|based|established|created|fondee?s?|basee?s?|situee?s?|implantee?s?|creee?s?) (?:in|at|en|a|au|par|by|dans)\b/,
  // A house is born in a year, a person in a country.
  /^nee?s? (?:en|a|au|dans)\b.*\b\d{4}\b/,
]

/** Joining the company is an offer. What comes after it can be work: "You will join a team of five and plan the rota". */
const JOINING = /^(?:(?:by )?joining (?:us|our)|join (?:us|our|an?)|if you (?:want|would like) to join|you(?: will|'ll)? (?:join|be joining|become part)|en (?:nous )?rejoignant|rejoign\w+|rejoins|integre[rz]?|(?:vous|tu) (?:rejoign\w+|rejoindr\w+|rejoins|integr\w+))\b/

/** Somebody is meant after all: the person who is wanted, or what that person does. */
const PERSON =
  /\b(?:look(?:ing)? for|need(?:s|ed)?|seek(?:s|ing)?|search(?:ing)? for|want(?:s|ed)?|hir(?:e|es|ing)|recruit(?:s|ing)?|(?<!\b(?:la|de|en|une|cette|d')\s?)(?:re)?cherch(?:e|ent|ons|ez)|recrut\w+|besoin|engag(?:e|eons|ent)|embauch\w+|souhait\w+|aimerai\w+|voudr\w+|somebody|someone|quelqu'une?|candidat\w+|must|has to|have to|should|doit|doivent|il faut|counts? on you|compt\w+ sur (?:vous|toi)|you (?!(?:an?|the|with|to|in|and|at|on|for|our|all|more|every\w*|get|receive|benefit|become|grow|find|join|(?:will|'ll|can) (?:join|be joining|be part|become|get|receive|benefit|find|enjoy|grow|have|expect))\b)[a-z]+|(?:vous|tu) (?:(?:vous|te|y|en|ne|les?|la) )?(?!benefici|profit|rejoi|integr|evolu|recev|trouve|decouvr|dispos|serez accompagn)[a-z]+(?:ez|es|ais|as)|elle|il)\b/

const PAUSE = /,| and | et | so | where | ou (?=vous|tu)/g
/** Where somebody begins to work after all: after "team … and", after « et » with a verb. */
const TO_WORK = new RegExp(`\\b(?:${ORG}|${HOUSE})\\b[^,]*?(?=,? (?:and|where) )|,? et (?=(?:vous |tu )?(?!decouvr|profit|benefici|evolu|trouv|grandi|partag|deven)[a-z]+(?:ez|eras)\\b)`)

/** Letter for letter as long as the text, so that places in one are places in the other. */
const aligned = (text: string): string => fold(text.replace(/œ/g, 'o').replace(/Œ/g, 'O').replace(/æ/g, 'a').replace(/ß/g, 's'))

/** How many letters of a sentence, from its beginning, only speak of the company. */
export function companyPart({ text }: Stretch): number {
  const line = aligned(text)
  if (line.length !== text.length) return 0
  const joining = JOINING.test(line)
  if (!joining && !ABOUT_ITSELF.some((beginning) => isName(beginning.exec(line), text))) return 0
  const person = PERSON.exec(line)
  if (person) return Math.max(0, ...Array.from(line.slice(0, person.index).matchAll(PAUSE), (pause) => pause.index))
  const work = joining ? TO_WORK.exec(line) : null
  return work ? work.index + work[0].length : text.length
}

/** "La société Dupont est …" and "Our company in Geneva is …" speak of a company, "The hotel receptionist is …" does not. */
function isName(found: RegExpExecArray | null, text: string): boolean {
  if (!found) return false
  const name = found.groups?.['name']
  if (!name) return true
  const from = found[0].lastIndexOf(name)
  const rest = text.slice(from, from + name.length)
  // Names follow in French, « la société Dupont ». In English they stand before, and what follows is a job.
  return /^ (?:of|in|from|de|du|des|à|au|en) |^ d['’]/i.test(rest) || (/^(?:la|le|l['’]|notre)/i.test(text) && /^ \p{Lu}/u.test(rest))
}

/** Hours, pay, place, papers and how to apply: the frame of a job, never a task in it. */
const FRAME: readonly RegExp[] = [
  /\b(?:salary|pay|paid|payments?|wages?|bonus|contract|permanent|temporary|fixed[- ]term|(?:full|part)[- ]time|working hours|hours a week|shifts? (?:from|of|start|pattern)|work in shifts|holidays?|parental leave|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|\d ?(?:am|pm)|start(?:ing)? date|appl(?:y|ications?)|cv|resume|interview|website|e-?mail|address|located|parking|canteen|supplied|provided|degree|diploma|licence|certificate|or older|by arrangement|report to|company car|interested|hear from you|write to us|send (?:us )?(?:your|the|a) (?:papers|letter|documents|details|references))\b/,
  /\b(?:salaire|remuneration|prime|contrat|cdi|cdd|poste (?:fixe|stable)|temps (?:plein|partiel)|horaires?|conges?|vacances|(?:lun|mar|mercre|jeu|vendre|same)di|dimanche|\d ?h\b|entree en fonction|a convenir|postul\w+|candidatures?|cv|dossiers? sans|votre dossier|entretien a lieu|site (?:web|internet)|courriel|e-?mail|adresse|situee?|basee? a|parking|cantine|fournie?s?|a disposition|diplome|permis|ans ou plus|vous dependez|voiture de fonction|ecrivez-nous|en savoir plus|envoyez(?:-nous)? (?:votre|vos|un|une|le))\b/,
  /\b\d{1,3} ?%/,
]

const WHO_WE_ARE = /\b(?:we are|we're|nous sommes|on est) (?:an?|une?|the|la|le|l')\b/

/** "We are looking for a cook for our canteen" names the job. With "who" or "to", it goes on to describe it. */
const SEEKING = /^(?:(?:for|pour|in|a|au|dans) [^,]{3,60}, )?(?:we|we're|we are|nous|on|our [\w ]{3,30}?|notre [\w ]{3,30}?) (?:currently |urgently )?(?:look|search|seek|need|want|hir|recruit|recherch|cherch|recrut|engag|embauch|avons besoin)\w* (?:for |d')?(?:(?:an?|another|some\w*|one|two|three|four|five|more|new|une?|des?|deux|trois|quatre|cinq|quelqu\w*)\b)(?!.*\b(?:who|that|to|able|capable|qui|pour (?!(?:le|la|les|l'|un|une|notre|nos|des)\b)|sachant|afin)\b)/

/** Whether a sentence sets the frame of a job, its hours, its pay or its papers, or says who the company is, rather than describing the work. */
export function setsTheFrame(sentence: Stretch): boolean {
  const line = fold(sentence.text)
  return FRAME.some((pattern) => pattern.test(line)) || WHO_WE_ARE.test(line) || SEEKING.test(line) || companyPart(sentence) > 0
}

const WELCOME =
  /regardless of|irrespective of|without (?:regard|distinction|discrimination)|equal opportunit|(?:we )?welcome (?:all )?applications?|applications? (?:from .{0,40})?(?:are|is) welcome|diversity (?:and|&) inclusion|reasonable adjustments?|make adjustments|sans distinction|quels? que soi|quelles? que soi|egalite des chances|competences egales|diversite et (?:l')?inclusion|ouverte?s? (?:a tou|aux personnes)|accessibles? aux personnes|toutes les candidatures/

/** A sentence that opens the job to everybody. The grounds it lists are the opposite of a wish. */
export function welcomesEverybody(sentence: Stretch): boolean {
  return WELCOME.test(fold(sentence.text))
}
