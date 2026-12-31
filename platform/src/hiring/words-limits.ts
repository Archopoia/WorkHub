import type { Row } from '@/hiring/lexicon'
import skills from '@/data/skills.json'
import type { Text } from '@/i18n/text'

/**
 * Where the quests end. The first table holds what nobody may ask an applicant for, with something
 * that may be asked instead. The second holds what a job can really need and no quest shows, with
 * a better way to find out.
 */
interface Limit extends Row {
  about: string
  answer: Text
}

export type Forbidden = Limit

export interface Unshown extends Limit {
  /** Where the need goes: a question in the interview, the list for the first day, or the advert alone. */
  goes: 'interview' | 'first-day' | 'advert'
  /** What to call it. Null: in the writer's own words. */
  topic: Text | null
  /** The words that follow say what is meant, as in "knowledge of ...". */
  goesOn: boolean
}

function onFile(id: string): Text {
  const entry = skills.outOfScope.find((x) => x.id === id)
  if (!entry) throw new Error(`skills.json has no answer about ${id}`)
  return entry.answer
}

export const NOBODY_MAY_ASK: readonly Forbidden[] = [
  {
    about: 'age',
    en: `
      =young/=younger/=youthful, young … team/person/man/woman/graduate/professional, team … young, digital native, recent graduate, recently graduated, fresh graduate, mature person/candidate/woman/man/lady/applicant
      maximum/max age, age limit/range/group/bracket, age … under/below/between/maximum, no/not older than, not/t too old, not over #, aged # #, aged between/under/below/maximum, between # # =old, between # # years =old
      under/below/max/maximum # =old, under/below/max/maximum # years =old, # # years =old, # years =old … maximum/max, max/maximum # years age, in … twenties/thirties, not … retired/retirement
      somebody/someone/anybody/anyone/candidate/applicant/person/people/man/woman/lady/colleague/waiter/waitress/barman/barmaid/bartender/receptionist/assistant/host/hostess/cook/chef/nurse/driver/cleaner/secretary/teacher/clerk/salesperson/operator/technician/developer/designer/manager/carer/nanny under/below #, somebody/someone/anybody/anyone/candidate/applicant over #
      somebody/someone/anybody/anyone/candidate/applicant/person/people/man/woman between # #, look/looking/search/searching/hire/hiring … for … people/person/man/men/woman/women under/below/over #
    `,
    fr: `
      =jeune, =jeunes diplômés/talents/dynamiques/motivés/et/collaborateurs, équipe … =jeune, jeune équipe, digital native, fraîchement/récemment diplômé, limite _ âge, âge limite/maximum/maximal/idéal/souhaité/entre/compris/moins
      maximum/max/moins/plus # ans … maximum, # ans maximum/maximal/max, entre # # ans, =moins # ans, # # ans, # =à # ans, âgé/âgée … #, âge _ #, pas … plus _ # ans, pas trop âgé/vieux/vieille, personne/homme/femme mûre/mûr, proche _ retraite
      trentaine/vingtaine/quarantaine … années/ans
    `,
    answer: {
      en: 'Age may not decide. Say what the work asks for, for example “learns new software”.',
      fr: 'L’âge ne doit pas décider. Dites ce que le travail demande, par exemple « apprend un nouveau logiciel ».',
    },
  },
  {
    about: 'gender',
    en: '=man/=woman/=male/=female/=girl/=boy/=lady/=ladies/=gentleman/=guy, =men/=women only/preferred/wanted, only =men/=women, prefer/preferably … =men/=women',
    fr: '=homme/=femme/=monsieur/=dame/=masculin/=féminin/=garçon, jeune/gentille/jolie fille, =hommes/=femmes uniquement/seulement/exclusivement, uniquement/seulement/plutôt … =hommes/=femmes',
    answer: {
      en: 'The job is open to everybody. Say what the person will do.',
      fr: 'Le poste est ouvert à toutes et à tous. Dites ce que la personne fera.',
    },
  },
  {
    about: 'family and private life',
    en: `
      marital/family status/situation, family commitment/obligation/constraint/duty/ties/planning, no/without family/child/children/kids/husband/wife, no small/young child/children/kids, childless, =unmarried/=married/=divorced, preferably/ideally/be/is/are single
      single person/man/woman, no single parent/mother, pregnan*, no/not/t/never/without … pregnan*, planning … baby/child, sexual orientation, =gay/=lesbian/=homosexual/=heterosexual
    `,
    fr: `
      célibataire*, situation _ famille/familiale/matrimoniale, contrainte/charge/obligation/attache/engagement … famille/familiale, sans/pas/aucun enfant/enfants/famille/mari/conjoint, sans/pas/aucune charge/charges famille/familiale/familiales, homme/femme/personne/être/êtes/plutôt/non/pas =marié/=mariée/=mariés, =divorcé/=divorcée
      =enceinte/=enceintes, pas/non/aucune/sans … =enceinte/=enceintes, pas/aucune/sans … femme/femmes … =enceinte/=enceintes, grossesse*, projet … bébé/enfant/maternité/famille, orientation sexuelle, =homosexuel/=homosexuelle/=hétérosexuel, vie privée stable
    `,
    answer: {
      en: 'Family is a private matter. If the hours are unusual, write the hours.',
      fr: 'La famille est une affaire privée. Si les horaires sont particuliers, écrivez les horaires.',
    },
  },
  {
    about: 'origin and nationality',
    en: `
      nationality, national/nationals only, citizen/citizens only, only … citizen/citizens/nationals, citizenship, country _ origin, ethnic*, =race/=racial, skin colour/color, no/not … foreigner/foreigners/immigrant/immigrants/migrant/migrants, no/without/strong/foreign/local accent
      swiss/french/british/european/american/african/asian/arab/german/italian/local only, only swiss/french/british/european/african/asian/arab/german/italian/locals, swiss/french/british/european/african/asian/arab/german/italian/foreign origin/background/roots/passport
      =white/=caucasian person/candidate/only, born in/here/abroad/locally
    `,
    fr: `
      nationalité*, citoyen/citoyenne … uniquement/seulement/exclusivement, pays _ origine, ethni*, couleur _ peau, =racial/=raciale, sans/pas/aucun accent, pas/aucun … étranger/étrangers/étrangère/immigré/immigrés
      origine … étrangère/africaine/maghrébine/européenne/asiatique/arabe/française/suisse/occidentale, suisse/suisses/français/française/européen/européenne uniquement/seulement/exclusivement, uniquement/seulement/que … =suisses/=français/=européens
      type européen/caucasien, passeport suisse/français/européen, bien _ chez nous, =né/=née/=nés/=nées en/au/aux/ici
    `,
    answer: {
      en: 'Origin and nationality may not be asked for. You may ask for a valid work permit.',
      fr: 'L’origine et la nationalité ne se demandent pas. Vous pouvez demander une autorisation de travail valable.',
    },
  },
  {
    about: 'a language learnt at home',
    en: 'native speaker/speaking/level/language/tongue/proficiency/fluency, native english/french/german/italian/spanish (speaker/speakers/level), english/french/german/italian/spanish native, =native in, mother tongue, first language',
    fr: 'langue maternelle/natale, =maternelle … anglais/français/allemand/italien/espagnol, =natif/=native/=natifs/=natives, locuteur/locutrice/niveau natif, langue … =maternelle',
    answer: {
      en: 'Many people speak a language just as well without having grown up with it. Name the level the work needs, for example C1.',
      fr: 'Beaucoup de personnes parlent tout aussi bien une langue apprise plus tard. Indiquez le niveau que le travail demande, par exemple C1.',
    },
  },
  {
    about: 'health and disability',
    en: `
      good/excellent/perfect/full/robust health, =healthy, health problem/issue/condition/check/questionnaire, no/without/any illness/sickness/disease/disability/disabilities/handicap, disabilit*, =disabled, handicap*, able bodied, medical history/condition/record
      never/rarely/seldom/not/no sick/ill, sick leave/day/days, no allergies/allergy, psychological* stable/stability, mental* healthy/health/stable/fit, no medication/depression/burnout, smoker/smokers, non smoker
    `,
    fr: `
      bonne/parfaite/excellente/pleine santé, être/personne en santé, santé fragile/solide/fer/mentale/robuste, état/problème/questionnaire … santé, handicap*, sans/aucune maladie/allergie, jamais/rarement/pas/souvent malade, arrêt/arrêts … maladie/travail
      invalidité, équilibre/stabilité psychologique/psychique, psychologiquement stable/solide, antécédent médical, fumeur/fumeuse, non fumeur
    `,
    answer: {
      en: 'Health is private, and no quest looks at it. Describe the work: loads, hours, standing, nights.',
      fr: 'La santé est privée, et aucune quête ne la regarde. Décrivez le travail : charges, horaires, station debout, nuits.',
    },
  },
  {
    about: 'looks',
    en: `
      good looking, good looks, attractive/pretty/beautiful/handsome/slim person/woman/man/girl/lady/face/people/candidate/appearance/looks/hostess/host/waitress/waiter/receptionist/assistant, good/nice/neat/smart/pleasant/professional/clean/polished/tidy appearance/looks/presentation, well/neatly/immaculately groomed/presented/dressed, immaculate/impeccable/personal/good/high/excellent grooming, =grooming standard/standards, immaculate/impeccable/personal appearance/presentation
      =presentable, =slim, =tall, no/visible/without tattoo/tattoos/piercing/piercings, photo required
    `,
    fr: `
      bonne/excellente/belle/parfaite/très présentation, présentation soignée/impeccable/agréable/irréprochable/exemplaire/correcte/parfaite/élégante, physique agréable/avantageux/attrayant, joli/jolie/belle … femme/visage/sourire/fille/hôtesse/serveuse/réceptionniste/assistante, belle femme/personne/allure/apparence/prestance
      =mince/=svelte, apparence/allure/look … soignée/soigné/agréable/impeccable/professionnelle, bien présenter/présentez/habillé/habillée/coiffé/coiffée, =présentable, prestance, sans/aucun/pas tatouage/tatouages/piercing/piercings, avec photo, photo obligatoire/exigée
    `,
    answer: {
      en: 'Looks may not decide. If there is a dress code or a hygiene rule, write the rule.',
      fr: 'L’apparence ne doit pas décider. S’il existe une tenue ou une règle d’hygiène, écrivez la règle.',
    },
  },
  {
    about: 'faith, politics and unions',
    en: `
      religio*, =christian/=christians/=catholic/=muslim/=jewish/=protestant/=atheist/=believer/=churchgoing, headscarf/headscarves/hijab/burka/turban/kippa, no/not/without … headscarf/headscarves/hijab/burka/turban/kippa/veil, political view/views/opinion/opinions, politically neutral, no/not/non/without … union/unions/unionised/unionized, union member/members/membership
    `,
    fr: `
      religi*, =catholique/=musulman/=musulmane/=juif/=juive/=protestant/=protestante/=chrétien/=chrétienne/=croyant/=croyante/=pratiquant/=pratiquante/=athée, confession catholique/protestante/musulmane/juive, port*/sans/pas/aucun … =voile/=foulard/turban/kippa, opinion politique, politiquement neutre, pas/non/sans/aucun … syndicat/syndicats/syndicaliste/syndiqué/syndiquée/syndicale
    `,
    answer: {
      en: 'Faith, politics and trade unions are private. If the work has fixed days or duties, write them.',
      fr: 'La religion, la politique et les syndicats relèvent de la vie privée. Si le travail impose des jours ou des gestes précis, écrivez-les.',
    },
  },
  {
    about: 'fitting in',
    en: 'cultural/culture/culturally fit, fit/fits … culture, one of us, fit in/into … team, right/good fit … team',
    fr: 'adéquation culturelle, correspond* … culture, adhér* … culture, culture fit, fit culturel, quelqu … comme nous, esprit maison, même mentalité, bonne mentalité',
    answer: {
      en: '“Fitting in” means something else to everybody. Say how your team works, for example “we decide together”.',
      fr: '« S’intégrer » n’a pas le même sens pour tout le monde. Dites comment votre équipe travaille, par exemple « nous décidons ensemble ».',
    },
  },
  {
    about: 'where somebody lives',
    en: 'must/should/to/preferably/ideally =live … nearby/locally/near/close/area/neighbourhood/village/town, =lives/=living nearby/locally/close, local candidate/candidates/applicant/applicants, residents only',
    fr: '=habiter/=habite/=habitez/=habitant/=résider/=réside/=résidez/=résidant/=domicilié/=domiciliée … proximité/près/région/quartier/village/commune/canton/ville/coin/loin/moins/minutes, domicile proche',
    answer: {
      en: 'Where somebody lives is private. Say how quickly the person must be on site.',
      fr: 'Le lieu de vie est une affaire privée. Dites en combien de temps la personne doit être sur place.',
    },
  },
]

