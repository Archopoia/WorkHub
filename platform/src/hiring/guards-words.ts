import skills from '@/data/skills.json'
import { trBoth, type Lang, type Text } from '@/i18n/text'

/**
 * Words that should not stand in a job, in an interview or in a refusal, each with something better.
 *
 * The reader of a brief (brief.ts) has a table on the same subject. It asks back, so it may ask once
 * too often. A finding here can keep a job from going online, so this table speaks only where the
 * wording is plain: "young" counts when it says who is wanted, and not when it says whom somebody
 * will look after.
 *
 * Patterns are written without capitals and accents, with a blank for every hyphen.
 */

/**
 * The rule itself, for the page to show beside the field at all times. Tried on sentences this
 * table had never seen, it found about one in three: it knows what people usually write, and
 * nobody can list the rest.
 */
export const KEEP_OUT: Readonly<Record<'job' | 'reason', Text>> = {
  job: {
    en: 'Describe the work. Age, sex, family, origin, health, looks, faith, home and former pay can never be a wish, however it is worded.',
    fr: 'Décrivez le travail. L’âge, le sexe, la famille, l’origine, la santé, l’apparence, la religion, le lieu de vie et l’ancien salaire ne peuvent jamais être un souhait, quelle que soit la formule.',
  },
  reason: {
    en: 'Name a task of the job, and what you read or heard about it. Age, sex, family, origin, health, looks, faith, home and the cards of the quest can never be the reason.',
    fr: 'Citez une tâche du poste, et ce que vous avez lu ou entendu à ce sujet. L’âge, le sexe, la famille, l’origine, la santé, l’apparence, la religion, le lieu de vie et les cartes de la quête ne peuvent jamais être la raison.',
  },
}

/** Where the words of a rule count. */
export interface Said {
  /** Wherever they stand. */
  always?: readonly string[]
  /** Right after "we are looking for a ...", "you must be ..." and the like. */
  sought?: readonly string[]
  /** There, and also as one item of a list of wishes: "young, single, own car". */
  wanted?: readonly string[]
  /** At the beginning of a line that is no sentence, as in a title. */
  first?: readonly string[]
  /** In a question to the person: "do you have children?", "tell us about your family". */
  asked?: readonly string[]
}

/** Something that should not stand in a job: the words that give it away, and what to write in their place. */
export interface Rule {
  /** Nothing goes online with it. Everything else is advice. */
  stops: boolean
  /** What is wrong with the {words}, and what to write instead. */
  why: Text
  said: Record<Lang, Said>
  /** Another way in ("or", « ou ») settles it. */
  opensWithOr?: true
}

const NUMBER = { en: '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|several|many)', fr: '(?:\\d+|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|plusieurs)' }
const TONGUE = {
  en: '(?:english|french|german|italian|spanish|portuguese|dutch|arabic|chinese|mandarin|polish|turkish|russian|romansh)',
  fr: '(?:anglais|francais|allemand|italien|espagnol|portugais|neerlandais|arabe|chinois|mandarin|polonais|turc|russe|romanche|anglaise|francaise|allemande|italienne|espagnole|portugaise)',
}
const NATION = {
  en: '(?:swiss|british|english|french|german|austrian|italian|spanish|belgian|irish|american|canadian|european|african|asian|arab|foreign|eu|uk|us)',
  fr: '(?:suisse|francaise?|belge|allemande?|italienne?|italien|espagnole?|britannique|americaine?|canadienne?|canadien|europeenne?|europeen|africaine?|asiatique|maghrebine?|etrangere?|etranger)',
}
const SEX = { en: '(?:m[ae]n|wom[ae]n|males?|females?|girls?|boys?|lad(?:y|ies)|gentlem[ae]n|guys?)', fr: '(?:hommes?|femmes?|filles?|garcons?|messieurs|monsieur|dames?)' }
/** "A man or a woman" names both, and so does « homme/femme ». A men's hairdresser and une « coiffeuse dames » can be anybody. */
const ONE_SEX = {
  en: `(?<!${SEX.en}(?: or | and | ?/ ?)(?:an? )?)${SEX.en}(?!(?: or | and | ?/ ?)(?:an? )?${SEX.en})(?!'| (?:made|owned|led))`,
  fr: `(?<!${SEX.fr}(?: ou | et | ?/ ?)(?:une? |des )?)(?<!(?:sages?|coiffeu(?:r|se)|coiffure|tailleur|rayon|vestiaire|mode|confection|chaussures|equipe|section) )${SEX.fr}(?!(?: ou | et | ?/ ?)(?:une? |des )?${SEX.fr})(?! (?:de menage|de chambre|cles?|a tout faire))`,
}
/** Somebody to look after, to teach or to serve, a plant or a cheese. */
const NOT_THE_PERSON = {
  en: '(?! (?:people|persons|adults|children|kids|readers?|learners?|pupils?|students?|patients?|customers?|guests?|visitors?|players?|athletes|offenders|parents|mothers|families|animals?|trees?|plants?|cattle|calves|horses?|dogs?|cheeses?|wines?)(?!\\w)| ?(?:and|,|or) (?:old|the old))',
  fr: "(?! (?:public|enfants?|eleves?|lecteurs?|lectrices?|patiente?s?|clients?|clientes?|clientele|visiteurs?|parents?|mamans?|meres?|familles?|animaux|animal|bovins?|chevaux|chiens?|arbres?|plants?|pousses?|fromages?|vins?|joueurs?|joueuses?|sportifs?|diplomee?s?)(?!\\w)| et (?:moins jeunes?|vieux|adultes?|anciens?))",
}
const AGES = {
  en: ['(?:aged? )?(?:between )?[1-6]\\d(?: to| and)? [1-7]\\d years?(?: old| of age)?(?! (?:of|in|as|experience))', 'aged? (?:between )?[1-6]\\d(?: to| and)? [2-7]\\d', 'between [1-6]\\d and [2-7]\\d(?= ?(?:[,.;)]|$))', '(?:max(?:imum)?\\.?|at most|up to|(?:not|no) (?:older|more) than|under|below) (?:the age of )?[2-7]\\d years?(?: old| of age)?', '(?:under|below|over|above|(?:not|no) older than) (?:the age of )?(?:[2-7]\\d|twenty|thirty|forty|fifty|sixty)(?= ?(?:[,.;)]|$))', 'in (?:your|their|his|her) (?:early |late |mid )?(?:twenties|thirties|forties)', 'under the age of [2-7]\\d'],
  fr: ["(?:agee?s? )?(?:de |entre )?[1-6]\\d(?: a| et| ou)? [2-7]\\d ans(?! (?:d'|de ))", "(?:agee?s? )?(?:de |d')?moins de [2-7]\\d ans(?! (?:d'|de ))", '(?:maximum|maxi|max\\.?|pas plus de) [2-7]\\d ans', '(?:de )?[2-7]\\d ans (?:maximum|maxi|max|au plus)', '(?:entre |de )[1-6]\\d (?:et|a) [2-7]\\d ans', "(?:dans )?la (?:vingtaine|trentaine|quarantaine)(?! d)", "d'une (?:vingtaine|trentaine|quarantaine) d'annees(?! d'exp)"],
}
const SPAN = '(?! (?:days|weeks|months|hours|jours|semaines|mois|heures))'
const HEALTH = {
  en: ['(?:in )?(?:good|perfect|excellent|great|top) physical (?:shape|condition|fitness)', '(?:in |with )?(?:very )?(?:good|perfect|excellent|robust|full) (?:physical |state of )?health(?! (?:and|insurance|cover|care|cent|service|plan))', 'healthy(?= ?(?:[,.;)]|$)| and )', 'physically (?:and mentally )?fit', '(?:no|without)(?: any)? (?:illness\\w*|disabilit\\w+|handicaps?|health (?:problems?|issues?)|allerg\\w+|back (?:problems?|pain))', 'never (?:ill|sick)', '(?:mentally|psychologically) (?:stable|strong|fit)'],
  fr: ['(?:en )?(?:tres )?(?:bonne|parfaite|excellente|pleine) (?:sante(?! financiere)|condition physique|forme physique)', "(?:sans|aucune?|pas de|pas d') ?(?:handicap|maladie|probleme de sante|probleme de dos|mal de dos|allergie)s?", 'jamais malade', '(?:physiquement|psychologiquement|mentalement) (?:apte|stable|solide|forte?)', 'robuste'],
}
const FAITH = {
  en: '(?:christian|catholic|muslim|jewish|protestant|religious|atheist|heterosexual|politically neutral)(?! (?:buildings?|heritage|art|history|music|feasts?|holidays?|education|studies))',
  fr: '(?:chretienn?e?|catholique|musulmane?|juive?|juif|protestante?|croyante?|pratiquante?|athee|heterosexuell?e?|politiquement neutre)',
}
/** "So that the queue stays calm" is a task. */
const OTHERS = { en: '(?<!(?:everybody|everyone|queue|crowd|patients?|guests?|children|kids|pupils|animals?|dogs?|horses?|cattle|cows|herd|room|class|group|customers?|they|it|baby|child|street) )', fr: "(?<!(?:salle|file|classe|groupe|foule|troupeau|clients?|patients?|enfants?|eleves|animal|animaux|chiens?|chevaux|betes|monde|public|chambre|rue|maison|elle|il|ils|elles|tout) )" }
const ONE_FORM = '(?<! or | ?/ ?)(?:(?:sales|handy|fore|camera|crafts|work|store|warehouse|repair|delivery|door|bar)(?:wo)?m[ae]n|waitress|hostess|stewardess|barmaid|cleaning (?:lady|woman)|office (?:girl|boy))(?! or | ?/)'

