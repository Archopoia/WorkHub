import type { Lang } from '@/i18n/text'

/**
 * Typing errors of one letter, in long words only. A short word with one letter changed is usually
 * another word, and a wrong guess would put words into somebody's mouth.
 */
export const LONG_ENOUGH = 7

/**
 * Long words that briefs are full of, without accents. Only slips of these are mended. Anything
 * else that looks odd is left as it stands: "premise" is no "precise", and a "convict" convinces
 * nobody.
 */
const OFTEN: Record<Lang, string> = {
  en: `
    accountable accuracy accurate accurately achievement adaptability adaptable adaptation ambition ambitious analytical anticipate approachable articulate attention attentive autonomous autonomy
    certificate challenge challenging collaborate collaborating collaboration collaborative colleague communicate communication communicator compassionate complaint compliance
    concentrate concentration confident confidential confidentiality conflict conscientious considerate consistent convincing cooperate cooperation cooperative coordinate coordination courteous
    creative creativity critical curiosity customer deadline decision decisive delegate dependable detailed determination determined diagnose diagnosis diagnostic diploma diplomacy diplomatic disability
    discipline discreet discretion emergency empathetic empathy emotional energetic english enthusiasm enthusiastic excellent experience experienced explain flexibility flexible friendly
    guidance helpful honesty imagination imaginative improvise independence independent independently influence initiative innovative inspire instructions integrity interpersonal interruption
    investigate judgement knowledge language leadership licence logical management manager mediation methodical meticulous motivate motivated motivation multitasking nationality negotiate negotiating negotiation negotiator
    optimistic organisation organisational organise organised organization organizational organized patience perseverance persistence persistent persuade persuasive planning pragmatic presentation pressure priorities prioritise prioritising prioritize priority
    proactive problem procedure professional professionalism punctual punctuality qualification qualified reassure relationship reliability reliable resilience resilient resourceful responsibility responsible responsive rigorous
    schedule sensitive sensitivity service software solution stakeholder standards strengths summarise supervise supervision supervisor supportive teamwork thorough timekeeping tolerance training troubleshoot troubleshooting trustworthy
    uncertainty understand understanding versatile versatility vigilance vigilant willingness
  `,
  fr: `
    accompagner accompagnement accueillant accueillir acharnement adaptabilite adaptation ambitieuse ambitieux analyser analytique anticipation anticiper apprendre apprentissage argumenter assiduite attention attentif attentive
    autonome autonomie bienveillance bienveillant bienveillante capacite certificat chaleureuse chaleureux clientele collaborateur collaboration collaborer collegue communicant communication communiquer competence complexe comprendre
    concentration confidentialite confiance connaissance consciencieuse consciencieux conseiller consigne convaincant convaincante convaincre cooperation coordination coordonner courtois creatif creative creativite curieuse curieux curiosite
    debrouillard debrouillarde debrouillardise debrouiller decision deleguer determination determine diagnostic diagnostiquer difficile difficulte diplomate diplomatie diplome discernement disciplinee discretion disponible dynamique dynamisme
    empathie empathique encadrement encadrer endurance energique enthousiasme enthousiaste entraide entreprenant equipement excellent exigeant exigeante exigence experience expliquer fiabilite flexibilite flexible formation francais
    hierarchiser honnete honnetete imagination improvisation improviser impliquer imprevus independance independant independante informatique initiative innovant innovation integrite interlocuteur inventaire investigation leadership logiciel logique
    maitrise maitriser management manager mediation methode methodique meticuleuse meticuleux minutie minutieuse minutieux motivation motivee nationalite negociateur negociation negocier objectif obligatoire observation organisation organise organisee organiser organisationnel orthographe
    patience pedagogie pedagogique pedagogue perseverance perseverant perseverante persuasif planification planifier planning polyvalence polyvalent polyvalente ponctualite ponctuel ponctuelle pragmatique precision precise pression prioriser priorite probleme procedure professionnel professionnalisme
    qualite reactif reactivite reclamation rediger redaction redactionnel relationnel relationnelle resilience resilient resolution resoudre respecter respect responsabilite responsable rigoureuse rigoureux rigueur securite serieuse serieux serviable service sociable soigneuse soigneux solidarite solution soutenir
    stagiaire supervision surveillance surveiller synthese synthetiser synthetique tenacite tolerance travail travailler travailleur transmettre urgence utilisateur vigilance vigilant volontaire volonte
  `,
}

/** Real words that lie one letter away from a word above. They mean what they say. */
const REAL = new Set(
  (
    'college colleges consigned derailed detained emergence entourage francis francois meditation meditations panning planking premise premises qualifier qualifiers reactivate reduction reductions revolution revolutions supervisory derision conseille conseillee conseilles conseillez serieuses superviser solitaire solitaires souvenir souvenirs ' +
    'convaincu convaincue convaincues dependance dependances dependante dependantes ecoules influente influentes franchis licencie licencies nationalise nationaliste nationalistes obligataire obligataires ponctue ponctuee ponctuees ponctues precite precites recoudre serveuse serveuses volante volantes'
  ).split(' '),
)

/** Whether two words differ by one slip of the hand: a letter too many, one too few, a wrong one, or two swapped. */
export function oneSlipApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const rest = (word: string, from: number): string => word.slice(from)
  if (a.length > b.length) return rest(a, i + 1) === rest(b, i)
  if (a.length < b.length) return rest(a, i) === rest(b, i + 1)
  return rest(a, i + 1) === rest(b, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, i + 2) === rest(b, i + 2))
}

const shorter = (word: string): string[] => Array.from(word, (_, i) => word.slice(0, i) + word.slice(i + 1))

/** Finds, among known words, the one that somebody meant to type. */
export function speller(known: Iterable<string>): (word: string) => string | null {
  // Two words one slip apart always share a form with one letter less, or one is the other with a letter less.
  const byForm = new Map<string, string[]>()
  const file = (form: string, word: string): void => {
    const drawer = byForm.get(form)
    if (drawer) drawer.push(word)
    else byForm.set(form, [word])
  }
  for (const word of new Set(known)) {
    if (word.length < LONG_ENOUGH - 1) continue
    file(word, word)
    for (const form of shorter(word)) file(form, word)
  }
  return (word) => {
    for (const form of [word, ...shorter(word)]) {
      // The first letter is almost never the one that slips.
      const meant = byForm.get(form)?.find((k) => k[0] === word[0] && oneSlipApart(word, k))
      if (meant !== undefined) return meant
    }
    return null
  }
}

const meant = speller(Object.values(OFTEN).flatMap((words) => words.split(/\s+/)))

/** The word somebody meant to type, or null when it is no slip that can be mended safely. Takes a folded word. */
export function mended(form: string): string | null {
  if (form.length < LONG_ENOUGH || /\d/.test(form) || REAL.has(form)) return null
  return meant(form) ?? (form.endsWith('s') ? meant(form.slice(0, -1)) : null)
}