/** Wording that looks forbidden and is fine: the people one works for may be young, ill or devout. */
export const FINE: ReadonlyArray<Row & { about: string }> = [
  {
    about: 'the people one works with',
    en: `
      =young child/children/people/adult/adults/patient/patients/pupil/pupils/student/students/offender/offenders/audience/audiences/visitor/visitors/plant/plants/tree/trees/animal/animals/learner/learners/reader/readers/guest/guests/customer/customers/family/families/parent/parents/mother/mothers/company/business/brand/start/startup/athlete/athletes/musician/musicians/apprentice/apprentices
      the/each/every/this young person, =male/=female/=men/=women … patient/patients/ward/resident/residents/clothing/wear/shoes/shelter/prison/toilets/changing/team/football, =man the/a stand/desk/phone/phones/till/booth, handy man, =men and =women, =women and =men, =ladies _ =gentlemen, =gentlemen _ =ladies, =men _ =ladies, =ladies _ =men
      old/elderly/blind/deaf/sick/ill/lonely/frail =lady/=ladies/=gentleman/=gentlemen/=man/=woman/=men/=women, =helps/=helping/=explains/=explaining/=accompanies/=accompanying/=visits/=visiting/=drives/=driving/=serves/=serving/=washes/=washing/=dresses/=dressing/=after … =lady/=ladies/=gentleman/=gentlemen/=man/=woman/=men/=women
      =man or =woman, =woman or =man, =male or =female, =female or =male
      pregnant … woman/women/patient/patients/mother/mothers, maternity cover/leave/ward/unit/clinic/nurse/replacement, =married couple/couples, single … time/point/room/parent/parents/mothers/day/source/market/order/item/piece, no children … pool/without/alone
      =disabled/=disabilities child/children/adult/adults/people/person/persons/resident/residents/pupil/pupils/access/parking/toilet/customer/customers/visitor/visitors/athlete/athletes, with … disability/disabilities, with … handicap, client/people/child/adult/resident/pupil/patient/customer/guest/visitor/athlete … have/live … disability/disabilities/handicap/illness, born in #, disability support/service/services/sector/inclusion, learning disability/disabilities, healthy food/meal/meals/eating/snack/snacks/plants/animals/diet/cooking
      health _ safety, health care/care/service/services/centre/center/insurance/sector/system/professional, medical history/record/records … of, religious building/buildings/heritage/education/community/order/site/sites/art/holiday/holidays, with … unions
      all/any/other/different/many nationality/nationalities, # nationalities, ethnic food/minority/minorities/restaurant, # _ year old/olds, # to # year old/olds, for/with/teach/help/advise/after … people/person/somebody/someone/anybody/anyone under/below/over #, for/with/teach/help/advise/after … people/person between # #, aged # to # … child/children/pupil/pupils/boy/girl, children/pupils/kids/boys/girls/child … aged, year old house/building/company/oven/firm/tree
      cloud/react native, native app/apps/application/code/mobile/plants/species, photo editing/shoot/shop, tall building/buildings/tree/trees/order/shelves, residents of … home/nursing, live/living … room/history/music/show/wage, non smoking, presentation of … dishes/plates
      good looking … shop/floor/store/window/display/table/plate/website/document/report/presentation/garden
    `,
    fr: `
      les/deux/trois/quatre/cinq/six/ces/nos/chaque/avec/auprès/aux/entre/plusieurs/certains =jeune/=jeunes, =jeune/=jeunes enfant/enfants/patient/patients/public/publics/adulte/adultes/élève/élèves/fille/filles/garçons/apprenti/apprentis/plant/plants/arbre/arbres/vigne/animal/animaux/entreprise/société/marque/pousse/pousses/clientèle/parents/maman/mamans/musiciens/lecteurs/spectateurs/sportifs/conducteurs
      =homme … =femme, =femme … =homme, =hommes … =femmes, =femmes … =hommes, homme/femme/hommes/femmes ménage/chambre/clé/orchestre, sage femme, =femme/=femmes … enceinte/enceintes/victime/victimes/battues, vêtement/vêtements/chaussures/coiffure/mode/rayon … homme/femme/hommes/femmes, =dame/=dames … âgée/âgées/compagnie/cantine, =vieille/=vieilles =dame/=dames/=femme/=femmes, =vieux/=vieil =monsieur/=homme, =mesdames _ =messieurs, =dames _ =messieurs, =la/=cette =dame, =ce/=le =monsieur
      =aide/=aider/=accompagne/=accompagner/=explique/=expliquer/=soigne/=soigner/=visite/=visiter/=conduit/=conduire/=sert/=servir/=lave/=laver/=habille/=habiller/=coiffe/=coiffer/=chez … =dame/=monsieur/=homme/=femme, =à =dame/=monsieur
      bonhomme
      garçon café/salle, =enceinte/=enceintes hôpital/stade/site/école, enceinte … site/établissement/stade, congé maternité/parental, service _ maternité, accompagn* … famille
      personne/personnes/enfant/enfants/adulte/adultes/élève/élèves/travailleur/travailleurs/jeune/jeunes/public … handicap/handicapé/handicapée/handicapés/handicapées, situation _ handicap, secteur _ handicap, référent _ handicap, accueil _ handicap, santé … sécurité/travail, professionnel/professionnels/domaine/secteur/centre/soins/établissement/assurance _ santé, éducation/promotion _ santé, malade/malades … chronique/hospitalisé/alité
      toute/toutes/autre/plusieurs/différentes/# nationalité/nationalités, # nationalités, étranger/étrangers … client/clients/touriste, enfant/enfants/élève/élèves/fille/filles/garçon/garçons/petits/bébés … # ans, # # ans … enfant/enfants/élève/élèves, enfant/élève … âgé/âgés/âgée
      =au =moins #, # ans _ expérience/métier/ancienneté/pratique/poste/domaine/fonction/existence/garantie/contrat/formation/comptabilité/vente/maison, expérience … # ans, minimum # ans, depuis # ans, contrat … # ans, plan … # ans
      cloud/react native, application/code/mobile native/natif, bâtiment/patrimoine/art/édifice/fête/fêtes/communauté/office/site/sites religieux/religieuse/religieuses, présentation orale/écrite, présentation … plat/plats/assiette/assiettes/produit/produits/vitrine/dossier/projet/résultats
      chaque/tout/un/les/des habitant/habitants, =né/=née/=nés/=nées en #
      bonne présentation … magasin/rayon/produit/vitrine/plat/table/dossier/assiette/buffet/marchandise/linéaire/étalage/locaux
    `,
  },
  {
    about: 'settling a dispute, and quiet places',
    en: '=calm/=calms/=calming down/customer/customers/guest/guests/people/patient/patients/child/children/parents/dispute/disputes/situation/situations/dog/dogs, =calm place/water/waters/day/period/area/office/season/village/setting',
    fr: '=calme/=calmes _ dispute/disputes/conflit/conflits/tension/tensions/esprit/esprits/jeu/situation, =calme client/clients/gens/patient/patients/enfant/enfants/famille/familles/élève/élèves, quartier/lieu/cadre/endroit/ambiance/période/bureau/heure/heures/mer/village … =calme/=calmes',
  },
  {
    about: 'words that only sound like a wish about character, a paper or a trade',
    en: `
      high/certain/good degree =of, degree =of autonomy/independence/freedom/responsibility/flexibility/rigour/rigor/precision/accuracy, knowledge base/sharing/transfer/management, share/pass … knowledge, =know/=knows/=knowing how =to, =know/=knows what/who/when/why/where/which/that/if/whether/everybody/everyone/each/people/them/him/her/already/exactly/by
      need/needs/want/wants/let/lets/get/getting/what/already/everybody/they/people/customers/clients … =know, #/360 degree/degrees, smile design
    `,
    fr: `
      prendre/prend/prenant connaissance, faire/fait connaître, ce qu … connaît/connaissent, mieux connaître, a/ont/avons/avait =permis, tenir/tient/donner/donne/garder/garde/changer/change/fixer/fixe … =cap, bac légume/légumes/sable/linge/douche, bases données
      impact/retour/retours/expérience/effet/image/résultat/résultats/feedback positif/positive/positifs/positives, client/clients/touriste/touristes/partenaire/partenaires/groupe/groupes/marché =anglais/=allemand/=allemands/=italien/=italiens/=espagnol/=espagnols/=français
      application/applications/solution/solutions/code/système/systèmes/architecture … robuste/robustes, mode/manuel … utilisation/emploi, habile négociateur/négociatrice
    `,
  },
]