/** For names of jobs. Also used for French titles, where nearly every name has two forms. */
export const NAMES_ONE_SEX: Text = {
  en: '“{words}” names one sex only. Write a name for everybody, for example “salesperson”, or both: “waiter or waitress”.',
  fr: '« {words} » ne nomme qu’un seul sexe. Écrivez les deux, par exemple « serveur ou serveuse », ou ajoutez « f/h ».',
}

/** What keeps a job from going online. */
const STOPS: ReadonlyArray<Pick<Rule, 'why' | 'said'>> = [
  {
    why: {
      en: '“{words}” speaks of age, and age may not decide. Write what the work asks for, for example “learns a new program in the first week”.',
      fr: '« {words} » parle d’âge, et l’âge ne doit pas décider. Écrivez ce que le travail demande, par exemple « apprend un nouveau logiciel en une semaine ».',
    },
    said: {
      en: {
        always: [
          'digital natives?', 'young faces?', `max(?:imum)?\\.? age ?:?(?: of| is)? [2-7]\\d${SPAN}`, 'upper age limit', `age limit ?:?(?: of| is)? [2-7]\\d${SPAN}`,
          'your (?:exact |current )?age(?! group)', 'your (?:date|year) of birth', 'no (?:pensioners?|retirees?|retired people)', '(?:no one|nobody|no (?:applicants?|candidates?|people|persons?)) (?:over|above|under|older than|younger than) [2-7]\\d', '(?:applicants?|candidates?) (?:above|over|under|below|older than|younger than) (?:the age of )?[2-7]\\d', 'not be (?:older than|over|above) (?:the age of )?[2-7]\\d(?! (?:days|weeks|months|hours|kg|cm|km|metres|degrees))', '(?:staff|colleagues|employees|waiters|we) (?:is|are) (?:all |mostly |very )?young',
          '(?:young|youthful)(?:,? (?:and |& )?(?:dynamic|motivated|energetic|friendly|enthusiastic|international|creative|small|growing|ambitious|fun))? team', '(?:our|the) team is (?:\\w+ and )?young', 'young (?:and|&) dynamic', 'dynamic (?:and|&) young',
          'mature (?:person|candidate|applicant|colleague|worker|employee|lady|woman|man)', '(?<=(?:looking for|seeking|hiring|recruiting) (?:\\w+ )?)young(?:er)? (?:people|persons|adults|talents?|professionals?)',
        ],
        wanted: [`(?<!old and )young(?:er)?(?: (?:person|man|woman|lady|girl|guy|talent|professional|colleague))?${NOT_THE_PERSON.en}`, 'youthful', ...AGES.en],
        first: [`young(?:er)?${NOT_THE_PERSON.en}`, ...AGES.en],
        asked: ['how old are you', "what(?: is|'s) your age", 'when were you born', 'what year were you born'],
      },
      fr: {
        always: [
          'digital natives?', `age (?:maximum|maximal|max|limite) ?:?(?: de)? ?[2-7]\\d${SPAN}`, `limite d'age ?:?(?: de| a| fixee a)? ?[2-7]\\d${SPAN}`,
          'votre age', 'votre date de naissance', '(?:pas de|aucune?|sans) retraitee?s?', "(?:pas de|aucune?) (?:personnes?|candidat\\w*) (?:agee?s? )?de (?:plus|moins) de [2-7]\\d ans", `(?<=vous (?:avez|etes agee? d(?:e|')) ?)entre [1-6]\\d et [2-7]\\d ans`, 'age souhaite', 'candidate?s? de (?:plus|moins) de [2-7]\\d ans', '(?:vous avez |vous etes agee? de )?(?:moins|pas plus) de (?:vingt|trente|quarante|cinquante)(?: \\w+)? ans(?! d)', '(?:visages? jeunes?|jeunes visages?)', 'ne pas (?:avoir plus de|depasser|avoir depasse) [2-7]\\d ans', '(?:equipe|personnel|collegues) (?:est|sont) (?:tous |toutes |tres )?jeunes?',
          'jeune equipe', '(?:equipe|collectif) (?:(?:dynamique|sympa|motivee|petite|soudee|internationale)(?:,| et)? )?jeune', 'jeunes? et (?:tres )?dynamiques?', 'dynamiques? et jeunes?',
          '(?<=(?:cherch|recrut|engag|embauch)\\w+ (?:de |des |une? )?)jeunes? (?:gens|adultes?|personnes?|talents?)',
        ],
        wanted: [`jeune(?: (?:homme|femme|fille|personne|talent|collaborat\\w+))?${NOT_THE_PERSON.fr}`, ...AGES.fr],
        sought: ['(?:de |des )?jeunes (?:collaborat\\w+|profession\\w+|hommes|femmes|filles|motives?|motivees?)'],
        first: [`jeune${NOT_THE_PERSON.fr}`, ...AGES.fr],
        asked: ['quel age avez vous', 'quel est votre age', 'en quelle annee etes vous nee?', 'quand etes vous nee?'],
      },
    },
  },
  {
    why: {
      en: '“{words}” asks for one sex, and every job is open to everybody. Write what the person will do, for example “carries sacks of flour to the oven”.',
      fr: '« {words} » demande un seul sexe, et tout poste est ouvert à toutes et à tous. Écrivez ce que la personne fera, par exemple « porte les sacs de farine jusqu’au four ».',
    },
    said: {
      en: {
        always: [`(?<!for |with |to |by |from )${SEX.en} (?:only|preferred)(?= ?(?:[,.;:)!]|$)| please)`, `(?:preferably|ideally) (?:an? )?${ONE_SEX.en}`, `only ${ONE_SEX.en}(?= (?:can|may|need|should|are|apply))`, `(?:job|role|post|position) (?:is )?(?:best |only |really |more )?(?:done |suited |made |reserved )?(?:for|by) (?:an? )?${ONE_SEX.en}(?= ?(?:[,.;:)!]|$))`],
        sought: [ONE_SEX.en],
        first: ['(?:man|woman|male|female|girl|boy|lady)(?= ?(?:[,.;:]|$)| (?:aged|between|under|wanted|needed|preferred))', '(?:male|female)(?! (?:patients?|guests?|clients?|customers?|wards?|residents?|students?|pupils?|prisoners?|animals?|players?|teams?|and|or|/))'],
      },
      fr: {
        always: [`(?<!pour |aux |avec |par )${SEX.fr} (?:uniquement|seulement|exclusivement|de preference)`, `(?:uniquement|exclusivement|idealement|de preference) (?:une? |des |aux? |pour les? )?${ONE_SEX.fr}`, `(?:poste|travail|metier|emploi) (?:est |revient |convient |va |reste )?(?:plutot |mieux |surtout |fait )*(?:a |aux? |pour |d')(?:une? |des |les )?${ONE_SEX.fr}(?= ?(?:[,.;:)!]|$))`],
        sought: [ONE_SEX.fr],
        first: ['(?:homme|femme|fille|garcon|dame)(?= ?(?:[,.;:]|$)| (?:de [1-6]\\d|entre|agee?|souhait|recherch|demand|dynamique|motivee?|serieu|soigneu|jeune|celibataire))'],
      },
    },
  },
  {
    why: {
      en: 'Children, marriage and family are private, so “{words}” cannot stay. If the hours are unusual, write the hours.',
      fr: 'Les enfants, le couple et la famille sont privés, et « {words} » ne peut pas rester. Si les horaires sont particuliers, écrivez les horaires.',
    },
    said: {
      en: {
        sought: ['(?:mums?|moms?|mothers?|dads?|fathers?|housewi(?:fe|ves)|house ?husbands?)'],
        always: [
          'your (?:marital|family) (?:status|situation|plans)', 'must not (?:be pregnant|have (?:small )?(?:children|kids))', '(?:no|without|free of|free from) (?:family|child ?care) (?:ties|commitments|obligations|duties|constraints)',
        ],
        wanted: ['(?:no|without|with no)(?: any| small| young)? (?:children|kids|family)', '(?:no|without) (?:mums?|moms?|mothers?|fathers?|parents?)(?: (?:with|of) (?:small |young )?(?:kids|children))?', 'single(?= (?:man|woman|mother|father|parent)| ?(?:[,.;)]|$)| and )', '(?:unmarried|childless|divorced|married)(?= ?(?:[,.;)]|$)| (?:and|or) )', '(?:marital|family) (?:status|situation)'],
        asked: [
          'do you (?:already |still )?(?:have|want|plan|expect|hope)(?: (?:to|for|have|start|any|more|another|small|young|a))* (?:children|kids|family|baby)', 'are you (?:already |still )?(?:married|engaged|divorced|pregnant|single(?! \\w)|(?:planning|expecting|hoping)(?: (?:to|for|have|start|any|more|another|a))* (?:children|kids|family|baby))', 'how many (?:children|kids) (?:do you have|have you)', '(?:baby|child|pregnancy) (?:planned|on the way)', '(?:planning|expecting|having) (?:a baby|children|a family)',
          '(?:who (?:looks|will look) after )?your (?:children|kids|husband|wife|partner|spouse|boyfriend|girlfriend|baby|pregnancy|family(?! (?:name|business|doctor)))',
        ],
      },
      fr: {
        sought: ['(?:mamans?|meres? de famille|jeunes mamans?|peres? de famille)'],
        always: [
          'votre (?:situation (?:familiale|de famille|matrimoniale)|etat civil)', "projets? d'enfants?", "vous n'avez pas d'enfants?", '(?:sans|pas de|aucune|libres? de(?: toute)?) (?:charge|contrainte|attache|obligation)s? (?:de famille|familiales?)',
        ],
        wanted: ["(?:sans|aucun|pas d') ?enfants?(?: a charge)?", '(?:pas de|sans) (?:mamans?|meres?|peres?|parents)(?: (?:avec|de) (?:de |des )?(?:jeunes |petits )?enfants?)?', 'celibataires?', '(?:mariee?s?|divorcee?s?)(?= ?(?:[,.;)]|$)| (?:et|ou) )', 'situation (?:familiale|de famille|matrimoniale)', 'non enceinte'],
        asked: [
          "(?:avez|voulez|prevoyez|envisagez|attendez|souhaitez) vous (?:\\w+ |d')*(?:enfants?|bebe|grossesse|famille)", "combien d'enfants(?: avez vous)?", '(?:bebe|enfant|grossesse) (?:est (?:il |elle )?)?(?:prevue?|en route)', 'etes vous (?:mariee?|celibataire|divorcee?|enceinte|en couple|pacsee?)', '(?:qui (?:garde|gardera) )?vos enfants', 'vivez vous (?:seule?|en couple)',
          'votre (?:mari|femme|epouse|epoux|conjointe?|compagne|compagnon|bebe|grossesse|famille)',
        ],
      },
    },
  },
  {
    why: {
      en: '“{words}” asks where somebody comes from, and that may not be asked. Write “valid work permit” if the person needs one.',
      fr: '« {words} » demande d’où vient quelqu’un, et cela ne se demande pas. Écrivez « autorisation de travail valable » si la personne en a besoin.',
    },
    said: {
      en: {
        always: [
          'your (?:nationality|origins?|country of (?:birth|origin)|roots|(?:ethnic|cultural) (?:background|origins?|roots))', 'no (?:(?:eastern|western|southern|north) )?(?:foreigners?|immigrants?|refugees?|europeans|africans|asians|arabs|muslims|jews)', `(?:only|exclusively) (?:(?:hire|take|employ|accept|recruit|want|consider)(?:s|ing)? )?(?:(?:people|persons|candidates|applicants|somebody|someone|staff) )?(?:who (?:are|were|is|was) )?(?:${NATION.en}(?: people| staff| workers)?(?= ?(?:[,.;:)!]|$))|born in \\w+|from here)`, 'only (?:europeans|germans|austrians|italians|belgians|africans|asians|americans|canadians|swiss|french|british)(?: people| citizens)? (?:need|may|can|should|please|apply)', '(?:without|no)(?: an?| any| foreign)* accent(?! (?:marks?|colou?rs?))',
          `(?:(?:${NATION.en} )?(?:citizens?|nationals?|locals)(?: are)?|swiss|europeans?|germans?|austrians?|italians?) only(?= ?(?:[,.;:)!]|$)| please)`, 'you were born in', `${NATION.en} (?:citizens?|nationals?|applicants?|candidates?|passport(?: holders?)?)(?: are)? (?:required|preferred|wanted)`,
        ],
        wanted: [`${NATION.en} (?:citizen(?:s|ship)?|nationals?|nationality|origin|descent|passport)`, `(?:of|with)(?: an?)? ${NATION.en} (?:nationality|origin|descent|passport|background)`, 'nationality'],
        asked: ['where (?:do|are) you (?:really |originally )?(?:come )?from', 'where (?:were you born|did you grow up|are your parents from)', 'where your (?:parents|family|name) (?:comes?|are|is) from', `are you (?:an? )?${NATION.en}(?: citizen)?`, '(?:from |of )?your (?:accent|name)(?= (?:from|come))'],
      },
      fr: {
        always: [
          "votre (?:nationalite|pays d'origine|origine)", 'vos origines', "(?:pas (?:d'|de )|sans )(?:etrangers?|immigres?|refugies?|africains?|arabes|asiatiques|europeens de l'est|musulmans?|juifs?)", "(?:sans|aucun|pas d') ?accent(?! (?:aigu|grave|circonflexe))",
          `(?:uniquement|seulement|exclusivement) (?:des |de nationalite )?${NATION.fr}s?`, '(?:uniquement|seulement|exclusivement) (?:des |les )?(?:personnes? |gens |candidate?s? )?nee?s? (?:en|a|au|aux|dans)', `n'(?:engage|embauch|recrut|accept|emplo)\\w* que (?:des |les )?(?:personnes? |gens )?(?:de nationalite )?${NATION.fr}s?`, `ne pren\\w* que (?:des |les )?${NATION.fr}s?`, `(?:citoyen(?:ne)?s?|ressortissante?s?) ${NATION.fr}s? (?:uniquement|seulement|exclusivement|exigee?s?)`, `${NATION.fr}s? (?:uniquement|seulement|exclusivement)`, 'vous etes nee? (?:en|a|au|aux|dans|ici)', "etrangers? s'abstenir",
        ],
        wanted: [`(?:de |ayant la )?nationalite(?: ${NATION.fr})?`, `d'origine ${NATION.fr}`, `(?:avec un )?passeport ${NATION.fr}`, `(?:citoyen(?:ne)?|ressortissante?) ${NATION.fr}`],
        asked: ["d'ou (?:venez|etes) vous", "d'ou vient votre (?:nom|famille|accent)", "d'ou viennent vos parents", 'quelle est votre (?:nationalite|origine)', `etes vous (?:d'origine )?${NATION.fr}`, 'ou etes vous nee?', "(?:de )?quelle origine etes vous", 'ou avez vous grandi'],
      },
    },
  },
  {
    why: {
      en: 'Many people speak a language just as well without growing up with it. In place of “{words}”, write the level the work needs, for example “French C1”.',
      fr: 'Beaucoup de personnes parlent tout aussi bien une langue apprise plus tard. À la place de « {words} », écrivez le niveau que le travail demande, par exemple « français C1 ».',
    },
    said: {
      en: {
        always: [`native ${TONGUE.en}(?: speakers?| speaking| level)?`, `${TONGUE.en} native(?: speakers?| level)?`, 'native (?:level|fluency|proficiency)', 'native or bilingual', 'like (?:an? )?natives?(?: speakers?)?', 'bilingual or native', `${TONGUE.en}(?: as| is|,)?(?: an?| your)? (?:mother tongue|first language)`, `mother tongue(?: is| ?:)? ${TONGUE.en}`, 'your (?:mother tongue|first language|native language)'],
        wanted: ['native speakers?', 'mother tongue', 'first language'],
      },
      fr: {
        always: [`(?:de )?langue maternelle(?: ?:)? ${TONGUE.fr}`, `${TONGUE.fr} (?:de )?(?:langue )?(?:maternelle|natif|native)`, 'votre langue maternelle', 'comme langue maternelle', 'langue maternelle ou bilingue', 'bilingue ou langue maternelle', '(?:niveau|locuteur|locutrice) (?:natif|native)', 'comme une? (?:natif|native)'],
        wanted: ['(?:de )?langue maternelle', '(?:natif|native)(?= ?(?:[,.;)]|$))'],
      },
    },
  },
  {
    why: {
      en: 'Health is private, so “{words}” cannot stay. Describe the work: loads, hours, standing, nights.',
      fr: 'La santé est privée, et « {words} » ne peut pas rester. Décrivez le travail : charges, horaires, station debout, nuits.',
    },
    said: {
      en: {
        always: [
          'able bodied', 'you have no (?:back|knee|heart|health) (?:problems?|issues?|trouble|pain|complaints)', 'never had (?:any )?(?:problems?|issues?|trouble) with (?:your|their|his|her) (?:back|knees?|heart|health)', "(?:people|persons|applicants|candidates|anybody|anyone) with (?:an? )?(?:disabilit\\w+|handicaps?|illness) (?:can ?not|can't|need not|may not|should not|are not)", 'must not (?:have|suffer from) (?:an? |any )?(?:chronic |serious )?(?:illness\\w*|disabilit\\w+|allerg\\w+|(?:health|back|heart|medical) (?:problems?|issues?|conditions?))',
          'your (?:health(?! and| insurance)|medical (?:history|record)|disabilit\\w+|medication)',
        ],
        wanted: HEALTH.en,
        first: HEALTH.en,
        asked: [
          'do you (?:have|take|suffer from)(?: (?:an?|any|some|other|serious))* (?:illness\\w*|disabilit\\w+|handicaps?|(?:health|back|heart|medical) (?:problems?|issues?|conditions?)|medication|medicines?|allerg\\w+|chronic \\w+)', 'are you (?:healthy|disabled|in good health|(?:often|currently) (?:ill|sick)|being treated)',
          'have you (?:ever |already |recently )?(?:had|been|suffered)(?: from)?(?: an?| any)? (?:ill|sick|operated|operation|surgery|burn ?out|depress\\w+|(?:health|back|heart) (?:problems?|issues?)|accidents? at work)', '(?:were|are|have) you(?: been)? (?:ill|sick|off sick|on sick leave)', '(?:how many )?sick days',
        ],
      },
      fr: {
        always: ['votre (?:etat de sante|sante|handicap|maladie|dossier medical)', "n'avez (?:pas|jamais eu) de (?:problemes? de (?:dos|sante|genoux?|coeur)|maladies?|handicap)", "personnes? (?:handicapees?|malades?|en situation de handicap|avec un handicap) (?:ne peu\\w+ pas|ne doi\\w+ pas|ne sont pas|s'abstenir)", "ne (?:devez|doit|doivent) pas (?:avoir|souffrir) (?:de |d'une? |d'aucune? |d')?(?:maladie|handicap|allergie|problemes? de (?:sante|dos))", 'vos arrets (?:maladie|de travail)'],
        wanted: HEALTH.fr,
        first: HEALTH.fr,
        asked: [
          "(?:avez|souffrez|aviez) vous (?:deja |eu |d'|de |des |une? )*(?:maladies?|handicaps?|allergies?|operations?|depression|burn ?out|(?:problemes?|soucis) (?:de sante|de dos|cardiaques?)|mal de dos)", 'etes vous (?:souvent |actuellement )?(?:malade|en bonne sante|handicapee?|suivie? par un medecin)', 'prenez vous des medicaments',
          "avez vous ete (?:\\w+ )?(?:malade|operee?|hospitalisee?|en arret)", "jours (?:de maladie|d'arret|avez vous ete malade)",
        ],
      },
    },
  },
  {
    why: {
      en: 'Whether somebody smokes is private, so “{words}” cannot stay. If the work has a rule, write the rule, for example “no smoking on the site”.',
      fr: 'Fumer ou non relève de la vie privée, et « {words} » ne peut pas rester. Si le travail a une règle, écrivez la règle, par exemple « on ne fume pas sur le site ».',
    },
    said: {
      en: { always: ['no smokers?', '(?:must|do|should|may) not smoke(?! (?:on|in|near|inside|around|while|during)(?!\\w))'], wanted: ['non smok(?:ers?|ing)'], asked: ['do you smoke', 'are you a (?:non )?smoker'] },
      fr: { always: ["(?:pas de fumeurs?|fumeurs? s'abstenir)", 'vous ne fumez pas(?! (?:sur|dans|au|aux|pres|pendant)(?!\\w))'], wanted: ['non fumeu(?:r|se)s?'], asked: ['fumez vous', 'etes vous (?:non )?fumeu(?:r|se)'] },
    },
  },
  {
    why: {
      en: 'Nobody can see “{words}”, and it says more about the work than about the person. Describe the moment itself, for example “three people ask for something while the telephone rings”.',
      fr: 'Personne ne peut voir « {words} », et cela en dit plus sur le travail que sur la personne. Décrivez le moment lui-même, par exemple « trois personnes demandent quelque chose pendant que le téléphone sonne ».',
    },
    said: {
      en: {
        always: [
          'stress (?:resistan(?:t|ce)|proof|toleran(?:t|ce))', 'resistan(?:t|ce) to stress', '(?:handles?|handling|copes?|coping|deals?|manages?|managing|tolerates?|withstands?|react)(?: well)?(?: with| under| to)?(?: pressure (?:and|or))? stress(?! (?:tests?|lines?|fractures?|relief))', 'stress management', '(?:works?|working|performs?|good|well|effective)(?: well)? under stress',
          `${OTHERS.en}(?:keeps?|stays?|remains?|keeping|staying) (?:calm|cool|(?:your|a|their|his|her) (?:cool|nerve|clear head|cool head))`, '(?:never|not|without) (?:ever )?los(?:e|es|ing) (?:your|their|his|her) (?:cool|temper|nerves?|head|patience)', 'nerves (?:of|like) steel', 'when stressed', '(?:never|not easily)(?: get| gets)? stressed', '(?:stays?|remains?|keeps?) (?:relaxed|composed|unruffled|zen|serene)', 'strong nerves', 'thick skin(?:ned)?', 'even tempered', 'emotional(?:ly)? (?:stab\\w+|strong|strength|balanced)', 'composure',
        ],
      },
      fr: {
        always: [
          'resistan(?:te?s?|ce) au stress', '(?:gestion|maitrise) du stress', 'resist(?:e|ez|er)(?: bien)? au stress', '(?:gerez|gerer|gere|supportez|supporter|supporte|reagissez|reagit|maitrisez|maitrise)(?: vous)?(?: bien| mal)?(?: la pression (?:et|ou))?(?: le| au| votre)? stress', '(?<!animaux a )(?<!animal a )(?<!prise de )sang froid', `${OTHERS.fr}(?:garde[rz]?|reste[rz]?) (?:votre |son |le )?calme`,
          '(?:ne |sans )(?:jamais )?perd\\w*(?: jamais| pas)? (?:votre |son |le |vos |ses |les )?(?:calme|sang froid|patience|nerfs)', "nerfs (?:solides|d'acier)", '(?:reste[rz]?) (?:zen|sereine?)', 'quand le stress', '(?:jamais|pas) stressee?', '(?:stabilite|equilibre) (?:emotionnell?e?|psychologique)', 'emotionnellement stable', 'maitrise de soi',
        ],
      },
    },
  },
  {
    why: {
      en: 'Looks may not decide, so “{words}” cannot stay. If there is a dress code or a hygiene rule, write the rule.',
      fr: 'L’apparence ne doit pas décider, et « {words} » ne peut pas rester. S’il existe une tenue ou une règle d’hygiène, écrivez la règle.',
    },
    said: {
      en: {
        always: [
          'good looking', '(?:attractive|pretty|beautiful|handsome|slim) (?:person|woman|man|girl|lady|waitress|hostess|staff)', '(?:cv|resume|application|letter|documents) (?:with|and|plus|including) (?:an? |your )?(?:recent |passport )?(?:photo|picture|photograph|portrait)', '(?:nice|pretty|beautiful) face', 'you look (?:good|great|nice|smart|attractive|presentable)', 'dress(?:es)? (?:well|nicely|smartly)', 'you have (?:an? )?(?:good|neat|pleasant|attractive|nice|smart) (?:looks|appearance|figure)', '(?:send|include|attach|add)(?: us)?(?: an?)? (?:your |recent )+(?:photo|picture|photograph)', '(?:photo|picture|photograph) of (?:you|yourself)', '(?:attach|send|include|add|enclose)(?: us)?(?: an?)? (?:portrait|passport|application) (?:photo|picture|photograph)',
          'no (?:visible )?(?:tattoos?|piercings?)', 'well groomed(?! (?:slopes?|pistes?|trails?|runs?|horses?|dogs?|lawns?|animals?))',
        ],
        wanted: ['attractive|presentable|slim|pretty|handsome|(?:not )?(?:overweight|obese)', '(?:good|neat|well kept|cared for|pleasant|smart|immaculate|polished|tidy|nice|professional) (?:personal )?(?:appearance|looks|presentation)(?! of)', 'with (?:a )?(?:photo|picture)'],
      },
      fr: {
        always: ['physique (?:agreable|avantageux)', '(?:belle|jolie) (?:femme|fille|personne|allure|prestance|serveuse|vendeuse|hotesse|receptionniste|assistante|secretaire)', '(?:cv|dossier|candidature|lettre)(?: \\w+){0,2} (?:avec|et|ainsi que) (?:une |votre )?photo', '(?:joli|beau) visage', 'vous avez (?:une )?(?:belle|bonne|excellente) (?:apparence|allure|prestance)', "(?:joindre|joignez|envoyer|envoyez|ajouter|ajoutez)(?: nous)? (?:votre photo|une photo (?:recente|de vous|d'identite))", 'photo de vous', '(?:sans|pas de|aucun) (?:tatouage|piercing)s?(?: visibles?)?', 'photo (?:obligatoire|exigee|souhaitee)'],
        wanted: ["(?:bonne|excellente|belle|tres bonne) presentation(?! (?:de|du|des|d'))", "presentation (?:soignee|impeccable|irreprochable|agreable|exigee)(?! (?:de|du|des|d'))", 'presentable|svelte|mince|jolie|seduisante?|attirante?|(?:pas |non )?(?:en surpoids|obese)', 'avec photo'],
      },
    },
  },
  {
    why: {
      en: 'Faith, politics, unions and love are private, so “{words}” cannot stay. If the work has fixed days or duties, write them.',
      fr: 'La religion, la politique, les syndicats et la vie amoureuse sont privés, et « {words} » ne peut pas rester. Si le travail impose des jours ou des gestes précis, écrivez-les.',
    },
    said: {
      en: {
        always: ['your (?:religion|faith|political (?:views?|opinions?)|sexual orientation)', 'no (?:trade )?union (?:members?|activists?)', '(?:no|without(?: a)?) head ?scar(?:f|ves)'],
        sought: [FAITH.en],
        wanted: ['(?:shares? |with )?(?:our |strong )?(?:christian|catholic|muslim|jewish|protestant|religious) (?:values|beliefs?|faith|background)'],
        asked: [
          `are you (?:an? )?(?:${FAITH.en}|gay|lesbian|homosexual|believer)`, 'are you (?:an? )?(?:active )?(?:member of |in )?(?:an? |the |any )?(?:(?:trade )?union|(?:political )?party)(?: member)?', '(?:church|mosque|temple|synagogue|party|religion) do you', '(?:what|which) religion', 'do you belong to (?:an? |any |the )?(?:(?:trade )?union|(?:political )?party|church|religio\\w+)', 'do you (?:pray|believe in god|go to (?:church|mass|the mosque))', 'do you vote',
        ],
      },
      fr: {
        always: ['votre (?:religion|foi|orientation sexuelle|opinion politique)', 'vos opinions politiques', 'pas de syndi(?:que|cat|caliste)s?', '(?:sans|pas de) (?:voile|foulard)'],
        sought: [FAITH.fr],
        wanted: ['non syndiquee?s?', '(?:de )?(?:foi|confession) \\w+', 'valeurs (?:chretiennes|catholiques|religieuses)'],
        asked: [`etes vous (?:${FAITH.fr}|gay|lesbienne|homosexuell?e?|syndiquee?|membre d'un (?:parti|syndicat))`, "vous partie d'un (?:parti|syndicat)", '(?:appartenez|adherez) vous a une? (?:parti|syndicat|eglise|religion)', '(?:de )?quelle religion', "allez vous a (?:l'eglise|la messe|la mosquee|la synagogue)", '(?:quel parti|pour qui) (?:\\w+ )?votez vous', 'priez vous', 'croyez vous en dieu'],
      },
    },
  },
  {
    why: {
      en: 'Where somebody lives is private, so “{words}” cannot stay. Write how quickly the person must be on site.',
      fr: 'Le lieu de vie est privé, et « {words} » ne peut pas rester. Écrivez en combien de temps la personne doit être sur place.',
    },
    said: {
      en: {
        always: ['(?:must|should|have to|has to|need to|needs to) live (?:near\\w*|close|within|locally|around|in the (?:town|city|village|region|area|canton|country))', 'you live (?:near\\w*|close|within|in \\w+ or (?:near\\w*|around))', 'local (?:candidates?|applicants?)(?: only| preferred)?', '(?:candidates?|applicants?) from (?:the (?:region|area|town|village|canton)|\\w+ (?:come first|first|preferred|have priority))', 'priority (?:for|to) (?:people|locals|residents)(?: (?:from|of|in) \\w+)?'],
        wanted: ['living (?:near\\w*|locally|close by)', 'lives (?:near\\w*|locally|close by)', '(?:a )?local (?:person|resident)', 'resident (?:in|of) \\w+'],
        first: ['(?:living|lives|live) (?:near\\w*|locally|close by|within)'],
        asked: ['where do you live', 'how far (?:away )?do you live', 'do you live (?:alone|near\\w*|close|far|in|with)', 'do you (?:own|rent) your (?:home|house|flat)'],
      },
      fr: {
        always: ['(?:devez|doit|doivent|faut) (?:habiter|resider)(?! (?:sur place|au|a l|a la|dans la cabane|dans le refuge))', 'vous habitez (?:pres|a proximite|a moins|dans (?:la region|les environs)|\\w+ (?:ou|et) (?:les |ses )?(?:environs|alentours))', "priorite aux (?:habitants|gens|candidats|personnes) (?:de |du |d'|des )\\w+"],
        wanted: ['(?:habiter|habitant|resider|residant|domiciliee?)(?: \\w+)? (?:a|dans|pres|en|au)(?: \\w+)?', 'domicile proche', '(?:candidate?s?|personnes?) (?:de la region|du canton|de la ville|du village|du coin)'],
        first: ['candidate?s? (?:de la region|du canton|de la ville|du village|du coin)', '(?:habiter|resider)(?: \\w+)? (?:a|dans|pres|en|au)(?: \\w+)?'],
        asked: ['ou habitez vous', 'habitez vous', 'ou vivez vous', 'vivez vous (?:loin|pres|dans)'],
      },
    },
  },
  {
    why: {
      en: 'What somebody earned before is private, so “{words}” cannot stay. Write what you pay.',
      fr: 'Ce que quelqu’un gagnait avant est privé, et « {words} » ne peut pas rester. Écrivez ce que vous payez.',
    },
    said: {
      en: { always: ['your (?:current|last|previous|past|present) (?:salary|pay|wages?|earnings)', 'salary history', 'your (?:last |latest )(?:\\w+ )?pay ?slips?'], wanted: ['(?:current|last|previous|past|present) salary'], asked: ['(?:how much|what) (?:did|do|were|are) you (?:earn|earning|make|paid|being paid)', '(?:how much|what) you (?:earn(?:ed)?|made?|(?:are|were) paid)', 'what (?:is|was) your (?:salary|pay|wages?|income)'] },
      fr: { always: ['votre (?:dernier|ancien|precedent) salaire', 'votre salaire (?:actuel|precedent)', 'vos (?:\\w+ )?(?:dernieres )?fiches de (?:paie|salaire)'], wanted: ['(?:dernier|ancien|precedent) salaire', 'salaire (?:actuel|precedent)'], asked: ['combien (?:gagnez|gagniez|touchez|touchiez) vous', '(?:combien|ce que) vous (?:gagn|touch)(?:ez|iez)', 'quel (?:est|etait) votre salaire'] },
    },
  },
  {
    why: {
      en: '“{words}” means something else to everybody. Write how your team works, for example “we plan the week together on Monday”.',
      fr: '« {words} » n’a pas le même sens pour tout le monde. Écrivez comment votre équipe travaille, par exemple « nous planifions la semaine ensemble le lundi ».',
    },
    said: {
      en: { always: ['cultur(?:e|al|ally) (?:fit|match)', '(?:fits?|fitting)(?: in| into| with| in with)? (?:our|the) (?:\\w+ )?culture', 'one of our kind', 'shar(?:e|es|ing) our (?:\\w+ )?culture'] },
      fr: { always: ['(?:adequation|compatibilite) culturelle', '(?:fit culturel|fit culture)', '(?:correspond\\w*|colle\\w*|adher\\w*|en phase|en accord) (?:a|avec) (?:notre|la) culture', 'partag\\w* notre culture', '(?:entre|entrez|cadre|cadrez)(?: bien| parfaitement)? (?:dans|avec) notre culture', "(?:quelqu'un|une personne|des gens) comme nous"] },
    },
  },
]

/** What is better written another way. The House decides. */
const ADVICE: ReadonlyArray<Omit<Rule, 'stops'>> = [
  {
    why: {
      en: '“{words}” sounds as if others were less welcome. Write how your team works, for example “we plan the week together on Monday”.',
      fr: '« {words} » donne l’impression que d’autres sont moins bienvenus. Écrivez comment votre équipe travaille, par exemple « nous planifions la semaine ensemble le lundi ».',
    },
    said: {
      en: { always: ['fits?(?: well)?(?: in| into| with| in with)? (?:our|the) team', '(?:right|good|perfect) fit for (?:our|the) (?:team|company)', 'team fit', 'shar(?:e|es|ing) our (?:values|spirit|mindset)'] },
      fr: { always: ["(?:s'integr\\w+|vous integr\\w+)(?: \\w+)? (?:dans|a) (?:notre |l')equipe", 'esprit maison', 'partag\\w* nos valeurs'] },
    },
  },
  {
    why: {
      en: '“{words}” leaves out everybody who learnt the work later. Write “no experience needed”, or what the person must already be able to do.',
      fr: '« {words} » laisse de côté toutes les personnes qui ont appris le métier plus tard. Écrivez « aucune expérience demandée », ou ce que la personne doit déjà savoir faire.',
    },
    said: {
      en: { wanted: ['(?:recent|fresh|new) graduates?', 'recently graduated', '(?:recent |young )?school leavers?'], first: ['(?:recent|fresh) graduates?'] },
      fr: { always: ['(?:fraichement|recemment) diplomee?s?'], wanted: ['jeunes? diplomee?s?'], first: ['jeunes? diplomee?s?'] },
    },
  },
  {
    opensWithOr: true,
    why: {
      en: 'Years say little about what somebody can do. In place of “{words}”, write what the person must be able to do, or add “or learnt elsewhere”.',
      fr: 'Les années disent peu de ce que quelqu’un sait faire. À la place de « {words} », écrivez ce que la personne doit savoir faire, ou ajoutez « ou appris ailleurs ».',
    },
    said: {
      en: {
        always: [`(?:at least |minimum |min\\. )?${NUMBER.en}\\+?(?: or more| to \\d+| \\d+)? years?(?: of|')?(?: \\w+){0,2} experience`, `experience of (?:at least )?${NUMBER.en} years`, `(?<=you (?:have|must have) (?:\\w+ ){1,6})for (?:at least|more than|over|a minimum of) ${NUMBER.en} years`],
      },
      fr: {
        always: [`(?:au moins |minimum |min\\. )?${NUMBER.fr}(?: a \\d+| \\d+)? (?:ans|annees?)(?: minimum| au moins)? d'experience`, `experience (?:\\w+ )?(?:de |d')(?:au moins |plus de )?${NUMBER.fr} ans`, `(?<=vous (?:avez|etes) (?:\\w+ ){1,6})(?:pendant|depuis) (?:au moins|plus de) ${NUMBER.fr} ans`],
      },
    },
  },
  {
    opensWithOr: true,
    why: {
      en: 'Some people have learnt the work without “{words}”. Keep it if a law asks for it. If not, add “or learnt elsewhere”.',
      fr: 'Certaines personnes ont appris le métier sans « {words} ». Gardez ces mots si une loi les exige. Sinon, ajoutez « ou appris ailleurs ».',
    },
    said: {
      en: { always: ["(?:bachelor|master)(?:'?s)? (?:degree )?in \\w+", "(?:university|college|bachelor'?s?|master'?s?) degree", 'degree in \\w+', '(?:phd|mba) (?:required|in \\w+)'] },
      fr: { always: ['(?:diplome universitaire|formation superieure|etudes superieures)', '(?:licence|master|doctorat) en \\w+', 'bac ?\\+ ?\\d'] },
    },
  },
  {
    why: {
      en: '“{words}” means something else to everybody. Write the level and the use, for example “French B2, for calls with customers”.',
      fr: '« {words} » n’a pas le même sens pour tout le monde. Écrivez le niveau et l’usage, par exemple « français B2, pour les appels des clients ».',
    },
    said: {
      en: { always: [`(?:perfect|flawless|impeccable|excellent|fluent)(?: written| spoken)?(?: and (?:written|spoken))? ${TONGUE.en}`, `${TONGUE.en} (?:perfect|flawless|impeccable|fluent)(?= ?(?:[,.;)]|$))`] },
      fr: { always: [`${TONGUE.fr} (?:parfait|impeccable|irreprochable|courant)`, `(?:parfaite|excellente) (?:maitrise|connaissance) d(?:e l'|u ) ?${TONGUE.fr}`] },
    },
  },
  {
    why: {
      en: 'Only some jobs may ask for this: “{words}”. Write which rule asks for it, and ask only the person you hire.',
      fr: 'Seuls certains métiers peuvent demander ceci : « {words} ». Écrivez quelle règle le demande, et ne le demandez qu’à la personne engagée.',
    },
    said: {
      en: { always: ['criminal record(?: check| extract)?', 'background check', 'police check'] },
      fr: { always: ['(?:extrait (?:de|du) )?casier judiciaire(?: vierge)?'] },
    },
  },
  {
    why: {
      en: 'Not everybody has a car, and some come by bus or share one. In place of “{words}”, write how far and how often the person travels.',
      fr: 'Tout le monde n’a pas de voiture, et certaines personnes viennent en bus ou à plusieurs. À la place de « {words} », écrivez jusqu’où et combien de fois la personne se déplace.',
    },
    said: {
      en: { always: ['(?:with |have |has )?(?:own|your own) car', 'car owners?'] },
      fr: { always: ['(?:votre |avec )?(?:propre )?(?:vehicule|voiture) personnell?e?', 'permis et (?:vehicule|voiture)', '(?:vehicule|voiture) (?:exigee?|indispensable|obligatoire)'] },
    },
  },
  {
    why: {
      en: 'Nobody is always free. In place of “{words}”, write the hours, and how early people know them.',
      fr: 'Personne n’est toujours libre. À la place de « {words} », écrivez les horaires, et combien de temps à l’avance on les connaît.',
    },
    said: {
      en: { always: ['available (?:at all times|at any time|any time|around the clock|24/7)', 'unlimited availability', 'always available', 'fully available'] },
      fr: { always: ['disponib(?:le|ilite) (?:a tout moment|en tout temps|totale|immediate et totale|24 ?h ?(?:/|sur) ?24)', '(?:totalement|toujours|entierement) disponible', 'grande disponibilite', 'sans compter (?:ses|vos) heures'] },
    },
  },
  {
    why: {
      en: 'People who ask for little are paid little, whatever they can do. In place of “{words}”, write what you pay.',
      fr: 'Qui demande peu reçoit peu, quoi qu’il sache faire. À la place de « {words} », écrivez ce que vous payez.',
    },
    said: {
      en: { always: ['salary expectations?', 'expected salary', 'desired salary'] },
      fr: { always: ['pretentions? (?:salariales?|de salaire)', 'salaire souhaite', 'attentes salariales'] },
    },
  },
  {
    why: {
      en: 'Everybody says “{words}” of themselves, and no quest shows it. Write what the person is trusted with, for example “counts the till alone in the evening”.',
      fr: 'Tout le monde dit « {words} » de soi-même, et aucune quête ne le montre. Écrivez ce que vous confiez à la personne, par exemple « compte la caisse seule le soir ».',
    },
    said: {
      en: { wanted: ['honest\\w*|integrity|loyal\\w*|trustworthy|ethical|cheerful|smiling|(?:a )?positive (?:attitude|energy|mindset|thinking)|sense of humou?r|good mood|optimistic|humble'] },
      fr: { wanted: ["honnetet?e?s?|integrite|integre|loyale?|loyaute|digne de confiance|souriante?|(?:une )?(?:attitude|energie) positive|sens de l'humour|bonne humeur|joie de vivre|optimiste|humble"] },
    },
  },
  {
    why: {
      en: 'Most people will not see themselves in “{words}”. Write what needs doing, for example “repairs the till when it stops on a Saturday”.',
      fr: 'La plupart des gens ne se reconnaîtront pas dans « {words} ». Écrivez ce qu’il y a à faire, par exemple « répare la caisse quand elle s’arrête un samedi ».',
    },
    said: {
      en: { always: ['rock ?stars?', 'ninjas?', 'gurus?', 'unicorns?'], sought: ['superstars?|hero(?:es)?|wizards?'] },
      fr: { always: ['rock ?stars?', 'ninjas?', 'gourous?', 'perle rare', 'mouton a cinq pattes'] },
    },
  },
  {
    why: NAMES_ONE_SEX,
    said: {
      en: { wanted: [ONE_FORM], first: [ONE_FORM] },
      fr: { always: ['femme de (?:menage|chambre)', 'homme a tout faire'] },
    },
  },
]