const LANGUAGES_EN = 'english/french/german/italian/spanish/portuguese/dutch/arabic/chinese/mandarin/polish/turkish/russian/romansh/luxembourgish/welsh/swedish/danish/norwegian/finnish/albanian/serbian/croatian/japanese'
const LANGUAGES_FR = '=anglais/=allemand/=italien/=espagnol/=portugais/=néerlandais/=arabe/=chinois/=mandarin/=polonais/=turc/=russe/=romanche/=luxembourgeois/=albanais/=serbe/=croate/=japonais'

export const NO_QUEST_SHOWS: readonly Unshown[] = [
  {
    about: 'character',
    en: 'honest*, integrity, loyal*, trustworth*, ethical*, =ethics, strong morals, moral compass, person … trust',
    fr: 'honnêt*, intégrité, [=intègre], [=intègres], personne/profil/quelqu/collaborateur intègre, loyal*, loyauté, digne … confiance, personne _ confiance, éthique, probité, droiture',
    answer: {
      en: 'No quest shows whether somebody tells the truth or stands by you. Ask for references, and for an example in the interview.',
      fr: 'Aucune quête ne montre si quelqu’un dit la vérité ou vous reste fidèle. Demandez des références, et un exemple pendant l’entretien.',
    },
    goes: 'advert',
    topic: null,
    goesOn: false,
  },
  {
    about: 'how somebody feels',
    en: 'emotional* stable/stability/strong/strength/balanced, positive attitude/mindset/outlook/energy/person/thinking/spirit/personality, cheerful*, smil*, happy person/people/personality, good mood/spirits/humour/humor, sense _ humour/humor, optimis*, bubbly',
    fr: 'équilibre/stabilité émotionnelle/émotionnel, émotionnellement stable, attitude/énergie/personne/esprit positive/positif, =souriant/=souriante/=souriants/=souriantes, sourire, joie _ vivre, bonne humeur, =positif/=positive, =optimiste/=optimistes/=optimisme, jovial*, sens _ humour',
    answer: onFile('feelings'),
    goes: 'advert',
    topic: null,
    goesOn: false,
  },
  {
    about: 'wording about health where the work has pressure',
    en: `
      stress resist*/toleran*/manag*/proof/free, resist*/toleran*/handle/handles/manage/manages/cope/copes/deal/deals/withstand/work/works … stress, =stress/=stressful, resistan* to stress, =calm, composure, level headed, even tempered, self control
      keep/keeps/keeping … cool/calm/nerve/nerves/head, stay/stays/remain/remains … calm/cool, thick skin/skinned, nerves _ steel, strong/steady nerves
    `,
    fr: `
      résist*/toléran* … stress, gestion/gérer/gère/gérez/maîtrise/supporte/supporter … stress, =stress/=stressant/=stressante/=stressé, sang froid, nerfs solides/acier, =calme/=calmes, =zen, self control, maîtrise/maîtriser _ soi, gard* … calme, =placide
    `,
    answer: onFile('health'),
    goes: 'advert',
    topic: null,
    goesOn: false,
  },
  {
    about: 'licences and diplomas',
    en: `
      =licence/=license/=licences/=licensed, =certificate/=certificates/=certified/=certification/=certifications, =diploma/=diplomas, =degree/=degrees, bachelor*, =master/=masters degree, =phd, =qualification/=qualifications, fully/newly/professionally/officially qualified, qualified in/as
      work/residence permit, driving/driver licence/license/permit, vocational training/apprenticeship, completed apprenticeship/training/education, trained as/in, first aid certificate, high school, criminal record, background check
    `,
    fr: `
      =permis (conduire), =diplôme/=diplômes/=diplômé/=diplômée/=diplômés, certificat*, =certifié/=certifiée/=certification/=certifications, titulaire … bac/cap/bts/diplôme/permis/licence/master/certificat/cfc/brevet, =cap/=bep/=bts/=dut/=cfc/=afp/=hes/=bac/=master/=licence/=bachelor/=brevet/=caces/=habilitation/=habilitations/=attestation
      bac #, formation … supérieure/commerciale/technique/universitaire/ingénieur/requise/exigée/souhaitée/achevée/terminée/complète/certifiante/équivalente, =formation en/comme/type, casier judiciaire, autorisation _ travail, titre _ séjour
    `,
    answer: {
      en: 'No quest checks a licence or a diploma. Put it on the list for the first day.',
      fr: 'Aucune quête ne vérifie un permis ou un diplôme. Mettez-le dans la liste du premier jour.',
    },
    goes: 'first-day',
    topic: null,
    goesOn: true,
  },
  {
    about: 'languages',
    en: `
      fluen* … ${LANGUAGES_EN}, good/excellent/perfect/basic/very/some/conversational/spoken/written/business/strong/solid … ${LANGUAGES_EN}, speak/speaks/speaking … ${LANGUAGES_EN}, ${LANGUAGES_EN} … ${LANGUAGES_EN}
      ${LANGUAGES_EN} fluent/fluently/level/speaker/speakers/speaking/skill/skills/required/necessary/essential/needed/preferred/spoken/written/advantage/plus/b1/b2/c1/c2/a1/a2, ${LANGUAGES_EN} is … advantage/plus/must/required/needed/asset, level … ${LANGUAGES_EN}, ${LANGUAGES_EN} … level/b1/b2/c1/c2/a1/a2, knowledge of ${LANGUAGES_EN}
      language skill/skills/level/knowledge, foreign language/languages, bilingual, trilingual, multilingual, #/several/many languages, =fluency
    `,
    fr: `
      ${LANGUAGES_FR}, =français … courant/parlé/écrit/lu/niveau/exigé/requis/correct/impeccable/b1/b2/c1/c2/anglais/allemand/italien, bon/excellent/niveau/parl*/maîtris*/maîtrise/très … =français, langue française/anglaise/allemande/italienne/étrangère/étrangères
      bilingue*, trilingue*, multilingue*, polyglotte*, niveau _ langue/langues, connaissances linguistiques, compétences linguistiques, #/plusieurs langues, parl* … langues
    `,
    answer: onFile('language'),
    goes: 'first-day',
    topic: null,
    goesOn: false,
  },
  {
    about: 'writing',
    en: 'writing/drafting/editorial skill/ability/talent, good/excellent/strong/great/brilliant/skilled/gifted writer/=writing/spelling/grammar, =spelling, =grammar, writes … well/beautifully, well written',
    fr: 'qualité/capacité/aisance/compétence/talent/aptitude … rédactionnelle/rédactionnel/rédaction, rédactionnel*, bonne/belle/jolie =plume, orthographe, grammaire, bien écrire, écri* bien, facilité _ écrire/écriture',
    answer: {
      en: 'Writing is not measured here. Ask for a short text about the job.',
      fr: 'La rédaction n’est pas mesurée ici. Demandez un court texte sur le métier.',
    },
    goes: 'interview',
    topic: { en: 'Writing', fr: 'Rédaction' },
    goesOn: false,
  },
  {
    about: 'software',
    en: `
      =excel, powerpoint, microsoft/ms office, office suite, spreadsheet*, =sap, =sage, =sql, =python, =java, javascript, typescript, =react, =php, photoshop, illustrator, indesign, =figma, =canva, autocad, solidworks, sketchup, salesforce, hubspot, =jira, wordpress, =windows, =linux
      active directory, =azure, =aws, kubernetes, =docker, power bi, tableau, =unity, unreal engine, =blender, =crm/=erp/=cad software/system/tool/tools, quickbooks, =xero, =outlook, google workspace/sheets, computer/software/it/digital skill/skills/literacy/literate, computer literate, good with computers
    `,
    fr: `
      =excel, powerpoint, pack/suite office, bureautique, tableur*, =sap, =sage … excel/ciel/paie/compta, logiciel … sage, =sql, =python, =java, javascript, typescript, =react, =php, photoshop, illustrator, indesign, =figma, =canva, autocad, solidworks, sketchup, salesforce, hubspot, =jira, wordpress, =windows, =linux
      active directory, =azure, =aws, kubernetes, =docker, power bi, =unity, unreal engine, =blender, logiciel/outil … crm/erp/cao/dao/gestion/comptable/métier, =outlook, =winbiz/=abacus/=ciel/=cegid, outil/outils informatique/informatiques/bureautique/bureautiques/numérique/numériques, aise … informatique/ordinateur/numérique, compétence/connaissance … informatique
    `,
    answer: {
      en: 'Software is not measured here. A ten-minute exercise at the interview will tell you more.',
      fr: 'La maîtrise d’un logiciel n’est pas mesurée ici. Un exercice de dix minutes pendant l’entretien vous en dira plus.',
    },
    goes: 'interview',
    topic: null,
    goesOn: false,
  },
  {
    about: 'knowledge of the trade',
    en: `
      technical skill/skills/knowledge/expertise/background, =expertise, expert in, specialist knowledge, know how, knowledge of/in/about, =knowledge, good/solid/sound/working/basic knowledge, understanding of, familiar with, familiarity with, proficien* in/with/of, background in, =knows, you/must/should/to =know
      grounding in, well versed, command of, comfortable/confident with … tool/tools/system/systems/machine/machines, experience/experienced with, hands on experience
    `,
    fr: `
      compétence/connaissance/bagage/profil … technique/métier/professionnelle, =expertise, expert/experte en/dans, spécialiste en/de/des, =connaissance/=connaissances, =connaître/=connaît/=connais/=connaissez/=connaissant, maîtris*, =notions/=bases en/de/des/du/d, =maniement, savoir _ servir, savoir utiliser, familier/familière avec, aise avec … outil/machine/matériel
    `,
    answer: onFile('expertise'),
    goes: 'interview',
    topic: null,
    goesOn: true,
  },
  {
    about: 'skill of the hands',
    en: 'manual/hand/finger dexterity/skill/skills, dexterity, skilled/good/clever/steady … hands, good with … hands, manual work/labour, green fingers',
    fr: 'dextérité, habileté manuelle, =habile/=habiles, =manuel/=manuelle/=manuels/=manuelles, travail … manuel, doigts _ fée, main verte, adroit/adroite',
    answer: onFile('physical'),
    goes: 'interview',
    topic: { en: 'Hand dexterity', fr: 'Dextérité manuelle' },
    goesOn: false,
  },
  {
    about: 'strength of the body',
    en: `
      physical* fit/fitness/able/strong/demanding/strength/condition/effort/work/labour/job/robust/active/shape, =stamina, =fit and healthy/strong/active/well/able/robust, healthy and =fit, must … =fit, keep/be =fit, lift/lifts/lifting/carry/carries/carrying … kg/kilo/kilos/pound/pounds/lbs/heavy/load/loads/box/boxes, heavy load/loads/lifting/work, # kg/kilos
      stand/standing … long/day/hours, on … feet … day, strong person/man/back/arms/lad, good physical
    `,
    fr: `
      condition/force/endurance/résistance/effort/aptitude/constitution physique, =physiquement, port/porter/porte/portez/soulever/soulève … charge/charges/kg/kilo/kilos/carton/cartons/sac/sacs, charge/charges lourde/lourdes, # kg/kilos, station debout, debout … journée/longtemps, heures debout, debout pendant … heures, travail physique/pénible, =costaud/=costaude/=costauds, robuste*
    `,
    answer: onFile('physical'),
    goes: 'advert',
    topic: null,
    goesOn: false,
  },
  {
    about: 'keeping a secret',
    en: 'discretion, discreet*, confidential*, keep … secret/secrets, professional secrecy',
    fr: 'discrétion, =discret/=discrète/=discrets/=discrètes, confidentialité, confidentiel*, secret professionnel/médical/bancaire, gard* … secret',
    answer: {
      en: 'A game does not show who can keep a secret. Ask for an example in the interview.',
      fr: 'Un jeu ne montre pas qui sait garder un secret. Demandez un exemple pendant l’entretien.',
    },
    goes: 'interview',
    topic: { en: 'Discretion', fr: 'Discrétion' },
    goesOn: false,
  },
  {
    about: 'curiosity',
    en: 'curious, curiosity, inquisitive*, asks questions about everything, thirst/hunger _ knowledge',
    fr: 'curieux/curieuse, curiosité, soif _ connaissance/savoir',
    answer: {
      en: 'What a quest shows about curiosity stays with the player. Ask about it in the interview.',
      fr: 'Ce qu’une quête montre de la curiosité reste à la personne qui joue. Parlez-en pendant l’entretien.',
    },
    goes: 'interview',
    topic: { en: 'Curiosity', fr: 'Curiosité' },
    goesOn: false,
  },
  {
    about: 'an open mind',
    en: 'open minded, open mindedness, open mind, broad minded',
    fr: 'ouverture _ esprit, ouvert/ouverte _ esprit, esprit ouvert',
    answer: {
      en: 'No quest shows an open mind. Ask for an example in the interview.',
      fr: 'Aucune quête ne montre l’ouverture d’esprit. Demandez un exemple pendant l’entretien.',
    },
    goes: 'interview',
    topic: { en: 'An open mind', fr: 'Ouverture d’esprit' },
    goesOn: false,
  },
  {
    about: 'treating everybody alike',
    en: 'fairness, impartial*, impartiality, even handed, =fair person/judge/manager/decision/treatment, =fair to/with/towards, treat … fairly/equally/alike, treat … everybody/everyone/all … =same, without favourites/favouritism',
    fr: 'équité, équitable/équitables/équitablement, impartial*, impartialité, traiter … même façon/manière, traiter … égalité/pareil, sans favoritisme/préférence, égalité _ traitement, =juste envers',
    answer: {
      en: 'No quest shows whether somebody treats others alike. Ask for an example in the interview.',
      fr: 'Aucune quête ne montre si quelqu’un traite chacun de la même façon. Demandez un exemple pendant l’entretien.',
    },
    goes: 'interview',
    topic: { en: 'Treating everybody alike', fr: 'Traiter chacun de la même façon' },
    goesOn: false,
  },
  {
    about: 'keeping one’s word',
    en: 'keep/keeps/keeping … word/promise/promises, word _ honour/honor, stand/stands by … word/promise',
    fr: 'tenir/tient/tenez/tenant … parole/promesse/promesses, parole tenue/honneur, respect/respecte … parole donnée, homme/femme/personne _ parole',
    answer: {
      en: 'What a quest shows about kept promises stays with the player. Ask about it in the interview.',
      fr: 'Ce qu’une quête montre des promesses tenues reste à la personne qui joue. Parlez-en pendant l’entretien.',
    },
    goes: 'interview',
    topic: { en: 'Keeping one’s word', fr: 'Tenir parole' },
    goesOn: false,
  },
]