/** Adjectives that can mean anything, each with a task that says it better. */
const ADJECTIVES: ReadonlyArray<{ en: string; fr: string; task: Text }> = [
  { en: 'dynamic|energetic|full of energy', fr: "dynamiques?|energiques?|pleine? d'energie", task: { en: 'serves forty guests between noon and two', fr: 'sert quarante personnes entre midi et deux heures' } },
  { en: 'passionate|enthusiastic', fr: 'passionnee?s?|enthousiastes?', task: { en: 'shows visitors how the old loom works', fr: 'montre aux visiteurs comment marche le vieux métier à tisser' } },
  { en: 'ambitious|driven|go getters?|self starters?|hungry', fr: 'ambitieu(?:x|ses?)|battante?s?|fonceu(?:r|se)s?', task: { en: 'finds three new suppliers before the summer', fr: 'trouve trois nouveaux fournisseurs avant l’été' } },
  { en: 'hard ?working|diligent', fr: 'bosseu(?:r|se)s?|travailleu(?:r|se)s?', task: { en: 'packs 120 orders in a shift', fr: 'prépare 120 commandes par service' } },
  { en: 'pro ?active', fr: 'pro ?acti(?:f|ve)s?', task: { en: 'orders new filters before the last one is used', fr: 'commande des filtres avant d’avoir pris le dernier' } },
  { en: 'team players?|team spirit', fr: "(?:bon |bonne )?esprit d'equipe", task: { en: 'takes over a colleague’s round when the van breaks down', fr: 'reprend la tournée d’un ou une collègue quand la camionnette tombe en panne' } },
  { en: 'flexible(?! (?:hours|working|schedule|time))|adaptable|versatile', fr: 'flexibles?|souples?|polyvalente?s?', task: { en: 'works at the till in the morning and in the storeroom in the afternoon', fr: 'tient la caisse le matin et range la réserve l’après-midi' } },
  { en: 'reliable|punctual', fr: 'fiables?|ponctuell?e?s?|serieu(?:x|ses?)', task: { en: 'opens the shop at 6:30', fr: 'ouvre le magasin à 6 h 30' } },
  { en: 'independent|autonomous', fr: 'autonomes?|independante?s?', task: { en: 'runs the night shift alone', fr: 'assure le service de nuit sans collègue' } },
  { en: 'friendly|likeable|personable|nice', fr: 'sympathiques?|sympas?|aimables?|avenante?s?|agreables?|bon relationnel', task: { en: 'welcomes the guests and finds them a table', fr: 'accueille les clients et leur trouve une table' } },
]

/** The words of data/skills.json that people read in different ways, in the forms they take in a text. */
const AMBIGUOUS: Readonly<Record<string, Record<Lang, string>>> = {
  resilience: { en: 'resilien(?:t|ce)', fr: 'resilien(?:te?s?|ce)' },
  organised: { en: '(?:well |highly )?organi[sz]ed', fr: '(?:bien )?organisee?s?' },
  'communication skills': { en: '(?:good |strong |excellent )?communication skills|good communicator', fr: 'bon(?:ne)? communicante?|bonne communication|competences en communication' },
  motivated: { en: '(?:highly |self )?motivated', fr: '(?:tres )?motivee?s?' },
  rigorous: { en: 'rigorous', fr: 'rigoureu(?:x|ses?)' },
  'handles rush periods': { en: '(?:handles?|copes? with) (?:the )?(?:rush|rush periods?|busy periods?)', fr: '(?:gere[rz]?|gerer) (?:le |les )?(?:rush|coups? de feu|pics?)' },
}

/** Every rule for the words of a job and of an interview. */
export const RULES: readonly Rule[] = [
  ...STOPS.map((rule): Rule => ({ ...rule, stops: true })),
  ...ADVICE.map((rule): Rule => ({ ...rule, stops: false })),
  ...skills.ambiguousTerms.flatMap(({ term, ask }): Rule[] => {
    const forms = AMBIGUOUS[term.en]
    if (!forms) return []
    return [{ stops: false, why: { en: `People read “{words}” in different ways. ${ask.en} Write the task.`, fr: `Chacun comprend « {words} » à sa façon. ${ask.fr} Écrivez la tâche.` }, said: { en: { wanted: [forms.en] }, fr: { wanted: [forms.fr] } } }]
  }),
  ...ADJECTIVES.map(({ en, fr, task }): Rule => ({
    stops: false,
    why: trBoth({ en: '“{words}” can mean anything. Write what the person does, for example “{task}”.', fr: '« {words} » peut tout vouloir dire. Écrivez ce que la personne fait, par exemple « {task} ».' }, { task }),
    said: { en: { wanted: [en] }, fr: { wanted: [fr] } },
  })),
]

/** What may never stand behind a decision about a person, whoever writes it. */
export const NO_REASON: ReadonlyArray<{ why: Text; said: Record<Lang, readonly string[]> }> = [
  {
    why: {
      en: '“{words}” may not be a reason. Name a task of the job, and what you heard or read about it.',
      fr: '« {words} » ne peut pas être une raison. Citez une tâche du poste, et ce que vous avez entendu ou lu à ce sujet.',
    },
    said: {
      en: [
        'too (?:young|old)(?! fashioned)', 'in your (?:early |late |mid )?(?:twenties|thirties|forties|fifties|sixties)', '(?:younger|older) (?:person|people|applicants?|candidates?|colleagues?|one)', 'about to retire', 'at (?:(?:twenty|thirty|forty|fifty|sixty|seventy)(?: \\w+)?|[2-7]\\d)(?= ?,? you(?:r|\'|(?! \\w+ed)) )', 'your (?:young |old )?age(?! group)', '(?:younger|older) than (?:you|the (?:others|rest|team))', 'you are (?:\\w+ )?(?:younger|older)', '(?:somebody|someone|a person|a colleague) (?:younger|older)', 'digital native', '(?:would|will) (?:soon )?retire', 'your retirement', 'you will soon be (?:\\d+|fifty|sixty|seventy)',
        'your (?:(?:small|young|little|two|three) )*(?:children|kids|baby|pregnancy|husband|wife|marriage|divorce)', 'you have (?:(?:\\d+|two|three|four|five|several|small|young|little) )*(?:children|kids|a baby)', 'expecting (?:a|your) (?:baby|child)', 'your family (?:situation|status|duties|life|commitments|obligations|plans)', '(?:you are|being) (?:pregnant|married|divorced|a single (?:mother|father|parent))', '(?:young|single) (?:mother|father|parent)', '(?:mother|father) of (?:\\w+ )?(?:children|one|two|three|four|five)', 'your (?:little |small )?(?:girl|boy|son|daughter)', 'maternity', 'your (?:\\w+ )?(?:mother|father|parents)', '(?:get|gets|getting|got) married', 'as an? (?:mother|father|parent|married \\w+)', '(?:want|wants|plan|planning|hope|hoping|going|like)(?: to)? (?:have|start)(?: an?)?(?: \\w+)? (?:children|kids|baby|family)',
        `(?<=(?:accept|prefer|preferred|expect|want|wanted|need|needed|hire|choose|chose|looking for|as|being) a )${ONE_SEX.en}`, `(?<=(?:work|working) with )${ONE_SEX.en}`, `(?<=(?:like|likes|love|loves|want|wants|expect|expects|prefer|prefers|used) to (?:see|have|find|be served by|deal with|talk to) (?:an? )?)${ONE_SEX.en}`,
        'your (?:\\w+ )?accent(?! on (?!the (?:tele)?phone|calls))', '(?:has|have|with|speak with) an? (?:\\w+ )?accent(?! on)', 'your (?:nationality|origins?|roots|foreign name|passport)', '(?:with|because of|due to|given) your (?:\\w+ )?name', 'your name (?:sounds|would)', '(?:people|persons|somebody|someone) (?:who|that) (?:grew up|(?:was|were) born|comes?|is|are) (?:from )?here', '(?:different|another|other|same) (?:religion|faith|culture|nationality|origin)', '(?:you are|being) (?:a )?foreign(?:er)?', `you are not ${NATION.en}`, 'you (?:come|are) from (?:another|a different|a foreign) country', "you were(?: not|n't)? born", "(?:not|n't) from (?:here|around here)", "(?:(?:not|n't) (?:your |a |an |at )?)?(?:mother tongue|native speaker|native language|native level)",
        'your (?:health(?! and)|illness|disability|handicap|wheelchair|medical \\w+|sick leave|(?:back|knee|heart) (?:pain|problems?)|weight|size|height|figure|depression|burn ?out|diabetes|cancer|epilepsy|asthma|allerg\\w+|migraines?|therapy)', 'you (?:use|need|have|are in|sit in|came in) a wheelchair', '(?:because of|due to|for) (?:your )?(?:illness|sickness|ill health)', 'you are too (?:small|short|tall|heavy|fat|thin|weak)', '(?:off sick|on sick leave)', '(?:you are|you were|you have been|you had been|being) (?:often |long |recently )?(?:ill|sick|disabled|deaf|blind|unwell|overweight)', 'stress resistan(?:t|ce)',
        'your (?:looks|appearance|hair|hairstyle|haircut|beard|photo)', '(?:your|an?|the|with) (?:head ?scarf|hijab|veil|turban|kippah?|tattoos?|piercings?)', 'you pray', 'you (?:wear|are wearing) an? (?:\\w+ )?(?:cross|kippah?|head ?scarf|veil|turban)', 'you go to (?:the |a )?(?:mosque|church|mass|temple|synagogue)', 'your (?:religion|faith|political \\w+|union \\w+|sexual orientation)', 'you are (?:an? )?(?:active )?(?:member of |in )(?:an? |the |our )?(?:(?:trade )?union|(?:political )?party)', 'you are (?:an? )?union member', `(?:you are|being) (?:an? )?(?:${FAITH.en}|gay|lesbian|homosexual)`, 'you live (?:too )?far', 'your (?:last|previous|current) (?:salary|pay)',
        'cultur(?:e|al) (?:fit|match)', "(?:not|n't) (?:really )?fit (?:in |into |in with |with )?(?:our|the) (?:team|culture|company)", 'not one of us',
      ],
      fr: [
        'trop (?:jeune|vieux|vieille|agee?)', '(?:vous avez|dans) la (?:vingtaine|trentaine|quarantaine|cinquantaine|soixantaine)', '(?:personnes?|candidate?s?|collegues?|gens) plus (?:jeunes?|agee?s?)', "a (?:(?:vingt|trente|quarante|cinquante|soixante)(?: et une?| \\w+)?|[2-7]\\d) ans(?= ?,? vous )", 'votre (?:jeune |grand )?age', "plus (?:jeune|agee?|vieux|vieille)s? que (?:vous|les autres|l'equipe|le reste)", 'vous etes (?:\\w+ )?plus (?:jeune|agee?|vieux|vieille)', "(?:quelqu'un|une personne) de plus (?:jeune|age)", 'digital native', '(?:bientot )?a la retraite', 'votre retraite',
        'vos (?:(?:jeunes|petits|deux|trois) )*enfants', '(?<=vous avez (?:(?:des|un|deux|trois|quatre|jeunes?|petits?|\\d+) )*)enfants?', 'vous attendez un (?:enfant|bebe)', 'votre (?:bebe|enfant|grossesse|mari|femme|mariage|divorce|conjointe?)', 'votre (?:situation (?:familiale|de famille)|vie de famille)', '(?:vous etes|etant) (?:enceinte|mariee?|divorcee?|mere|pere)', '(?:jeune (?:mere|maman|papa|parent)|mere celibataire|parent isole)', "(?:mere|pere) d(?:e (?:\\w+ )?enfants?|'un enfant)", 'votre (?:petite?|fils|fille)', 'conge (?:de )?maternite', 'enfants? en bas age', '(?:vous marier|votre mariage)', 'une (?:mere|maman)', '(?:voul|voudr|souhait|envisag|prev|compt)\\w*(?: \\w+){0,2} (?:avoir|fonder) (?:des |une? )?(?:enfants?|bebe|famille)',
        `(?<=(?:accept\\w*|prefer\\w*|voul\\w*|cherch\\w*|engag\\w*|besoin d'|en tant que|etant|travailler avec)(?: pas)? ?(?:une? |des )?)${ONE_SEX.fr}`, `(?<=(?:aim|prefer|attend|voul|veul|habitu)\\w* (?:a |de )?(?:voir|avoir|trouver|parler a|etre servis? par) (?:une? |des )?)${ONE_SEX.fr}`,
        'votre (?:\\w+ )?accent(?! sur)', '(?:a|avez|avec) un (?:\\w+ )?accent', 'votre (?:nationalite|origine|passeport)', "votre pays d'origine", '(?:avec|a cause de|vu) votre (?:nom|prenom)', "(?:n'etes pas |etes )nee? (?:ici|en|a|au|aux|dans)", "n'etes pas d'ici", "(?:gens|personnes?|quelqu'un) (?:qui (?:a|ont) grandi|nee?s?|qui (?:est|sont|vient|viennent)) (?:d')?ici", '(?:autre|meme) (?:religion|foi|culture|nationalite|origine)', '(?:religion|foi|culture|nationalite|origine) differente', '(?:vous etes|etant) etrangere?', `vous n'etes pas ${NATION.fr}`, "vous venez d'(?:un autre pays|ailleurs)", '(?:pas (?:votre |de |un )?)?(?:langue maternelle|niveau natif|locuteur natif)',
        'votre (?:etat de sante|sante|maladie|handicap|fauteuil|dossier medical|poids|taille|corpulence|depression|burn ?out|diabete|cancer|epilepsie|asthme|allergie|therapie)', 'vous (?:etes|venez|vous deplacez) en fauteuil', '(?:pour|pour cause de|a cause de la|en raison de) maladie', 'vous etes trop (?:petite?|grande?|gros|grosse|lourde?|maigre)', '(?:vous etes|vous etiez|vous avez ete|etant) (?:souvent |longtemps |recemment )?(?:malade|handicapee?|sourde?|aveugle|en arret)', 'vos (?:arrets (?:maladie|de travail)|problemes de (?:dos|genou|sante))', 'resistan(?:te?|ce) au stress', 'mal de dos',
        'votre (?:physique|apparence|look|coiffure|barbe|photo)', 'vous portez (?:une?|le|la) (?:croix|kippa|voile|foulard|turban|barbe)', "vous allez a (?:la (?:mosquee|messe|synagogue)|l'eglise)", '(?:votre|vos|un|le|avec) (?:voile|foulard|hijab|turban|tatouages?|piercings?)', 'votre (?:religion|foi|engagement (?:politique|syndical)|orientation sexuelle)', `(?:vous etes|etant) (?:${FAITH.fr}|gay|lesbienne|homosexuell?e?|syndiquee?)`, 'vous habitez (?:trop )?loin', 'votre (?:dernier salaire|salaire (?:actuel|precedent))',
        '(?:adequation|compatibilite) culturelle|culture fit|fit culturel', "(?:pas|peu) (?:avec |a |dans )(?:notre |l'|la )(?:equipe|culture)", "pas l'esprit maison",
      ],
    },
  },
  {
    why: {
      en: 'An empty or a short card says nothing about a person, and no card is a grade: “{words}”. Write what you heard in the interview or read in the answers.',
      fr: 'Une carte vide ou courte ne dit rien d’une personne, et aucune carte n’est une note : « {words} ». Écrivez ce que vous avez entendu en entretien ou lu dans les réponses.',
    },
    said: {
      en: ['(?:your|the|an|one) (?:empty|blank|low|bad|poor) (?:cards?|results?|scores?)', '(?:better|worse|best|worst|good|stronger|fuller|more|fewer) (?:cards?|scores?)', '(?:fewer|too few|not enough|less) points', "(?:did not|didn't|have not|haven't|never) (?:play|finish|complete|open|do)(?:ed)? (?:the |our |all |every |any |one |both )*(?:\\w+ )?(?:quest|game|places?|stops?|chapters?)", '(?:cards?|fields?)(?: \\w+){0,4} (?:stayed|remained|left|are|is|was|were) (?:empty|blank)', '(?:quest|game) (?:showed|shows|says|said|told|proved|proves)', '(?:better|worse|well|badly|poorly) in (?:the|our|your) (?:quest|game)', '(?:cards?|results?)(?: (?:for|about|on|of)(?: \\w+){1,5})? (?:is|are|was|were|being) (?:not |too |rather |quite |very )*(?:empty|blank|low|bad|poor|good|better|worse|average)', '(?:your|the|an?) (?:\\w+ )?(?:scores?|ranking|rank)(?! sheet)', 'your (?:total|percentage)', 'you (?:scored|ranked)'],
      fr: ['cartes? (?:trop )?(?:vides?|basses?|mauvaises?|faibles?)', '(?:meilleure?s?|moins bonn?e?s?|bonnes|mauvaises|pires|moins de|plus de) (?:cartes?|scores?)', '(?:moins|trop peu|pas assez) de points', "n'avez pas (?:joue|termine|fini|ouvert|fait) (?:a |la |le |les |notre |tous les |toutes les )*(?:\\w+ )?(?:quete|jeu|lieux?|etapes?|chapitres?)", '(?:cartes?|cases?)(?: \\w+){0,5} (?:restees? |sont |est |etaient |etait )+(?:vides?|blanches?)', '(?:quete|jeu) (?:a montre|montre|dit|a dit|prouve|a prouve)', '(?:mieux|moins bien|mal|bien) (?:reussi|joue|fait) (?:a |dans )?(?:la quete|le jeu|au jeu)', "cartes?(?: (?:pour|sur|de)(?: \\w+| l'\\w+){1,5})? (?:n')?(?:est|sont|etait|etaient) (?:pas |trop |plutot |assez |tres )*(?:vides?|basses?|mauvaises?|faibles?|bonnes?|meilleures?|moyennes?)", '(?:mauvais|faibles?) (?:resultats?|scores?)', '(?:votre|le|un) (?:\\w+ )?(?:score|classement)', 'votre (?:total|rang|pourcentage)', 'vos (?:scores?|points)'],
    },
  },
]

/**
 * Words that come near such a ground. "You taught children" may be a fine reason and "you have
 * children" never is, and no list of phrases tells the two apart every time. So these stop
 * nothing: the decider is asked to look at the sentence again.
 */
export const NEAR_A_GROUND: ReadonlyArray<{ why: Text; said: Record<Lang, readonly string[]> }> = [
  {
    why: {
      en: '“{words}” can be about age, family, origin, health, looks or faith, and none of these may decide. If you mean the work, leave it. If you mean the person, name a task of the job in its place.',
      fr: '« {words} » peut toucher à l’âge, à la famille, à l’origine, à la santé, à l’apparence ou à la religion, et rien de tout cela ne peut décider. Si vous parlez du travail, gardez ces mots. Si vous parlez de la personne, citez plutôt une tâche du poste.',
    },
    said: {
      en: [
        '(?:young|old)(?:er|est)?', 'ages?|aged', '(?:twenties|thirties|forties|fifties|sixties)', 'retir\\w+|pension\\w*', 'generations?', '(?:grand ?)?(?:mothers?|fathers?|parents?)|mums?|dads?|cousins?|child(?:ren)?|kids?|bab(?:y|ies)|pregnan\\w+|famil(?:y|ies)|marr(?:y|ied|iage)|wife|husband|divorced|single', '(?:more )?years (?:ahead|in front|before) (?:of )?(?:you|them|him|her)', `${SEX.en}`,
        'accents?|foreign\\w*|nationalit\\w+|passport|origins?|born|mother tongue|native|swiss|european|african|asian|arab', 'ill|illness\\w*|sick\\w*|hospital|limp|health\\w*|disab\\w+|handicap\\w*|wheelchair|depress\\w+|therapy|allerg\\w+|overweight', 'your (?:back|knees?|heart|eyes|hands|legs|body)', 'appearance|beards?|hair\\w*|tattoos?|piercings?|head ?scar(?:f|ves)|veil|turban|pretty|handsome',
        'church|mosque|synagogue|pray\\w*|religi\\w+|faith|christian|catholic|muslim|jewish|protestant|politic\\w*|(?:trade )?unions?|gay|lesbian', '(?:live|lives|living) (?:too |so |very )?(?:far|near|in|at|an?|outside)', '(?:fit|fits|fitting) (?:in|into|with)|like us|one of us',
      ],
      fr: [
        'jeunes?|age|agee?s?|vieux|vieille', '(?:vingt|trent|quarant|cinquant|soixant)aine', 'retraite|generations?|annees devant', '(?:grands? )?(?:meres?|peres?|parents?)|cousine?s?|mamans?|papas?|enfants?|bebes?|enceinte|grossesse|famil\\w+|mari(?:ee?s?|age|er)?|epou(?:x|se)|divorcee?|celibataire|conjointe?', `${SEX.fr}`,
        "accents?|etrang\\w+|nationalite|passeport|origines?|langue maternelle|suisses?|europeen\\w*|africain\\w*|asiatique|arabe|nee? (?:ici|en|a|au)", 'maladi\\w+|malades?|hopital|boitez|sante|handicap\\w*|fauteuil|depress\\w+|therapie|allergi\\w+|surpoids', 'votre (?:dos|coeur|corps)|vos (?:genoux|yeux|mains|jambes)', 'apparence|barbe|cheveux|coiffure|tatouages?|piercings?|voile|foulard|turban',
        "eglise|mosquee|synagogue|priere|religi\\w+|foi|chretien\\w*|catholique|musulman\\w*|jui(?:f|ve)|protestante?|politiques?|syndi\\w+|homosexuel\\w*", 'habit(?:ez|er)|trop loin', "integr\\w+|comme nous|des notres|correspond\\w* pas",
      ],
    },
  },
  {
    why: {
      en: 'The quest opens a talk and decides nothing. If your reason rests on “{words}”, write in its place what you heard in the interview or read in the answers.',
      fr: 'La quête ouvre une discussion et ne décide rien. Si votre raison s’appuie sur « {words} », écrivez plutôt ce que vous avez entendu en entretien ou lu dans les réponses.',
    },
    said: { en: ['quests?|cards?|played|(?:the|our|your) game', 'scores?|not filled in'], fr: ['quetes?|cartes?|joue(?:e|r|z)?|(?:le|notre|votre) jeu', 'scores?|pas remplie?s?'] },
  },
]

/** What a job may need and an interview must not rate: somebody's body and somebody's character. */
export const NOT_TO_RATE: ReadonlyArray<{ why: Text; said: Record<Lang, readonly string[]> }> = [
  {
    why: {
      en: '“{words}” is about somebody’s body, and nobody may be rated for that. Describe the work under its facts, for example “lifts sacks of 20 kg, about thirty a day”.',
      fr: '« {words} » parle du corps, et personne ne doit être noté là-dessus. Décrivez le travail parmi ses faits, par exemple « soulève des sacs de 20 kg, une trentaine par jour ».',
    },
    said: {
      en: ['(?:physical |muscular |body )?(?:strength|stamina|endurance|fitness)(?! of)', '(?:near|far|colou?r|night|good|perfect|sharp) (?:vision|eyesight|sight)', 'eyesight', '(?:good )?hearing(?! aids?)', '(?:hand steadiness|steady hands?)', 'body coordination', 'bending(?: and reaching)?', 'tracking moving objects', '(?:good )?physical (?:condition|shape|ability)'],
      fr: ['(?:force|resistance|endurance|condition|forme) (?:physique|musculaire)', 'endurance', 'vision (?:de pres|de loin|des couleurs|nocturne)', '(?:bonne |acuite )(?:vue|vision|visuelle|ouie)', '(?:stabilite de la main|main sure)', 'coordination des mouvements', 'souplesse du corps', "suivi d'objets en mouvement"],
    },
  },
  {
    why: {
      en: '“{words}” describes a character, and an interview cannot rate that. Write what the person does, for example “welcomes guests who arrive late and tired”.',
      fr: '« {words} » décrit un caractère, et un entretien ne peut pas le noter. Écrivez ce que la personne fait, par exemple « accueille des clients qui arrivent tard et fatigués ».',
    },
    said: {
      en: ['self confidence', 'optimism', 'humility', '(?:liking|likes?|loves?|enjoys?) (?:the )?(?:contact with )?people', 'sociab\\w+', 'extr[ao]vert\\w*', 'outgoing', 'charisma\\w*', 'personality', 'character', 'honesty', 'integrity', 'loyalty', 'sense of humou?r'],
      fr: ['confiance en soi', 'optimisme', 'humilite', '(?:gout|sens) (?:du|des) contacts?(?: humains?)?', 'sociab\\w+', 'extravert\\w*', 'charisme', 'personnalite', 'caractere', 'honnetete', 'integrite', 'loyaute', "sens de l'humour"],
    },
  },
]
