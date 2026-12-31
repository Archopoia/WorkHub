import type { Row } from '@/hiring/lexicon'
import type { FacetId } from '@/science/taxonomy'

/**
 * How people who hire write about the skills on the compass, in the notation of lexicon.ts.
 * Curiosity and keeping one's word are missing on purpose: nobody may ask a quest about them, see
 * words-limits.ts.
 */
export interface SkillRow extends Row {
  facet: FacetId
}

/** The skill itself is written. */
export const SAID: readonly SkillRow[] = [
  {
    facet: 'cause',
    en: `
      problem solving/solver, solve … problem/issue/puzzle/riddle, troubleshoot*, trouble shooting, root cause, fault finding
      =analytical/=analytic, analytically, logical thinking/reasoning/mind/approach, think logically, critical analysis
      diagnos*, =debug/=debugging, investigat*, get to bottom, what went wrong, what … caused/causes/causing
      find/figure/work (out) why, understand/ask why, find/look … cause/reason/culprit, narrow … down
      identify/trace/isolate/locate … cause/fault/problem/source/issue, why … stop/fail/break/happen/jam/leak/wrong
      where … come/came/coming from, follow … thread/trail, back to where, dig … until/deeper/into
      get/find … root, what … behind, stop/prevent … happening again/back, trace/track/follow … back to, track/hunt … down … error/fault/bug/cause/mistake/leak/problem, know where to look, figure/work/find (out) what/how/where … wrong/break/stop/happen/fail, recurring fault/problem/error/issue/failure, sort … out … problem/issue/fault/wrong, =logical/=logically
      look into … why/what, work/figure/find out … which/who/where, discrepanc*, go through … until … know/find
      what really happened, find/work out what … happened, go … find out, what … gone/went wrong, where … error/mistake/fault/leak/noise … come/comes from, until … know/knows why, rule … out … cause, t/not/nothing add up, pinpoint*, retrace*, why … broke/broken/failed/stopped, what caused, hunt … down … fault/bug/error
      find/locate/trace … fault, one variable/factor/parameter … time/run, change … one … variable/factor/thing … time, cause … t/not/never … where, obvious answer/explanation/cause … wrong
      change _ one/single … variable/factor/parameter
      =detective/=detectives, see … what … does/happens/changes
      nose for, instinct for … fault/problem/error
      find/finds/finding/figure/figures/work/works out … why
      nobody/no/anybody/anyone … idea/clue … why, idea/clue why, stop/stops/gone/fixed/solved … for good, for good … not just/only
      =identify/=identifies/=identifying/find/finds/spot/spots/uncover/uncovers/detect/detects … bottleneck/bottlenecks/inefficiency/inefficiencies/gap/gaps, corrective action/actions/measure/measures, analys*/analyz*/investigat* … failure/failures/fault/faults/incident/incidents/defect/defects/deviation/deviations/outage/outages, work/works/worked/find/finds/found/know/knows … reason/reasons/cause/causes, find/finds/found … source … error/leak/noise/problem/fault/smell
    `,
    fr: `
      résolution _ problème/incident/panne, résoudre/résout/résolvez/résous … problème/incident/panne/énigme, dépann*, diagnosti*
      esprit analyse/analytique/logique, analytique, capacité/compétence/aptitude/sens … analyse, raisonnement logique, analyse _ cause, cause racine
      =débogage/=déboguer/=debugger, investigat*, =enquêter/=enquêtez/=enquêteur/=enquêtrice, aller/va au fond, ce qui cloche
      compren*/chercher/trouver/savoir/sait pourquoi, pourquoi … panne/arrêt/arrête/bloque/marche/fonctionne
      trouver/chercher/isoler/identifier/remonter … cause/origine/panne/source/coupable, identifi* … problème, identifi*/détect* … dysfonctionnement
      d où … vient/viennent/provient/proviennent, remont* … fil/source/origine, creus* … jusqu
      remont* … piste, savoir … où … regarder/chercher, traqu*/pist* … écart/erreur/panne/bug/problème/défaut/origine, compren*/trouver/chercher/devin* ce qui … lâché/cassé/coinc*/bloqu*, où ça … dérap*/cloch*/coinc*/bloqu*/cass*/trompe/trompé, panne/problème/erreur/incident/défaut récurrent*, panne/problème/erreur/incident/défaut … revien*/répèt*, éviter/pour que … reproduis*, cartésien*, esprit déductif, énigme
      trouver/chercher/compren* … laquelle/lequel/quelle … cassé/gâché/faussé, ce qui … va/vont pas, trouver … écart, où … écart, chercher/trouver … ce qui … cloche
      ce =qui … s est … passé, ce =qui cloche, d où vient/viennent, cherch* … pourquoi, remont* … source/origine/fil, exclu*/élimin* … cause/hypothèse/possibilité, compren* … pourquoi, trouv* … faille/fuite/coupable/erreur, ne/n … colle pas, mettre … doigt
      chercher/cherche/cherchez … panne/défaut, une variable/chose … fois, cause … pas … là/où, chang* … une … variable/chose … fois
      =détective/=détectives, voir … ce que … donne/change/devient
      flair, du nez pour
      =troubleshooting
      idée/idées … raison/pourquoi/cause, arrêt*/résol*/régl*/répar* … pour de bon, sait … raison/cause
      identif*/trouv*/repér*/détect* … goulot/goulots/blocage/blocages/inefficacité/inefficacités, action/actions/mesure/mesures corrective/correctives, analys*/examin* … échec/échecs/panne/pannes/défaillance/défaillances/incident/incidents/anomalie/anomalies/écart/écarts/erreur/erreurs, savoir/trouv*/compren*/cherch*/sait … d où … vient/viennent/sort/sortent/provient, trouv*/cherch*/connaître … raison/raisons/origine, trouv*/cherch* … source … erreur/fuite/bruit/problème/panne/odeur
    `,
  },
  {
    facet: 'systems',
    en: `
      system/systems/strategic thinking, strategic vision/mindset/thinker, think … system/systems/strategically, systemic thinking/approach/view, whole system, big picture, holistic*, end to end view/vision
      process control, process/production monitoring, monitor … process/line, side effect, knock on effect, manage _ complexity, understand … complexity
      steer … process/system/plant, keep … balance, interdependenc*, how everything/things fit/connect/affect/hang
      change … hit/affect/cause/mean/do … next/other/others/rest/else, effect/effects … later/elsewhere, long term effect/consequence
      how … affect/influence/depend, how … fit/hang/work together, depend … each other, depend … one another, balance/balancing … heating/water/power/load/flow/pressure/grid/plant/supply, whole/entire picture/chain/flow, ripple effect
      affect/influence … each other, affect/influence … one another, change/happens … further/elsewhere/downstream
      keep … temperature/pressure/level/humidity … steady/stable/constant/right, fine tune/tunes/tuning, change one thing … write/note/see
      change/touch … one … thing … other/others … change/move, everything … connected/linked/depends
      wait/waits … days/hours … see … what … happens/does/changes
      what depends on what, what … depend … on/upon, what … influence/affect … what
      change/affect … everything/all … around/else, change … rest/everything/others
      turn/turns/turning … up or down, turn/turns/turning up/down … before, effect/effects/result/results … hours/days/weeks/months later, only … see/shows/show/felt … hours/days/weeks/months later, hours/days/weeks later … effect
    `,
    fr: `
      pensée systémique, vision/pensée/esprit/sens stratégique, vision/vue/approche globale/ensemble/transverse/transversale/systémique/holistique/360
      effet bord/domino/secondaire, répercussion, interdépendance, gestion _ complexité, compren* … complexité, équilibre … système
      pilot* _ process/processus/procédé/installation/système/ligne, conduite procédé/installation
      changement/changer/modifi* … effet/conséquence/répercussion/impact, effet/conséquence/impact … sur … reste/suite/autres
      ce que/qu … provoque/entraîne/déclenche
      comment … influen*/affect*/dépend*/agi* … sur/uns/autres, comment … dépend*/tenir … ensemble/uns, comment … chang* … touch*/affect*/influen*, dépend* … uns/unes … autres, équilibr* … chauffage/eau/électricité/charge/réseau/débit/énergie, conséquence … ailleurs/tard/loin
      agi* … uns … autres, influen* … uns … autres, change … ailleurs/loin/aval/amont, ce qui … change … ailleurs/loin
      maintenir/maintient/maintenez … température/pression/niveau/humidité … stable/constant/constante, régul* … température/pression/débit/niveau, effet … chaîne/domino/secondaire, régler/règle/réglez finement
      touch*/chang* … une chose … autre/autres … boug*/chang*, tout … lié/tient
      attend* … jours/heures … voir … ce qu … donne/change
      qui dépend* … quoi/autre, ce qui influence/agit/joue … sur, ce qui dépend* … de
      changer … tout … autour/reste, changer tout
      effet/effets … heures/jours/semaines/mois … tard/après, effet … plus tard, augment*/baiss*/ouvr*/ferm*/régl* … avant que/qu … déborde/vide/trop/chauffe/surchauffe
      effet/effets … … tard/après/lendemain
    `,
  },
  {
    facet: 'judgement',
    en: `
      critical thinking/thinker/mind, think critically, judgement/judgment, judge/assess/read … situation, common sense, good sense, discernment, sense _ proportion
      decision making, make/take … decision, decisive*, sound decision, reach/support/drive … =decision/=decisions, decide … with/without … information/facts, decide … what to do, know … what to do
      risk assessment, assess/weigh/evaluate/judge … risk, weigh … evidence/option/pros/facts/up, assess/evaluate … information/fact/evidence
      incomplete/partial/limited/imperfect/half/missing … information/data/facts/picture, challenge assumption, know when to
      detect _ bias, fact … opinion
      make … difficult/tough/hard/right/judgement/judgment/that call/calls, difficult/tough/hard/judgement/judgment call/calls/decision/choice, good/sound call, decide … spot/moment, =sensible, assess … situation/condition/damage/state/urgency/severity, without all … facts/information, when _ doubt, safe enough
      decision … needed, what … worth, worth … doing/it … not, not enough information/facts, choose … between … and
      dare/able/know … say no
      decide _ whether/if, has/have to decide … spot/alone/quickly/fast/there, know/knows when to … call/stop/ask/say/step/wait/leave, own judgement/judgment, tell/tells … serious … from, how serious/bad/urgent, what … true/false/believe
      form … own … opinion/view/picture, own opinion/view, decision/decisions … to make/take, no rule/rules/manual … everything/every case, grey area/areas/zone, black _ white, half … information/facts/picture
      tell/tells/see/sees/know/knows … difference between, tell/tells … apart, difference between … who/those
      compare … option/variant/solution/alternative/version, recommend … one/best/option/solution, within seconds
      know/knows/tell/tells/see/sees/sense/senses … whether/if something/someone/somebody … wrong/ill/serious/off
      settle/settles/decide/decides/sort/sorts … himself/herself/themselves/alone/=own … when/if, say/says … yes or no, how certain/sure … is/are/he/she/they
      never/no/t/not … right answer/answers, half … evidence/story … decide/decides/choose/chooses
      never/not/t have/has/know/knows … all … facts/information/details
    `,
    fr: `
      esprit/sens/analyse critique, =jugement, =juge/=juger/=jugez … situation, discernement, bon sens, faire part choses, savoir/sait quand
      prise … décision, prendre/prend/prenez/prends/prendrez … décision, décisionnel, =trancher, savoir/sait/capable _ décider, décider … seul/seule, éclair* … décision
      prise/prendre/prend/avec/avoir/avez _ recul, évaluation _ risque, évaluer/peser/pèse/mesurer … risque/option/enjeu, peser/pèse … pour contre
      information/info/donnée … incomplète/partielle/manquante, moitié … information/info, évaluer/peser/pèse … information/source
      =tranche/=tranchez/=tranchent/=tranchera quand/entre/si/seul/seule, décid* … moment/champ, décid* seul/seule/vite, avis divergent/divergents/contraire/opposé, évaluer/évalu*/appréci* … situation/gravité/état/urgence/dégât, mesurer … conséquence, bon/bonne jugement/décision, jugeote
      vaut/valoir _ peine, jamais/pas … toutes … information, décision … sans, choix … difficile, devoir … choisir
      oser/savoir … dire non
      décider/décide/décidez =si/=s, savoir/sait/sachez quand … appeler/arrêter/demander/dire/attendre/laisser, faire/fait … part … choses, tranch*, juger/juge/jugez =si, démêl* … vrai, ce qui … vrai/faux/crédible
      propre avis/opinion/jugement, décision/décisions … prendre/tomber, pas … règle … tout, zone grise, noir ou blanc, moitié … informations, moitié =du =dossier, dossier/dossiers incomplet/incomplets
      différence entre … celui/ceux/qui, distinguer/distingue … celui/ceux/vrai/grave
      comparer … variante/option/solution/alternative/version, recommander … une/meilleure/solution, en quelques secondes
      sait/sent/voit/voir/remarque/juge/juger … si quelque chose … pas/cloche/grave/anormal, sait/voit/juge/juger … si … grave/sérieux/urgent/urgence
      oui ou non, quel point … sûr/sûre/certain/certaine
      moitié … élément/éléments, faut/doit … quand même/malgré/pourtant … choisir/décider/trancher, jamais/pas … bonne réponse
    `,
  },
  {
    facet: 'sequencing',
    en: `
      =planning, plan … ahead, plan _ =work/project/day/route/schedule/week/event/activity/task, =plan/=plans the/his/her/your/our/their, plan and organise, think ahead, anticipat*
      step by step, methodical*, structured approach/way/manner/thinking/mind, schedul*, organise … event/schedule/workload/workflow/work/day
      break … down/step/task/phase, work breakdown, retro planning, manage … dependency, sequenc*
      right/correct/logical/sensible/best/good order, order … makes/make sense, order _ work/works/steps/things, work/works/plan backwards, back from … date
      draw/set … up … plan/schedule/rota/timeline/timetable/programme/program/agenda/itinerary/roster, so that … wait
      which/what … before … which/what, which step, come before/after, week/month/day/season/step ahead, week/month/day/season in advance, prepare/organise/think … ahead, prepare/organise/think … in advance, order in which, so that … ready/time, organise … week/month/season/shift/session/course/party/wedding/exhibition/class, plan everything
      evening/day/night/week before, prepar* … before, in steps, step/steps/phase/phases … date/dates, one step ahead
      coordinate … mason/electrician/plumber/roofer/carpenter/trade/contractor/subcontractor/delivery
      everything … ready … by/at/when/before, right order, order … make/makes sense, what … next … after, have … ready … before, out … door by, plan/plans/planning ahead, week/day/month ahead, in advance, count/work … backwards/back from, back to back
      line/lines/lining … up … supplier/florist/band/caterer/trade/speaker/venue/delivery/guest, double book*, one thing slips, order matters, order … matters/counts, nobody … in … way, first … then … then, have/has … ready … when/before
      plan/programme/program/schedule for every/each, hour by hour, day by day
      one after … other … without/no … gap/gaps, without … gap/gaps, everything … follow/follows on
      work/works/working/plan/plans … way back … from
      exact/strict/logical/precise order
    `,
    fr: `
      planifi*, =ordonnancer/=ordonnancement, méthodi*, étape par étape, esprit/sens/avec méthode, approche/esprit structuré, =structuré/=structurée, anticip*, enchaîn*
      gérer/gestion/tenir/suivi/suivre/établir/élaborer/construire/construit/faire/fait _ planning/calendrier/horaire, rétroplanning, rétro planning, fixer … calendrier/étape/jalon
      découp* … étape/tâche/phase/travail/projet, organis* … travail/journée/événement/projet/chantier/=tournée/=tournées/semaine/activité/agenda
      dans … bon/bonne/meilleur ordre, ordre … travaux/chose/opération/étape, ordre où, prépar* … étape, pour que … attende*
      choisi* … chemin/itinéraire/parcours, trouver … chemin/itinéraire/parcours
      quel/quelle étape/opération/tâche, avant quel/quelle, doit/doivent venir avant/après, ce qui vient avant, qui vient avant … quoi, semaine/mois/jour/étape =à =l =avance, prépar*/organis* … =avance, prévoir … chose/suite/étape/temps/matériel/avance, prévoyan*, ordre … passage/arrivée/étapes, coordonn* … ordre/livraison/chantier/corps/intervention, organis* … mois/saison/séance/cours/mariage/exposition/fête/service, pour que … prêt/prête/prêts, une étape … avance
      prépar* … =veille, =veille =au =soir, dès =la =veille, prépar* … avant, en étapes, étape/étapes/phase/phases … date/dates
      coordonn* … maçon/électricien/plombier/couvreur/charpentier/métier/artisan
      tout … prêt … à/avant/quand, bon ordre, d abord … … ensuite/puis … … puis/ensuite/enfin, à avance, ce qui vient … après/ensuite, compter/remonter/partir … rebours, tout … prêt
      ordre … compte/important, =tout glisse, marche* … sur … pieds, tout … prêt … quand
      établi* … menu/ordre/programme/calendrier/planning/horaire/plan/=tournée/=tournées/liste
      heure par heure, jour par jour, minute par minute, prévoir … ce qu … faire/fera/feront
      tout … suivre/suit/suivent/enchaîner/enchaîne/enchaînent … trou/temps/heure/accroc, suivre/suivent/enchaînent … sans trou/accroc
      remont* … depuis/partir … jour/date/fin/fête/ouverture
      [structuration], sens/esprit/capacité … structuration
      ordre précis/exact/logique/strict
    `,
  },
  {
    facet: 'prioritising',
    en: `
      prioriti*, priority, time management, manage … time/workload, multitask*, multi task*, juggl*, triage, sense _ urgency
      several/many/multiple/various/two/three/four/five … =at once, several/many/multiple/various/two/three/four/five … parallel/simultaneously, several/many/multiple/various/two/three/four/five … same time
      competing/conflicting demand/priority/deadline/request, handle/manage/balance … multiple/several/=competing/=conflicting
      what/who/which … first, most important … first, what matters, what/which … wait, what to drop/leave/postpone, what/which … urgent, urgent … wait
      what … today … tomorrow, wait … tomorrow, get … done … first/today, who … first/next, everything … important/urgent, keep … several/multiple/many … going/moving/running, manage/handle/run … several/multiple/many … project/task/client/case/file, more work than, order of importance/priority/urgency, important … less important/unimportant/secondary
      pick/choose/select … matter/matters/urgent/important, what … left until, leave until later/tomorrow, matter/matters most
      say/saying/says/said … no to … rest/less/some, what … can wait, can wait … tomorrow/until, not everything … can/done/possible/fits, first things first, what matters most, what … drop/drops/leave/leaves, more … than … hours/time/hands
      where/what … start with, where to start, who gets … first/next, can t do … everything, never finish … everything, t/not … everything … today
      reshuffl*, who … waiting/waited longest, all … at once
      what/which/who … cannot/t/not wait
      # … that matter/count, # most important, put/puts/putting … important/urgent … top/first, important … on top
      which one/ones/call/case/first … do/does/would/should … pick/take/do/start/answer/choose
    `,
    fr: `
      prioris*, priorité, prioritaire, gestion/gérer _ temps, multitâche, multi tâche, jongl*, hiérarchis*, sens _ urgence, tri/trier … urgence
      plusieurs/différents/différentes/nombreux/nombreuses/deux/trois/quatre/cinq … parallèle/simultanément/front, plusieurs/différents/différentes/nombreux/nombreuses/deux/trois/quatre/cinq … même temps
      plusieurs/différents/différentes/deux/trois/quatre/cinq … =à =la fois, mener/gérer/conduire/traiter … front
      ce/qui/laquelle/lequel/quoi/quel/quelle … premier/abord, ce qui/que … urgent, quel/quelle … urgent/attendre, ce qui … attendre, peut/peuvent (pas) attendre, ce qui compte, ce qui … important, plus urgent
      gérer/organiser _ charge _ travail
      ce … aujourd … demain, attendre … demain, faire … aujourd, qui passe … premier/abord/avant, tout … important/urgent, distinguer/séparer/séparez … urgent/important/secondaire, ordre _ importance/priorité/urgence, plusieurs/nombreux … dossier/projet/tâche … même/parallèle/front/fois, gérer/mener/suivre … plusieurs/nombreux/différents … dossier/projet/tâche/client, passer avant … reste, important … moins important/secondaire
      choisi*/trier/repér* … qui compter, choisi*/trier/repér* … urgent/urgents/urgentes/important, laisser … pour … demain/tard/semaine, ce qu … laisser
      =ce =qui … =en =premier
      dire/dit/dites … non … reste/autres/moins, ce qui _ attendre, tout … ne peut … fait/faire, plus de … que … temps/heures/bras/mains, ce qui compte vraiment, remettre/remet/remettez … demain/plus tard
      par quoi/où commencer/commence, quoi commencer, qui passe … premier/avant/abord, peut pas … tout … faire, pas … tout … faisable, jamais … bout … liste
      projet/dossier/chantier/tâche/commande/chose/affaire/livre/client … à la fois, projet/dossier/chantier/tâche/commande/chose/affaire/livre/client … en même temps, projet/dossier/chantier/tâche/commande/chose/affaire/livre/client … en parallèle, projet/dossier/chantier/tâche/commande/chose/affaire/livre/client … de front, suivre/gérer/mener … à la fois, suivre/gérer/mener … en même temps, suivre/gérer/mener … en parallèle, suivre/gérer/mener … de front
      qui attend … longtemps, réorganis* … quand/si/lorsque, arriver/débarqu* … un coup
      =multitasking/=multitask
      # … importants/importantes/urgents/urgentes … dessus/abord/premier, met/mettre/mets … important/importants/importantes/urgent/urgents … dessus/abord/premier/haut, # … qui comptent
      lequel/laquelle/lesquels/lesquelles … prend/prends/prenez/prendre/abord/premier/choisir/choisit/répondre
    `,
  },
  {
    facet: 'resources',
    en: `
      budget manag*/control/planning/responsibility/stewardship, manage/control/keep/stick/stretch/respect/hold … budget, tight/small/limited budget, budget … tight/small/last, within/on budget
      stock manag*/control/level/rotation/taking, in stock, inventory, resource allocation/management/planning, allocate … resource/budget, manage … resource/supplies/stock/material
      cost conscious/awareness/control/saving/effective, cost … control/down/low, reduce/avoid/cut/limit … waste/cost/consumption, save/saving/saves … energy/money/water, food waste, supply management, financial acumen
      make … =last, =to =last, run out, never/not/t/without run out, throw … away, watch … cost/spending/budget, with … money … have/left
      just enough, no/nothing/less/little … waste/wasted, go/going to =waste, eye … cost/spending/budget/stock/expense/expenses, stock/supplies/money/food/material … last until/through/till, get by with/on, make … go further/round, stockroom, storeroom, responsible … stock/ordering/purchasing/supplies, allocate … staff/people/equipment/material/room/vehicle/time/money/space/seat/bed, divide/share/split … staff/equipment/material/money … between/across/among, reorder*, =thrifty, frugal*, economical*, within … means
      fixed/limited/small sum/amount, plan/count/stretch … what … left, leftover*, nothing/little/less/no … throw away, only … what … needed, make it work with
      t/not/never/without/less throw/throwing/thrown … away, t/not … half … away, budget … t/not/never … move/grow/stretch, as little/few … as possible … waste/left/cost, make/makes … last/stretch, keep … cost/costs/spending … down/low, little money, leftover/leftovers
      money … tight/short, not/t … much/enough money, with … # euros/francs/pounds/dollars … meal/head/person/child
      neither too much nor, too much … too little, too many … too few, last … through/until/till … winter/month/week/year/season/end, run/runs/running out
      too little … too much, not too much … too little, neither too much … too little, order/orders/ordering … too little/much/many
      eliminat*/reduc*/avoid*/cut*/minimis*/minimiz* … waste, every/each euro/franc/cent/penny/pound/dollar … count/counts/matter/matters, money … thin/tight/scarce/short, watch/watches … every/each … euro/franc/cent/penny/pound/dollar
    `,
    fr: `
      gestion _ budget/budgétaire/stock/approvisionnement/ressource, gérer/suivre/suit/tenir/tient/respecter/maîtriser/surveiller … budget/stock/approvisionnement/ressource/inventaire/coût/dépense
      petit budget, budget … serré/limité/petit/tenir/suffi*, suivi budget/budgétaire, allocation _ ressource, maîtrise _ coût, rupture _ stock, anticip* … rupture, sans/jamais/aucune/éviter … rupture, sans/pas/jamais/zéro … gaspill*, jamais/pas … =à =court =de/=d, =à =court =de/=d
      réduire/limiter/éviter/optimiser … coût/gaspillage/perte/dépense/ressource/stock, réduire/limiter/surveiller/maîtriser … consommation/énergie, consommation … surveiller/réduire/maîtriser, sens _ économie, économe, gaspillage, approvisionnement, inventaire, jeter … moins (possible)
      compter … provision/stock, pour que … suffi*, de quoi payer/tenir/finir
      juste ce qu … faut, juste … nécessaire, rien … perd*/jeter/jeté/gaspill*, gaspill*, œil … coût/dépense/stock/budget/consommation, stock/réserve/argent/provision … tenir/dur*/suffi* … jusqu, faire durer, économat, responsable/chargé … stock/économat/approvisionnement/inventaire, répart* … personnel/matériel/véhicule/budget/moyens/salle/ressource/argent, parcimonie, peu/petit … budget, chaque sou
      somme fixe/limitée/modeste, =restes, achet* … qu … faut, rien … jeter/perdre, pas plus … nécessaire
      moins … jeter/jeté/restes/pertes/déchets, ne/sans … jeter/jette/jetez, budget … ne … bouge/augmente/suffit, au plus juste, sans gaspill*, tenir … jusqu … fin _ mois/saison/année, peu _ argent
      argent … compté/manque/rare, pas … beaucoup … argent, # euros/francs/centimes … repas/tête/personne/enfant
      ni trop ni, trop … trop peu, fonds _ tiroir, tenir … jusqu … mois/hiver/saison/année
      trop peu … trop, ni trop … ni … peu, command* … trop/assez
      évit*/rédui*/limit*/élimin* … gaspillage/gaspillages/perte/pertes, chaque euro/franc/centime/sou … compte, pilotage/suivi/gestion/maîtrise … financier/financière/marge/marges/budget/budgets/coût/coûts/dépense/dépenses/trésorerie, argent … rare/compté/juste/serré
      surveill*/compt*/regard* … chaque … franc/francs/euro/euros/centime/centimes/sou/sous/dépense
    `,
  },
  {
    facet: 'precision',
    en: `
      attention _ detail, detail oriented/focused/minded/driven, eye _ detail/error/quality/defect, every detail, keen eye, pay … attention
      =accuracy/=accurate/=accurately, precis*, =exact/=exacting/=exactness, meticulous*, thorough*, careful*, neat*, perfectionis*, proofread*, quality conscious
      error free, =no/=zero/=without/=few/=free error/mistake/typo/defect, spot/catch/detect/find/notice … error/mistake/defect/typo, spot/catch/detect/notice … fault, spot/catch/find/notice/see … t/not fit/right/belong/normal
      double check*, check … twice/fact/accuracy/completeness/correct, check … every/each, verify … accuracy/completeness/correct, every/each … right, line by line, second source
      to _ gram/millimetre/millimeter/penny/cent/degree
      every/each … correct/exact/accurate, every/each figure/number/digit/comma/gram/screw/label/entry/measurement/cent/penny, must/has/have to be correct/exact/accurate/perfect/spot, spot/catch/find/notice … … wrong/missing/odd/incorrect/mismatch, see … wrong/missing, sharp/trained/practised/practiced eye, eye for mistake/error/typo, tenth/hundredth _ millimetre/millimeter/second/degree/gram, right first time, stickler, scrupulous*, flawless*, immaculate*, =tidy/=clean =work, exactly right
      wrong digit/figure/number/dose/label/address/change/amount, not/never/without/t … mix/mixing/confuse/confusing, half _ millimetre/millimeter/degree/gram, spot/notice … crooked/flaw/scratch/stain/crack
      where … belong
      error rate/margin, no/without … typo/slip
      to … millimetre/gram/millimeter/cent, no mix ups, mix/mixes/mixing … up, without mixing, count/counts/counting … right/twice, till/cash/sum/total/figure/account … right/correct/balance/balances/exact, not one/single … wrong/missing/mistake/error, twice … before, wrong digit/number/box/name/size
      one/a … mistake/error/slip … means/cost/costs/ruins/expensive, mistakes … expensive/costly, one wrong … digit/figure/label/number, no spelling mistake/mistakes/error/errors, label … wrong/right
      has/have to be right/correct/exact, not a word … wrong/place
      no/not detail … escape, nothing escape, no … mistake/error/slip
      till/cash/sum/total/figure/account/number … not/t … right/correct/balance/exact/add/tally
      must/has/have … be exactly, exactly #, tiny/tiniest/smallest/hairline/hair crack/scratch/flaw/defect/mark/difference/fault/line, check/checks … go/goes together
      little/small/tiny/smallest things/details/differences/mistakes/errors … nobody/no/else/others/everybody/everyone
      review/reviews/reviewing … documentation/document/documents/record/records/batch/report/reports/file/files, perform*/carry/carries/conduct*/do/does/make/makes … inspection/inspections, every … checked/counted/tested/tightened/weighed, everything … checked/counted/tested/weighed, screw/screws/bolt/bolts … loose
      review/reviews/reviewing/proofread*/reread* … contract/contracts/invoice/invoices/text/texts/order/orders/letter/letters
    `,
    fr: `
      souci/sens/goût/attention/amour/soin/œil … détail, détail … important/compte, chaque détail/mot/ligne/chiffre/virgule, attentif/attentive _ détail
      =précision/=précis/=précise/=précises, minuti*, méticul*, soigneu*, =soigné/=soignée/=soignés/=soignées, avec soin, pointilleu*, perfectionnis*, exactitude
      =relecture, relire/relit/relisez, sans/zéro/aucune/aucun … faute/erreur/défaut/coquille, sans … tromper, coquille
      œil/regard averti/aiguisé/affûté/vif/critique, gramme/millimètre/centime/virgule/degré près, au gramme/millimètre/centime
      repér*/détect*/remarqu*/voit/voir … erreur/défaut/anomalie/faute/virgule/problème/incohérence, rien … échappe/manque, ligne par ligne, travail _ propre/soigné/impeccable
      vérifi*/contrôl* … chaque/conformité/exactitude/cohérence/source/fait, vérifi*/contrôl*/compt* deux fois
      chaque … juste/exact/exacte, chaque vis/gramme/étiquette/mesure/centime/pièce, devoir/doit/doivent/faut … juste/exact/exacte/exacts/impeccable/parfait, repér*/trouver/remarqu*/voir … … faux/fausse/manquant*/anormal*/incohérent*, œil … erreur/faute/défaut, dixième/centième/millième … millimètre/seconde/degré/gramme, sans bavure, pas … place … erreur, fait/faire … proprement/exactement, travail exact/minutieux
      chiffre/numéro/dose/étiquette/adresse/montant … faux/fausse/erroné/erronée, sans/pas/jamais … mélanger/confondre, mélanger/confondre jamais/pas, demi millimètre/degré/gramme, repér*/voir … rayure/fissure
      remettre … =à =sa/=leur place
      taux _ erreur, sans … coquille/faute
      au millimètre/gramme/centime, sans confondre/mélanger, confond* … pas/jamais, caisse/compte/total/chiffre … juste/exact/exacte, compter/compte/comptez juste, pas/aucune … =faute, vérifi*/contrôl*/recompt* … deux fois, virgule près, mauvais chiffre/numéro/nom
      une erreur … coûte/refaire/suffit, une faute … refaire/coûte, un zéro … trop, erreur … étiquette/chiffre/dose/adresse, faute … orthographe/frappe/courrier
      doit/doivent être juste/justes/exact/exacte/exacts, pas _ mot … travers/faux, pas _ virgule … travers
      aucun détail … échapp*, pas … détail … échapp*, pas _ erreur/faute, aucune erreur/faute
      caisse/compte/total/chiffre … pas … juste/exact/exacte/bon/bons
      exactement #, =trompe pas/jamais, tromper pas/jamais, minuscule/minuscules/petite/moindre/infime fissure/rayure/défaut/écart/différence/trace, vérifi* … vont/va ensemble, vérifi* … dose/dosage/ordonnance/interaction
      =tout … =contrôlé/=vérifié/=pesé/=serré, chaque … =contrôlé/=contrôlée/=vérifié/=vérifiée/=comptée/=pesé/=pesée/=serré/=serrée, au poil, mal serré/serrée/serrés/serrées, relire/relit/relisez/révis* … document/documents/documentation/dossier/dossiers/rapport/rapports, réalis*/effectu*/men*/condui*/fai* … inspection/inspections
    `,
  },
  {
    facet: 'vigilance',
    en: `
      vigilan*, =alertness, stay/remain/keep alert/attentive/focused/concentrated/watchful, concentrat*, watchful*, surveillance
      sustained/constant/continuous/prolonged focus/attention, long/hours … focus/attention/concentration/alert, focus … long/hours, for hours
      monitor/watch … screen/camera/alarm/gauge/display, not/never/t … miss anything/signal/alarm, miss nothing, nothing happens
      look/looks/looking away, take … eyes off, eye … monitor/screen/door/pool/pan/pot/child/entrance … night/day/hours, monitor/watch/observe … patient/pulse/breathing/swimmer/oven, all/whole/through/throughout … night/shift … awake/watch/monitor/alert, awake … night/shift, quiet/uneventful/long … shift/hours/night, hour after hour, monoton*
      control room, eye/eyes on … road, inspect/check … hundred/hundreds/thousand/thousands, long drive/drives
      # hours … road/wheel/screen/belt/camera/watching/water, stay/stays/staying awake, awake all night, eye/eyes … on … screen/pool/children/road/water/monitor, notice/spot/see … at once/immediately/straight away/right away/first day, smallest/slightest/tiniest change/sign/noise/movement, nothing … happen/happens … hours/nights/night/long
      second … inattention, never … eyes off
      =screens/=monitors/=gauges … whole/entire/all … night/day/shift, look/looks/looking/watch … at … screen/screens/monitor/monitors … night/day/hours/shift
    `,
    fr: `
      vigilan*, concentration, rest* _ concentré/attentif/vigilant/alerte, attention soutenue/prolongée/constante/permanente/continue/régulière, surveillance
      surveill* … écran/caméra/alarme/four/machine/cuisson/bassin/baigneur/enfant/site/installation, regard* … écran/caméra
      pas rater/manquer/louper, passe rien, quitt* … yeux, pendant … heures
      détourn* … regard/yeux/attention, garder … œil … moniteur/écran/porte/four/bassin/enfant/entrée/machine, surveill* … constante/moniteur/patient/résident/bébé/feu/cuve/nuit, long/longue/longues/longs … heures/nuits/gardes, rest* éveillé, monoton*, heure après heure
      salle _ contrôle, yeux sur _ route, inspect*/contrôl* … centaines/milliers, veill* sur … enfant/patient/résident/machine, long/longs trajet/trajets
      # heures … volant/route/écran/caméra/tapis/eau, rester/reste/restez éveillé/éveillée, yeux/oeil … écran/bassin/enfants/route/eau, remarqu*/voir/voit … premier jour, remarqu*/voir/voit … tout de suite/aussitôt/immédiatement … quand/anomalie/changement/défaut/danger/incident/écart/change/bouge/cloche, moindre changement/bruit/signe/mouvement, rien … passe … heures/nuits/nuit, il ne se passe rien
      seconde … inattention, détourner … yeux/regard, quitter … yeux
      quitter … =des =yeux, pas … =des =yeux
      écrans/moniteurs/compteurs … toute/entière … nuit/journée
    `,
  },
  {
    facet: 'reliability',
    en: `
      =reliable/=reliably, [=reliability], dependab*, conscientious*, punctual*, on time, timekeeping, never late, self disciplin*, disciplin* person/worker/approach/mindset, accountab*, count/rely on, turn/show up
      follow/respect/adhere/comply/stick/obey/apply … procedure/process/rule/instruction/protocol/standard/guideline/recipe/hygiene/regulation/policy/law, strict … procedure/protocol/rule/hygiene, to letter
      meet/respect/keep/hit … deadline/commitment, deadline … absolute/strict/firm, work … to deadline, timely manner/fashion/completion/delivery/response, by # pm/am, respect/keep … times
      same quality every time, sense _ responsibility/duty, responsible person/individual/attitude/adult, does what … says/promised, what … agreed, never/not/t/nobody … check after/on/behind
      check … own work, according/accordance … procedure/rule/standard/protocol, everything … ready, be ready … time, be ready by
      =timely, =sla/=slas, meet … target date/schedule, within … deadline/timeframe/timeline/timescale, on schedule, adherence to
      according/accordance/follow/comply/respect … gmp/haccp/sop/sops
      =no/=without/=never/=t/=any shortcut/shortcuts/corner/corners, =no/=without/=never/=t/=any short cut/cuts, cut/cutting … corner/corners, stick/keep to … rule/plan/schedule/agreement/procedure, be/is there … every, every single time/day, on the dot, same … every time, day in day out
      way … agreed, as agreed/arranged/promised/discussed, cold chain
      by _ book
      clean/check/count/test … every/each morning/evening/day/shift/week/night
      never … when … doubt
      never/not/t forget/forgets/miss/misses/skip/skips, nothing … forgotten/skipped, on … dot, every single day/time/morning, as agreed/promised, rain or shine, to _ letter, without fail, exactly as … says/written/prescribed/told, whatever … weather
      everyone/everybody/people/we/they … depend/depends … on, t/not/never … turn/turns/show/shows up, fill/fills … form/forms … properly/correctly/completely/every, even … when/if … nobody … looks/looking/checks/watching/sees
      closed/finished/submitted/filed/paid/delivered/ready/done/out/sent … by … day/date/noon/month/deadline/morning/evening/monday/friday/week/hour
      exact/agreed/fixed/set/given time, minute/minutes early, at … post … early/time/before, to the minute
      no/never … date/deadline/appointment/delivery/hearing/=order … forgotten/missed/late/slip/slips, always … same time
      no … date/deadline/appointment/delivery/hearing/=order … … forgotten/missed
      do/does/doing … =rounds/=round … every/each/same, =there at # … every/each/sharp, skip/skips/skipping … step/steps/last/check
      follow/follows/following through, implement*/apply/applies/applying/adhere*/respect* … policy/policies/procedure/procedures, procedure/procedures/rules/instructions/protocol … is/are … followed/respected, process driven, record/records/ensure/ensures/keep/keeps … traceability, traceability … product/products/batch/batches/goods/material/materials/haccp, =haccp, not/t … have to … chase/remind/push, open/opens/opening/there … at # … means/sharp/dot
      nobody … chase/remind/push … him/her/you/them, no one … chase/remind/push … him/her/you/them
    `,
    fr: `
      =fiable/=fiables, =ponctuel/=ponctuelle/=ponctuels/=ponctuelles/=ponctualité, =sérieux/=sérieuse, consciencieu*, conscience professionnelle, assidu*, autodisciplin*, compter sur/dessus, sur qui
      arriv*/être/est/vient/venir/toujours/sois =à =l =heure, jamais … retard, sans retard, à _ date prévue/dite/convenue/fixée, dans _ délais, dans =les =temps, délai … pardonn*/strict/respect*/tenu
      respect* … procédure/consigne/règle/règlement/norme/délai/recette/protocole/hygiène/sécurité/échéance/process/planning/engagement/réglementation/loi/temps/horaire
      suivre/suit/suivez/appliquer/application … procédure/consigne/règle/règlement/recette/protocole/norme, conformément … procédure/règle/norme/consigne, à =la =lettre, garant* … respect
      tenir/tient/tenez … délai/engagement, sens _ responsabilité/devoir, personne/profil/attitude/comportement responsable, assum* … responsabilité, ce … convenu
      contrôl*/vérifi* … travail/avant, prêt* … ouverture/heure/temps, tenir/tient/tenez … jour, rend* … heure/temps/date, compte* … ponctualité, sans … vérifier/contrôler/repasser derrière, repass* derrière
      rigueur … discipline, discipline … rigueur, =disciplinée, être/est/êtes/profil/personne discipliné, [discipline], sens _ discipline, respect* … standard/instruction/directive/cahier/législation, veill* … respect/application/conformité
      respect*/appliqu*/selon/norme … haccp/bpf/iso
      rien … sauter/oublier, sans rien sauter/oublier, s en tenir … consigne/règle/plan/procédure/ce, tenir … consigne/règle/parole/promesse, =heure/=heures précises/pile/tapantes, être/est/êtes/sera là chaque/tous, présent/présente … chaque/tous … matin/jour/soir, fidèle au poste, comme prévu/convenu, parole donnée, personne/quelqu carré/carrée, chaque fois … même
      chaîne _ froid
      dans =les règles
      contrôl*/vérifi*/nettoy*/compt*/test* … chaque matin/soir/jour/service/semaine
      jamais … cas _ doute
      n oubli* … jamais/rien/aucun/aucune, jamais … oubli*, quoi qu … arrive, comme convenu/promis, tenir/tient/tenez … promesse, à =la lettre, sans exception, jour après jour, tous … jours … même heure, exactement … comme … écrit/prescrit/demandé
      compt* … sur … vous/lui/elle, dépend* … de … lui/elle, remplir/remplit/remplissez … formulaire/fiche/registre … correctement/chaque/soigneusement, même si/quand/=s … personne … regarde/voit/contrôle, faire/fait … ronde/tour/contrôle … quand même, quand même faire … ronde/tour/contrôle
      bonne date, doit/doivent … partir/parvenir/arriver/sortir … avant/date/heure/délai/midi, bouclé/clôturé/clos/envoyé/payé/livré/prêt … avant/pour … date/jour/midi/fin/heure
      minute/minutes … avant … =heure, heure fixe/exacte/précise/convenue/dite, prendre … poste … heure/avant, poste … vide
      aucun/aucune … date/délai/échéance/rendez/audience/livraison/commande … oublié/oubliée/manqué/manquée/raté/ratée/dépassé/dépassée, toujours … même heure
      fait/faire/font … ronde/rondes/=tournée/=tournées … tous/toutes/chaque, saut* … étape/étapes/contrôle
      procédure/procédures/règle/règles/consigne/consignes/protocole … suivi/suivie/suivis/suivies/respecté/respectée/respectés/respectées, appliqu*/respect* … politique/procédure/procédures, enregistr*/assur*/not*/tenir/tient/respect* … traçabilité, traçabilité … produit/produits/lot/lots/marchandise/marchandises/matière/matières/haccp, =haccp, pas … courir après, pas … rappeler/relancer/répéter … fois/sans
      =personne … courir après
    `,
  },
  {
    facet: 'persistence',
    en: `
      persever*, persist*, tenac*, =determined/=determination, =grit/=gritty, dogged*, relentless*, see … through, stick with/at, keep going/trying/at, bounce back
      =t/=not/=never/=nor/=without give/gives/giving up, =t/=not/=never … discouraged/deterred, =t/=not/=never … put off, take/takes no for, =t/=not/=never let go
      after/despite/against … setback/refusal/rejection/failure/no/nos/obstacle, overcome/handle/deal … setback/obstacle/frustration/disappointment, recover … setback/failure
      until … done/solved/finished/works/fixed/right/complete/clear/found/gets, again and again, call … back … times
      staying power, long haul, never/not/t/without … quit/quits/quitting, try/trying again/harder/until, second/third/another attempt/try, stick it out, hang in, spite of/despite … difficult*/obstacle, not/t … first/one … rejection/failure/refusal/no
      see/follow … … to end, until … perfect/sits/fits, no/refusal/rejection/setback … not/t … stop/discourage/put
      start/begin … over/again … every/each/until/scratch
      try/tries … one/thing … after … other, not/never … before … runs/works/holds
      call/ring/write/ask/knock/phone … again, hear/hears/get/gets … no … times/often/day/week, still/anyway … next number/door/call/one, after … tenth/third/fifth/hundredth/twentieth, nobody … answers/replies, no one … answers/replies, nobody … picks up, no one … picks up, keep/keeps/keeping going/calling/asking/knocking/trying, stick/sticks/sticking … with/at
      again _ again, over _ over, ten/twenty/hundred/several/many/dozen times … until/before, takes … patience, most … t/not work, repeat/repeats … until/carefully/experiment, no result/results … first/months/weeks, results take
      hang/hangs up … on you/still/next/again, most … hang … up
      go/goes back again, go/goes back … after … no, hear/hears … no … go/goes/going/come/comes … back/on
      not/t/never … discouraged/disheartened/deterred
      start/starts/starting over, start/starts/starting … all over, even if/when/though … takes … night/hours/days/weeks/evening, go/goes/went wrong … times
      same … … # times, bother/bothers/mind/minds … same/fifty/hundred … again/times, hang/hangs/hung up … next/another/again, dial/dials … next
    `,
    fr: `
      persévér*, persist*, ténac*, =déterminé/=déterminée/=déterminés/=déterminées/=détermination, pugnac*, opiniâtr*, acharn*, combati*, endurant*, sans relâche
      lâch* rien/pas/jamais, rien lâcher, pas/jamais/sans … décourag*, décourag* pas/jamais, pas/jamais/sans … abandonn*, abandonn* pas/jamais, baiss* pas/jamais … bras, pas/jamais/sans baiss* … bras, s accroch*, tenir bon, pas/sans s arrêt* … premier/première/obstacle/refus/échec, s arrêt* pas … premier/première/obstacle/refus/échec
      jusqu … bout/complet/trouver/savoir, jusqu =à =ce =que/=qu, bout _ choses/projet/idée/mission
      malgré/après … échec/refus/non/obstacle/difficulté/déconvenue, surmont* … échec/obstacle/refus/difficulté, gérer … frustration/échec/refus
      =endurance, se/s relèv*/relever … après, se/s remettre … après … échec/refus, longue haleine, jusqu … obtenir/obtenu/réussi*/réponse/réglé/résolu/=fini/=finie/=finis/abouti*, jusqu … ça … marche/fonctionne, premier/première/dixième … refus/échec, essay* encore, réessay*, insist* … jusqu/poliment, tenir … durée
      mener … jusqu … bout, refus/échec/non … arrêt*/décourag* pas, rappel* … trois/plusieurs/dix fois, répét* … jusqu
      recommenc* … chaque/zéro/patiemment/encore
      essay* … un/une/chose … après … autre, ne … pas … avant … roule/marche/fonctionne/tienne
      rappel*/relanc*/redemand* … quand/si/encore/jusqu, essuy* … refus, entend*/reç* … non … fois/jour/souvent, après … dixième/troisième/cinquième/centième, personne … répond, continu* … même quand/si/après, revenir/revient … charge, insist* … quand, jusqu … ça … tienne/tient/passe, s y remet*
      encore _ encore, dix/vingt/cent/plusieurs/trois fois … avant/jusqu, recommenc* … dix/cent/vingt/plusieurs/trois fois, faut … patience, la plupart … échou*/marche pas, sans résultat … mois/semaines
      raccroch*
      essuyer … refus/échec/non/revers, refus/non/échec … retourner/revenir/recommenc*/réessay*/insist*
      pas … abattre/démonter
      recommenc* … … pas … premier/première coup/fois
      tout recommencer, recommenc* … zéro/début/dix/cent/fois, même si … nuit/heures/semaines/longtemps
      # fois … même/mêmes, même/mêmes … # fois, raccroch* … suivant/suivante/prochain/rappelle/recommence, dérange pas … fois/recommencer/refaire/relire
    `,
  },
  {
    facet: 'challenge',
    en: `
      ambitio*, result/goal/target/achievement driven/oriented/focused/focus/orientation, high standard, competitive spirit/nature/edge/mindset/person, self driven, driven individual/person/professional
      like/love/enjoy/seek/relish/embrace/welcome/want … challenge/challenging, thriv* … challenge/challenging, take on … challenge, up for … challenge, appetite … challenge, eager/keen/ready/excited … challenge
      =t/=not/=never … afraid/scared/shy … hard/difficult/tough/challenge/complex/ambitious/big
      push … limit/boundary/further, stretch goal/target, hungry … success/win/more, raise _ bar, exceed/beat/smash … target/goal/expectation/quota, aim high, will/desire to win/succeed, extra mile
      strive/striving/passion/drive/pursuit/pursue … excellence
      beat … last/record/result/year/competition/best/competitor, set/sets … herself/himself/themselves/yourself/self … goal/target/bar, difficult/ambitious/high/tough/demanding/challenging goal/target/aim/objective, never/not/t … satisfied/content/settle, enjoy/love/prefer … difficult/tough/demanding, like … difficult/tough, better than … last/yesterday/before, want/wants to win/beat/excel, want/wants/wanting/keen/like/aim/strive … get/getting better, outperform*, top performer
      measured/judged by/on … result/results/performance/success, become … best
      harder/tougher … than … before/last/usual/others, wants/want more, bored … by/with/when … routine/easy, hates/hate … routine/easy, pick/picks/take/takes … hardest/difficult/tricky/toughest, set/sets … own/high … goal/target, not/t … easy way/option/route
      not/t … easy job/task/post, not for … easy, hard … nut/nuts, get/gets/getting better … every/each/at
      dare/dares/daring … hard/difficult/new/big/complicated/try
      new customers/clients only, only new customers/clients, cold calls/calling/call
      exceed* … target/targets/goal/goals/quota/quotas, aim/aims/aiming … best/better/higher/highest/high/top/more
      want/wants … best … town/city/region/country/world/area/neighbourhood
    `,
    fr: `
      ambitieu*, orient* … résultat/objectif/performance, =exigeant/=exigeante/=exigeants, exigence envers/personnelle, culture _ résultat/performance
      goût … défi/challenge/risque/compétition/performance/effort, aim*/appréci*/ador* … défi/challenge, relev* … défi/challenge, compétiteur/compétitrice, esprit … compétition/compétiteur/gagnant/conquête
      atteindre/atteint/atteignez … objectif, dépass* … objectif/limite/soi, se/te/vous/s dépasser, pas … peur … difficile/défi/dur/complexe/challenge
      vis* haut, hargne, =gagne, gnaque/niaque, envie … réussir/gagner, repouss* _ limite, recul* pas/devant
      quête/recherche/culture/viser/vise/sens/goût … excellence
      faire mieux, mieux que … dernier/dernière/hier/an/concurrence, se/te/vous fix* … objectif/but/défi, objectif/but … difficile/élevé/ambitieu*, vouloir … gagner/réussir, qui en vouloir, contente/contenter/satisfait/satisfaite … moyenne/minimum/peu, envie … dépasser/mieux, toujours … plus haut/loin/mieux, battre … record/résultat/concurrence, =performer/=performeur/=performeuse
      jugé/jugée/mesuré/mesurée … résultat/résultats/performance, devenir/devienne … meilleur/meilleure, pas _ facilité
      plus difficile/dur … que, en veut/vouloir … plus, s ennui* … facile/routine, prendre/prend/choisi* … plus … difficile/durs/dur/compliqué, battre … record, se/s … fix*/donn* … objectif/but, pas … facilité
      pas … poste/travail/métier facile/tranquille/repos, gros morceau, devenir/devenez meilleur/meilleure, s amélior* … chaque/toujours
      problème/défi/tâche/question … difficile/compliqué … attir*/stimul*/passion*/plai*/motiv*, attiré … par … défi/difficile/difficulté
      =ose/=osent/=oser/=osez … compliqué/compliqués/compliquée/compliquées/difficile/difficiles/nouveau/nouvelle/nouvelles/grand/grands
      uniquement/seulement/que … nouveaux clients, nouveaux clients uniquement/seulement, prospection … froid/téléphonique
      dépass* … objectif/objectifs/cible/cibles, =vise/=visent/=viser/=visez/veut/veulent/voulez … meilleur/meilleure/meilleurs/meilleures … quartier/ville/région/pays/monde/canton
    `,
  },
  {
    facet: 'initiative',
    en: `
      =initiative, take/show/use/demonstrate … initiative, proactiv*, pro active, self starter/starting/motivated/directed/reliant/sufficient/managed/management, =ownership, go getter
      autonom*, independence, independent … work/worker, work/operate/act … independently/alone/unsupervised, on own, unsupervised, stand … own feet
      without … told/asked/asking/prompted/chased/reminded/waiting, not/t/never/without need/needs/needing … told/asked/chased/reminded/supervised/supervision, without/minimal/little/limited … supervision/guidance/direction, nobody/noone … tell/ask/check/hold, no one … tell/ask/check/hold, doesn/not … wait
      get/gets/getting going/started, entrepreneurial spirit/mindset/attitude/drive/approach, what need … doing/done, need doing, start … things
      into … own hands, on/of … own initiative/accord, own … work/day … yourself/himself/herself/themselves, see/spot/notice … what … needed/needs/doing, without … order/orders/instruction/instructions, without anyone/anybody/somebody … telling/asking/saying/reminding/pushing/prompting/watching/chasing/looking, get/gets on with it/thing/things/work/job, by yourself
      no handbook/script, is no manual, build/create/shape/organise … job/role/work/department … yourself/himself/herself, before … asks/asked, bring/raise/flag … problem/issue … before
      not/t/without wait/waiting for/to/until, without … told/asked/reminded/prompting/instructions, own accord, own bat, before … anybody/anyone/they/he/she/we ask/asks, nobody … tell/tells … what, no one … tell/tells … what, take … in hand, take … matters, see/sees/spot/spots … what … missing, manage/manages … by yourself/themselves/himself/herself
      boss/manager/owner … rarely/seldom/never/not … there/here/around/office, nobody … will … tell/show, on your own … most/day/shift/night, nobody checks/looks
      [independent], independent worker/person/minded
      before anybody/anyone/somebody/someone/they/customers … complain/complains/ask/asks/notice/notices/say/says/call/calls
      see/sees … what … else/needs … do/done/doing, see/sees … what else, stand/standing/stands around, sit/sitting/sits around
      run/runs/manage/manages/handle/handles/lead/leads/organise/organises/plan/plans/carry/perform/deliver/act/acts/operate/operates/deal/deals … =independently, nobody … said/asked/told … anything, no one … said/asked/told … anything, nobody … had to … ask/say/tell/remind, no one … had to … ask/say/tell/remind
    `,
    fr: `
      =initiative, sens/prise/esprit/prendre/prend/prends/prenez … initiative, proacti*, pro acti*, autonom*, indépendan*, force _ proposition, prendre/prend/prenez/prends _ devants
      =entreprenant/=entreprenante, esprit entrepreneurial/entreprenant/entrepreneur, entrepreneurial, être/est/êtes moteur, moteur _ projet, faire/fait avancer, prise _ responsabilité
      sans qu/que … demande/dise/demander/dire/rappelle/pousse/fasse, pas besoin … dise/dire/rappelle/surveille/pousse/demande, sans attendre/demander/aide, personne … dira/dit/dire/dise, avant qu/que … demande/appelle/dise
      tout seul, toute seule, travaill*/avanc*/débrouill* … seul/seule, se/s lanc*, voit/voir/repère/sait … ce qu … faire/fait, ce qu … =à =faire
      prendre … chose/affaires … main, lanc* … chose/projet, voir … ce qui … manque/reste, sans … ordre/consigne/permission/demander, personne … derrière
      pas … mode … emploi, avant qu/que … question/demande, tenir/gérer … =seul/=seule, construire/créer … poste/fonction … même
      attend*/attendre pas … qu/ordre/consigne/instructions, soi/lui/elle/vous même … décid*/fait/voir/voit, personne … dire/dit … quoi, prendre/prend/prenez … devants, travaill* … seul/seule, prendre/prend/prenez … en main, voir/voit/voyez … ce qui manque/traîne, propos* … avant … demand*
      chef/patron/cheffe/patronne/responsable … rarement/jamais/souvent … là/présent/absent, personne … vous … dira/montrera, seul maître, sans attendre, personne ne vérifie/contrôle
      remarquer/voir/repérer … ce qui manque/cloche/traîne
      avant … quelqu/on/personne/locataire/locataires/client/clients … plaign*/plaint/réclame/remarque
      ce qu … =autre à faire, ce qu … reste à faire, rest* _ planté/plantée/bras
      =personne … rien dit/demandé, sans qu … rien dit/dise/demandé, gér*/organis*/planifi*/condui*/mener/réalis*/trait*/agi* … façon/manière autonome
    `,
  },
  {
    facet: 'support',
    en: `
      helpful*, supportive*, =caring, service minded/mindset/oriented/orientation/attitude/mentality, customer service excellence/skill/mindset/attitude, kind/warm person/people/personality
      help/support/assist … colleague/teammate/coworker/newcomer/junior/apprentice/other/others/starter, help each other, help/support/assist … team member, =willing/ready/eager to help/assist/support
      mentor*, =tutor/=tutors/=tutoring, =coaching, coach … colleague/other/team/people/staff/junior/new/member/employee/peer, train/onboard … colleague/new/junior/staff/team/others/apprentice/newcomer/user, constructive feedback
      lend/give … hand, need/needs … hand, step in for/when/whenever, back … up, cover for, pitch in, look out for, look after … people/resident/child/guest/patient/others
      notice/see/spot … behind/struggling/struggles, who need/needs help
      passion/passionate … service/helping/care/caring
      look after … apprentice/trainee/newcomer/student/pupil/client/customer/visitor/family/animal/elderly/baby/mother/colleague/volunteer/team, help … find … feet, show … ropes, there for … colleague/others/each/people, always … help/helps
      take over … shift/work … when/if/for, when/if … somebody/someone/colleague/anyone … ill/sick/absent/away/off, sit down with … new, show … how … done
      take … by =hand
      colleague … =when … busy/behind/overloaded
      give/gives … confidence, build/builds … confidence, there for … who/people/children/residents/colleagues, under … wing, lend/lends … hand/ear, cover/covers for, until … understood/understand, until … gets it, until … can do, carry/carries … for, who/somebody/someone/anybody/people/pupil/student/colleague/family … struggling/struggle/struggles
      encourage … pupil/student/child/patient/resident/learner/participant/trainee/apprentice
      help/helps … each other/one another/everybody/everyone/new/newcomers, nobody … left behind, everybody/everyone helps, help/helps … find/fill/look/apply, so … t/not … give up
      eye on … quiet/new/weak/youngest/slow/shy, cover/covers … whoever/anyone/colleague … off/sick/away/out, leave/leaves … nobody … alone/behind, leave/leaves … no one … alone/behind, never/not/t … leave … anyone/anybody/somebody/someone … alone/behind
      at … own pace/speed/rhythm, at … pace/speed … child/resident/patient/person/learner/pupil
      help … stuck/struggle/lost, get/gets/got stuck, go/goes with them/him/her, need … more time/help/attention, sit … with/beside/next … child/children/pupil/patient/them/him/her, explain … second time/again
      take/takes/taking over from/when/for … colleague/swamped/overwhelmed/busy/tired
      leave/leaves … alone when/if … can/manage/manages
      support* … onboarding
      provide/provides/providing/give/gives/giving/offer/offers/offering … guidance/assistance/support/help to/for, provide/provides/providing … with … support/tools/help, drop/drops/dropping … what/everything … help/go/over/doing
      give/gives/offer/offers … newcomer/newcomers/colleague/colleagues/trainee/trainees/apprentice/apprentices … guidance/support/help/hand, let/lets … own … when/if … can/manage
    `,
    fr: `
      entraid*, serviable, bienveillan*, solidar*, =solidaire/=solidaires, personne gentille, altruis*, dévou*, générosité, sens … service, esprit _ service/entraide/solidarité, orienté service, culture _ service
      rendre/te/se/vous _ disponible, disponible … autres/équipe/collègue, soutien … collègue/équipe/autres, soutenir/soutient/épauler … collègue/équipe/autres/collaborateur/nouveau/ceux
      aider … collègue/autres/équipe/nouveau/ceux/élève, coup _ main, prêter _ main, tutorat, tuteur, mentor*, coach* … équipe/collaborateur/membre/collègue
      accompagn* … collaborateur/équipe/nouveau/nouvelle/junior/collègue/membre/stagiaire/apprenti/résident/personne/patient/élève, form* … collègue/nouveau/nouvelle/nouveaux/junior/stagiaire/apprenti/utilisateur
      prendre/prend soin, repér*/remarqu*/voit/voir … décroch*/difficulté, besoin … aide, sans … faire … place, œil sur … binôme/collègue/autres
      passionné*/passion … service/accueil/client
      bon sens service
      prêt* … aider/aide/rendre, toujours … aider, rendre service, s occup* … apprenti/stagiaire/nouveau/élève/animaux/famille/invité/bébé/malade/résident/enfant/aînés/personnes, aider/accompagn*/permet* … trouver … marques, donn* … coup … main, être … là pour … collègue/autres/équipe/gens
      reprend*/reprenez/assur* … service/poste … quand/malade/absent, quand/si … quelqu/collègue … malade/absent/absente, montr* … comment … fait/faire
      prendre … par =main
      collègue … =quand … débordé
      redonn*/donn*/rendre … confiance, aider … qui … perdu/peine/difficulté/mal/seul, sous … aile, prêter/prête main forte, coup _ pouce, être/est là pour, rattraper/rattrape … retard, porter/porte … pour … âgé/âgée/voisin/collègue, jusqu … ait/aient … compris
      =encourager/=encourage/=encouragez … élève/enfant/patient/résident/participant/apprenti/stagiaire
      aid* … les uns/autres/nouveaux/tous, personne … reste … côté/carreau/derrière, tout … monde … aide, aid* … à … chercher/trouver/remplir/comprendre/faire/apprendre/écrire
      œil sur … timides/nouveaux/petits, remplacer/remplace … absent/absents/absente/malade, laiss* personne … seul/côté/porter, ne … laiss* … personne … seul/côté/derrière
      =à =leur/=son rythme, à … propre rythme, =au rythme … personne/résident/enfant/patient/élève/chacun
      aller … avec eux/elles/elle/lui, besoin … plus … temps/aide/attention, assied/assoit/asseoir … côté/près, aider … bloqué/perdu/difficulté, réexpliqu*
      pren*/=prend … relais
      laiss* … seul/seule/faire quand/si … arrive/arrivent/peut/peuvent
      assistance … utilisateur/utilisateurs/client/clients/collègue/collègues/équipe/équipes, fourn*/apport*/offr* … aide/soutien/appui/assistance … à/aux/au, collègue/collègues … =jus/galère/difficulté/difficultés/peine, pos*/lâch*/laiss* … =balai/tout/outil/outils/travail … vient/venir/aide/aider
      laiss* … … quand/si … arrive/arrivent/peut/peuvent
    `,
  },
  {
    facet: 'empathy',
    en: `
      empath*, interpersonal, people skill/person/oriented, social skill/awareness, perspective taking, rapport, =tact, tactful*, approachab*, compassion*, sensitiv* to, considerate, personable, =friendly, outgoing, sociable, courte*, polite*
      understand … need/expectation/perspective/feeling, anticipate … customer/client/guest/user/patient/resident/people/others … need/expectation, anticipate … expectation, understand … customer/client/user/guest/patient/people/others, listen … need/customer/client/people/resident/patient/guest
      put … in … shoes, put yourself/oneself/themselves/himself/herself … place/position/situation, step … into shoes, see … side/view/perspective/eyes, without judging, emotional intelligence, emotionally intelligent
      build/develop/maintain/establish/foster … relationship/rapport/trust, relationship building/management/builder, customer/client/user/guest/patient centric/focus/focused/orientation/oriented/first/centred/centered/minded
      upset/angry/difficult/unhappy/shy … customer/client/guest/people/patient/child, great/good/comfortable with people/customer/client/child/guest/public, put … at ease
      way with people/child/customer/guest/patient/animal, comfort/console … family/patient/child/people/relative/mourner/those/one/who/crying, good at people, =read/=reads people/room, =patient/=patience with … child/people/customer/guest/elderly/patient/pupil, listen … story/worries/fears, make … feel … welcome/home/heard/comfortable, kind to
      notice/see/sense … when … child/patient/customer/pupil/colleague/person/people/client, customer/guest/caller/people/relative/patient/child … upset/angry/worried/sad/afraid/nervous/annoyed/impatient/crying/lonely, right/kind/good words, remember … what … like/likes/liked, shy people/child/guest
      difficult/hard/worst/sad moment/day … life
      =warm, remember … name/face, guest/visitor/customer/patient/client … lost
      patient with … who/people/those, what … really want/wants/need/needs/mean/means, right for … them/person/customer/you, suits/fits … person/customer/them, without pushing/pressing, t/not/never push/pushes … sale/customer/people, angry/annoyed/upset/furious … caller/callers/phone, between _ lines, feel … seen/understood/serious/seriously/safe, kind/friendly … when/even/word, talk/talks/speak/speaks … kindly/gently/normally/nicely, take/takes … seriously, grieving/bereaved/mourning
      good/gentle/patient/kind/friendly/comfortable … with … nervous/anxious/scared/elderly/old/sick/difficult/patient/patients/guests/customers/children/visitors/residents/animals/parents/relatives, what … people/customers/clients/they … after, just lost … someone/husband/wife/parent/job, homesick, worst day
      sooth*, animal/animals/people/customer/customers/patient/patients/child/children/guest/guests … frightened/scared/afraid, animal/animals/people/customer/customers/patient/patients/child/children/guest/guests … in pain
      trust … with … worry/problem/secret
      guess/guesses/sense/senses … what … want/wants/like/likes/need/needs
      where/what/when … get/gets … lost/stuck/confused, find/finds out where/what … people/customers/patients/they … lost/stuck/struggle/afraid/worry/worries, notice/notices/sees/see … too much for
      relational skill/skills/maturity/ability, interpersonal skill/skills, get/gets/understand/understands/see/sees/sense/senses/feel/feels … that/when/why … customer/customers/patient/patients/guest/guests/child/children/resident/residents/person … tired/upset/angry/sad/scared/afraid/grumpy/worried/lost/pain
      notice/notices/sees/see … … too much for
    `,
    fr: `
      empath*, =relationnel/=relationnelle/=relationnelles, sens … contact/relation/accueil/client/écoute/humain, attention _ autres, prévenan*, =tact, compassion, sociab*, avenant*, accueillan*, courtois*, =poli/=polie, politesse
      compren*/compréhension/cern*/identifi*/écout*/devin* … besoin/attente/client/utilisateur/=autres, compren* … gens/personnes/résidents/patients, anticip* … attente, anticip* … besoin … client/clientèle/hôte/patient/résident/utilisateur/usager/autres/famille/invité, écoute … besoin/client/=autres/patient/résident/utilisateur
      place … résident/client/autres/autre/utilisateur/patient/autrui/gens/chacun, se/s/vous … mettre/met/mettez … place, =à écoute, capacité/qualité _ écoute, écoute sans
      relation client/clientèle/usager, orient*/satisfaction/culture client, goût _ contact/relation/autres, aim* … contact, bon/bonne/excellent/très contact, aisance … contact/relation/échange
      intelligence émotionnelle/relationnelle/sociale, qualité humaine, souci … autres/client, relation _ confiance, client/personne mécontent/difficile/énervé, ce dont … besoin, faire parler, sans juger, mettre/met … aise
      bon sens relation*/contact/accueil/écoute
      réconfort*, consoler … famille/enfant/patient/proches/gens/client, aise avec … enfant/gens/client/public/personne/patient/élève, =patient/=patiente/=patience avec … enfant/client/personne/résident/élève, sentir … quand/qu … client/quelqu/résident/patient/enfant, écout* … histoire/famille/gens/résident, chacun … accueilli/écouté, douceur
      remarqu*/voir/sentir … quand … enfant/patient/client/élève/collègue/personne/résident, client/gens/famille/patient/enfant/personne/proches … bouleversé*/inquiet/inquiète/inquiets/triste/énervé*/angoissé*/impatient*, mot/mots juste/justes/gentil, souvenir … goût/prénom/nom/visage, timide
      moment/moments difficile/difficiles, pire/pires jour/moment
      =chaleureux/=chaleureuse, retenir/retient/retenez … nom/visage/prénom, client/visiteur/hôte/patient/usager … perdu
      =patient/=patiente … avec ceux/celles/qui/gens/personnes, ce qu … vraiment … veut/veulent/cherche/besoin, qui va/convient/plaît … personne/client/cliente/visage, ne … pouss* pas, sans forcer/insister, gens/clients … fâché*, entre _ lignes, se/s … senti* … compris/écouté/pris/bien/sécurité, parl* … normalement/doucement/gentiment/calmement, prend* … au sérieux, prend* … temps … pour/avec/écouter, aimable, =gentil/=gentille … quand/avec/même, en deuil
      bon/bonne/doux/douce/patient/patiente/gentil/gentille … avec … patients/clients/enfants/anciens/résidents/visiteurs/animaux/parents/familles, vien* … de perdre, mal du pays, arriv* … colère/larmes, en colère, pire jour/journée/moment
      animal/animaux/bêtes/gens/client/clients/patient/patients/enfant/enfants … peur/souffrent/souffrance, tranquillis*
      confier … souci/problème/peine/secret
      devin* … ce/que/qui, ce qui … plaira/plairait/plaît/conviendra/conviendrait/convient
      où … perd/perdent/bloque/bloquent/coince/coincent, remarqu*/voir/voit … quand … trop … pour, sent*/sente/sentent _ compris/comprise/écouté/écoutés/écoutée
      établi*/mainten*/développ*/entreten*/noue*/tiss*/cré*/constru* … relation/relations … client/clients/partenaire/partenaires/famille/familles/patient/patients/habitant/habitants, sent/sentir/sente/sentez/voit/voir/comprend/comprendre … que/quand/pourquoi … client/cliente/patient/patiente/dame/monsieur/enfant/résident/résidente/personne … fatigué/fatiguée/triste/perdu/perdue/peur/mal/inquiet/inquiète/énervé/énervée
    `,
  },
  {
    facet: 'sharing',
    en: `
      teamwork*, team work/player/spirit/oriented/minded, collaborat*, =cooperate/=cooperates/=cooperating/=cooperation/=cooperative, co operat*, =coordinate/=coordinates/=coordinating/=coordination, cross functional*, liais*, same page
      work … team, pass/transfer/direct/put … right person, work … with other/others/colleague/people, work closely with, part of … team, hand over, handover, information/knowledge sharing
      share/exchange/pass … information/knowledge/info/news/insight, keep … informed/updated/posted/loop/step, so … shift/team/colleague/everyone know, align … team/people/everyone, nothing … lost
      interact … team/department/colleague/stakeholder, align/alignment … stakeholder/department/partner/across/between, work … across … team/department, partner with
      make sure … team/shift/colleague/everyone/next/others … know, keep colleague/team/everyone/others/manager/staff/office/kitchen … date, side by side, hand in hand, talk … each other, report … fault/problem/damage/incident … to
      solve/decide/plan … together, keep … talking to each other, get … to talk _ each other, silo/silos, in … own corner, work/works from … notes
      in _ loop, let/lets/tell/tells/warn/warns … know … when/if, tell/tells/warn/warns … when/if … missing/late/wrong/broken/empty, so … next/morning/night/others … knows/know/finds, ask/asks … colleague/others … who/when/before, leave/leaves … note/message … for, talk/talks/talking … each/one … other/another, everyone/everybody knows
      discuss/discusses/discussed/talk … with … colleague/team/others/doctor/manager, check/checks … with … colleague/team/others/doctor/foreman, never/not/t … decide/decides … alone, ask/asks … what … need/needs … know, where things stand, if nobody … says/tells
      who has/needs to … hear/know … what, who … need/needs … know
      show … draft/work/sketch/progress … early, take … comment/input/idea/suggestion/view … on board, keep … informed/posted/updated, keep … in the picture, everybody/everyone/each … know … what … =to do
      pass … on … morning/evening/night/day/shift/team/crew/colleague/next/others, write/note/record/log … happen/=noticed/saw/done, give … crew/team/colleague/shift/driver/doctor/nurse … information/detail/facts, information … they/crew/team/others … need
      teamplayer/teamplayers
      everybody/everyone/all/team … have/has/get/gets … same/latest/right information/news/version/facts, tell/tells/inform/informs/warn/warns … family/families/relatives/neighbours … when/if/that
      those/people/anyone/everyone/everybody who … not/t there, those/people/anyone/everyone/everybody who … missed/absent
      each/everyone/everybody/all … know/knows … when/what/where … turn/happening/going/do/next, know/knows … when … turn
      partnership with … team/teams/colleague/colleagues/vendor/vendors/stakeholder/stakeholders/department/departments, provide/provides/providing/give/gives/giving/send/sends/sending/share/shares/sharing … =update/=updates/status, share/shares/sharing … with … team/teams/department/departments/colleague/colleagues/others, next shift/team/crew … hear/hears/know/knows/learn/learns/told/find/finds, shift/team/crew … hear/hears … before
    `,
    fr: `
      travail/travailler … équipe/groupe/collectif, travailler … avec … interlocuteur/partenaire/autres/métier, esprit … équipe/collectif/collaboratif/coopératif/coopération, sens … collectif/équipe/collaboration/partage, en équipe, en groupe, jou* collectif, joueur _ équipe
      collaborati*, =collaborer/=collaborez/=collabore/=collaboration, =coopérer/=coopère/=coopérez/=coopération, =coordonner/=coordonne/=coordonnez/=coordination, =passation/=passations, liant, lien … entre, faire _ lien, =passer/=passez/transm*/orient*/transfér*/dirig* … bonne personne
      partag*/échang*/transm*/remont*/pass*/circul* … information/info/connaissance/savoir/consigne/message, tenir/tient/tenez … informé/=courant, =informer/=informe/=informez … collègue/équipe, faire … circuler, =transmissions
      interagi*/interaction* … équipe/service/département/métier/collègue/interlocuteur, étroite collaboration, main =dans =la main, interface entre/avec
      équipe/collègue/tous/relève/suivant/chacun … =sache/=sachent/=savent/=sait/courant/informé, équipe/service/collègue/doivent/savent/faut … =se =parler/=parlent, tout … monde … courant
      régl*/décid* … ensemble, =travailler =ensemble, chacun/personne … dans … coin, se parler … équipe/service/entre, =notes … laiss*
      prévenir/prévient/prévenez/préviens … quand/si/dès, dire/dit/dites … quand … manque/cass*/retard, avert* … quand/si, pour que/qu … sache/sachent/sachions, demander/demande/demandez … collègue/autres … quand/avant/si, laiss* … mot/note/message … pour, passer/passe/passez … relais, tout … monde sait/sache
      discut*/voir/vérifi*/décid* … avec … collègue/équipe/=autres/médecin/chef, jamais/pas … décid* … seul/seule, demand* … ce qu … savoir, où … on … en … est/sommes, si personne … dit
      qui doit/doivent … savoir/apprendre … quoi, on/nous … =se/=nous =parle/=parlons
      chacun/tous/tout … savoir … ce qu … =à =faire, en parl* avec … autres/collègue/équipe/chef/cheffe, parl* … avec … autres/collègue/équipe … avant, montr* … esquisse/ébauche/brouillon/travail … tôt/autres
      noter/écrire/consigner/raconter/transmettre … ce qu … passé/vu/fait/remarqué, raconter … équipe/collègue/relève/suivant/matin/soir, donner … équipe/collègue/chauffeur/médecin/relève … information/détail, information … utile/nécessaire … équipe/collègue
      rien … =perd/=perdu/=perde … entre/équipe/relève/service, information … =perd/=perde/=perdre
      teamplayer/teamplayers
      laiss* … mot/note/message/consigne … équipe/collègue/suivant/suivante/relève/autres/collaborateur
      monde/tous/toutes/chacun/chacune/équipe … même/mêmes information/informations/infos/niveau/version, prévien*/prévenir/averti*/inform* … famille/proches/parents/voisins, ceux/celles … étaient/sont pas là
      chacun/chacune/tous/monde … sache/sachent/sait/savent … quand/où/quoi/ce … tour/vient/passe/doit/faire
      partenariat … équipe/équipes/service/services/fournisseur/fournisseurs/partie/parties, équipe/collègue/collègues/relève/suivant … doit/doivent … savoir/informé/informés/courant, partag* … avec … équipe/équipes/service/services/collègue/collègues/autres, faire/fait/faites/envoy*/donn* … point/points … régulier/réguliers/hebdomadaire/hebdomadaires/situation
    `,
  },
  {
    facet: 'briefing',
    en: `
      active listen*, listener, listen … before/first/carefully/well/actively, clear … communicat*/explanation/writing/summary/recommendation/presentation, communicat* … clearly/effectively/concisely/complex/well/simply/confidently
      explain*, synthesi*, summar*, storytell*, =articulate, popularis*, public speaking, presentation skill, written/verbal/oral/spoken … communication/skill/communicator, one page summary/report/note/memo/overview/letter
      present … finding/result/idea/information/recommendation/insight/solution/conclusion, translate/turn/transform … into … language/action/terms/text/words/insight/recommendation
      make … simple/understandable/clear, ask … right question/questions, remember/remembers/retain/retains … matters/important, plain/simple words, plain language/english, anybody/everybody/everyone/people … understand, get … message/point across, tell/say … clearly
      brief … team/people/staff/client/driver, address … audience/crowd, speak … audience/crowd/front, deliver … speech/talk, moderat*/facilitat* … discussion/workshop/meeting
      =in two/three/few/one/simple/short sentence/sentences/word/words/minute/minutes/lines, clear … note/notes/minutes/instruction/instructions/answer/email, speak/write/answer … clearly/plainly, =concise/=concisely
      show/take … round/around/through … museum/house/site/shop/exhibition/town/office/building/factory, condense, boil … down, nutshell, # … page … into … one/sentence/lines, write … that … can follow/understand
      without/no jargon, plain words/english/language, simple words, explain* … why/how/to … child/children/customer/people/patient/year/layman/client, tell/tells … people/customers/clients/patients/parents … that/why/what/how, so … anyone/anybody/everyone/they … understand/understands/follow/follows, break … bad news, sum/sums … up, another/different/second explanation, put/puts … into words, in front of … class/group/audience/people/children/parents
      talk/talks/speak/speaks … about … to … children/visitors/group/class/public/audience/people, know/knows nothing about, no idea … about/what, tell/tells … story/stories, make/makes … easy to understand/follow
      patient/customer/reader/public/pupil/people/everyone/visitor … must/has/have/should … understand, tell … somebody/someone/people … that … not/won/can/t
      complicated/complex/difficult/technical … simply/clearly/plainly/understandable/easily, complicated/complex/technical … easy to understand, explain … other words/differently, other words
      clear message/messages/handover
      normal/everyday/ordinary words/terms, what … decided/agreed/said … who … not/t there, explain … again/differently/another/other way/words, who … not/t … understood
      in small/little/easy/digestible bites/steps/portions/pieces/chunks/doses
      adapt/adapts/adapting/tailor* … message/messages/language/communication/explanation/explanations … audience/audiences/people/listener/listeners/reader/readers
      mak* … accessible/understandable/clear/simple … to/for/audience/audiences/people, non specialist/specialists/expert/experts, present*/share*/communicat*/explain* … finding/findings/recommendation/recommendations/result/results/conclusion/conclusions … to, provide* … finding/findings/recommendation/recommendations … to, give/gives/giving/deliver/delivers/run/runs/hold/holds … =classes/=lesson/=lessons/=courses/=workshop/=workshops, give/gives/run/runs … =course for/in/on/about
    `,
    fr: `
      écoute active, savoir/sait/savez écouter, écout* avant/abord, communication claire/fluide/efficace/écrite/orale, communiqu* … clairement/efficacement/aisément/aisance/facilement/bien/clarté
      =synthèse, synthétis*, synthétique, pédago*, vulgaris*, expliqu*, clarté, restitu* … information/résultat/analyse/synthèse, capacité _ restitution, compte rendu, rendre/rend/rendez/rendrez/rendra/rendent … compte, =l =essentiel
      présentation orale, aisance … oral/orateur, prise _ parole, s exprim*, exprim*/dire/dit/dites … clairement, présent* … résultat/solution/idée/projet/recommandation/conclusion
      faire passer … message/idée, poser/pose/posez … bonne/bonnes question/questions, retenir/retient/retenez … essentiel/important, rend* … clair/simple/compréhensible, simple … compliqué, mots/termes simples, monde/chacun … compren*
      anim* … atelier/comité/formation, formul* … recommandation, adress* … public/auditoire, parler _ public, modér* … discussion/débat, transmission claire
      en deux/trois/quelques/peu/une/simple … phrase/mot/minute/ligne, écout* … bien … question/répondre, pose/poser … question … avant/répondre, =apprend/=apprendre/=apprenez … débutant/élève/novice, racont*, parler clairement/simplement, répond* clairement
      résum* … page/pages/texte/réunion/entretien/rapport, =résumer/=résumez, écri*/rédig* … mode/modes … emploi, simple/simples mot/mots/terme/termes, qu … tout _ monde … compren*
      sans jargon, mots simples/clairs, langage simple/clair, dire/dit/dites … gens/clients/patients/parents … pourquoi/ce/que, pour que … compren*, annonc* … mauvaise nouvelle, =résumer/=résumez, résum* … discussion/rapport/séance/essentiel/situation/dossier/texte/réunion, autre/deuxième/nouvelle explication, rendre … clair/compréhensible, mettre … en mots, devant … classe/groupe/salle/public/enfants/parents
      parl* … à … enfants/visiteurs/groupe/classe/public/retraités/élèves, racont* … enfants/visiteurs/public/histoire, y connaît rien, connaissent/connaît rien, compréhensible, facile _ comprendre
      patient/client/lecteur/public/élève/gens/visiteur … doit/doivent/puisse/puissent … compren*, savoir dire … quelqu/client/gens/famille … que/qu
      expliquer/réexpliqu* … autrement/différemment, d autres mots
      =storytelling
      consigne/note/message/mail/courriel/réponse/instruction claire/clair/claires/clairs
      mots normaux/ordinaires/quotidien, mots … tous jours, expliqu*/recommenc*/reprend*/reformul* … autrement, qui … pas … compris
      par/en petites/petits/petite/petit bouchées/bouchée/étapes/morceaux/portions/doses
      adapt* … message/messages/discours/langage/vocabulaire/communication/explications
      rend* … accessible/accessibles/compréhensible/compréhensibles/clair/claire/simple … à/au/aux/pour, non spécialiste/spécialistes/initié/initiés, dispens*/anim* … cours/leçon/leçons/atelier/ateliers, =donner/=donne/=donnez/=donnent cours/leçon/leçons/atelier/ateliers, fai* découvrir … client/clients/visiteur/visiteurs/public/hôte/hôtes/élève/élèves, présent*/restitu*/communiqu* … résultat/résultats/recommandation/recommandations/conclusion/conclusions … à/au/aux
    `,
  },
  {
    facet: 'negotiation',
    en: `
      negotiat*, persua*, convinc*, influencing, influenc* … skill/stakeholder/others/people/decision/without, diplomac*, diplomatic*, mediat*, de escalat*, bargain*, haggl*, win win, common ground, settlement, sales skill
      conflict resolution/management, resolve/handle/manage/defuse/settle … =conflict/=conflicts/dispute/disagreement/argument/tension, tense situation, talk … down
      close/closing … deal/sale/contract, find/reach/seek/get/build/create/bring … agreement/compromise/consensus/arrangement, to … agreement, both side … happy/accept/agree, everybody/everyone … live/agree, get … to agree, sell … idea
      good/better price/terms/condition/deal, burn … bridge
      back to … table, both … live/satisfied/parties/sides, win … over/customer/client/donor/contract/deal, talk/talks … into, raise/raises … money/funds, upsell*, who disagree, settle … argument
      bring/push/get/talk … price/rent/supplier … down, get … side/party/tenant/owner/people … agree
      get/bring … =talking, get/bring … =to =talk/=agree
      agree/agrees/agreeing … on/with … price/date/plan/instalment/terms/rent/conditions, find/finds … middle ground/compromise, t/not get along/on, neighbour/family/families/party/tenant … quarrel/argue/fight/dispute/conflict, both sides/parties, meet … halfway, payment plan, smooth* … over, reach/reaches … deal/agreement, get … on board, get/gets … to agree, hold … line
      first offer/price, raise/raises/put/puts … prices … up/every, both … happy/satisfied/agree/sign, lose face, landlord _ tenant, find/finds … something … both
      get/gets … people/passenger/guest/customer/tenant … to cooperate/pay/leave/listen/accept/sign, hate … each/one another, don/t … talk/speak … to each other, find/finds … with … each/them … sum/solution/arrangement
      objection/objections, until … agreement/agree/agreed, reach … agreement/deal/compromise, go/goes between … and
      gets/get/bring/brings … to _ table, back to _ table
      fight/fights/argue/argues/quarrel/quarrels … over/about, sort/sorts/settle/settles … it/this/that/things out … both/between/so
    `,
    fr: `
      négoci*, persua*, =convaincre/=convaincant/=convaincante/=convaincs/=convainc, conviction, influenc* … décision/équipe/partie/interlocuteur, diplomat*, =médiation/=médiateur/=médiatrice, argument*, concili*, gagnant gagnant, =closing/=closer
      résolution _ conflit, gérer/gestion/désamorc*/apais*/résoudre/régl*/calm* … conflit/tension/désaccord/litige/dispute, situation tendue/conflictuelle
      trouver/cherch*/obten*/obtient/amen*/mettre/met/mettez … accord/compromis/entente/consensus/arrangement, conclu* … contrat/vente/affaire/accord/marché
      sens/talent commercial, fibre commerciale, défend* … choix/idée/point/position/projet, bonne/meilleure condition, bon/meilleur prix, sans fâcher
      bon sens commercial/négociation
      ramen* … table, terrain _ entente, =démarcher/=démarchage/=démarchez, gagn* … client/marché/contrat/donateur, collect*/lever/levée … fonds/dons, pas … accord, satisfai*/contente … deux/parties, =marchander, deux parties
      baisser … prix/loyer, porte =à porte, sans perdre … client/fournisseur/partenaire
      amen*/amène … =se =parler/entendre, amen*/amène … accord, faire … =se =parler
      s entendre … avec/sur/prix, mettre … accord, ne … entend* pas, se/s … disput*, couper … poire, deux/les parties/côtés/camps … accord/content*/accept*, voisin/voisins/famille/familles/locataires … conflit/dispute/brouill*/litige, convainc*, apais* … conflit/tension/dispute/voisin, arrangement/plan … paiement, concession/concessions, trouv* … accord/arrangement/compromis
      =marchander/=marchandez
      première offre/prix, augment* … prix/tarifs, deux … contents/satisfaits/accord/signent, perdre … face, propriétaire _ locataire, y trouv* … leur/son compte
      amener/amène/amenez … à … rendez/signer/accepter/payer/coopérer, se détest*, ne se =parlent plus, trouv* avec … chacun/=eux/=lui/client … somme/solution/accord/arrangement
      objection/objections, navette entre, tomber … accord, jusqu … accord, trouver … compromis
      négotiat*
      arrive/arriver/arrivent _ quelque chose … aux/les deux, aille/convienne/convient/va … aux deux, à =la =même =table
      =dispute/=disputent/=disputes/=chamaillent/=fâchent/=bagarrent … arrang*/trouv*/calm*/régl*/partent/repart*, se =disputent/=chamaillent/=bagarrent
    `,
  },
  {
    facet: 'leading',
    en: `
      leadership, =leader, lead/leading/led/manage/run/running/head … team/people/group/staff/crew/brigade/volunteer/employee, guide … team/staff/crew/employee, team lead/leader/manager/management/building/development, people management/manager/leader/leadership, staff management
      delegat*, supervis* … team/staff/people/worker/employee/operator/technician/apprentice, in charge of … people/team/staff, rally*, bring … people along
      motivat*/inspir*/energis*/encourag* … other/others/team/people/staff/colleague, develop/grow/empower _ team/people/staff/leader/talent, talent/people/staff/employee development, assign … task/role/work/job, distribut* … task/work/workload
      give … everybody/everyone/each/them … work/job/task/role, hand out … work/task
      head of … kitchen/team/department/brigade/crew/ward, in charge of … shift/kitchen/ward/floor, responsible for … team/people/staff/employee/apprentice, motivate … volunteer/employee/worker/crew/player, best out of, set … example/direction
      bring/get … out … best, hire/recruit … train … staff/people/team/cook/seller/employee, decide … who … work/do/serve/go/get, tell … team … what … do
      share/shares/hand/hands/give/gives … out … work/shift/shifts/job/jobs/task/tasks, who does what, tell/tells … team/crew/shift/people/them … what to do, in charge of … people/staff/team/crew/apprentices, run/runs … team/kitchen/shift/crew/floor/ward, get/gets … pulling/working together, keep/keeps … crew/team/troops … going/motivated/together, # people/staff/employees/cooks/drivers … under
      right people/person … right place/job/post/table/flight/shift/spot, keep/keeps … whole/thing/things/show/place … moving/running/going, look/looks … to you, tells … who goes/works/does … where/what, crew follows/follow
      give/gives … everybody/everyone/each/them … something/job … to do
      lead … people/somebody/someone/anybody/anyone/staff/others/colleague
      put/puts/putting … people/everyone/everybody/staff where, who can do what, who … good/best at what, people/everyone/everybody … where … good/best
      see/sees/decide/decides/know/knows … who … go/goes/should/does … who, who … to _ bar/terrace/floor/desk/counter … and who
      share/convey/communicate/carry … vision
      team cohesion, look/looks/looking/turn/turns/turning … at/to … you/her/him/them … what to do, look/looks/looking/turn/turns/turning to … for … direction/instructions/answers/guidance
    `,
    fr: `
      leadership, =leader/=leaders, manag* … équipe/collaborateur/personne, management équipe/humain/opérationnel/transversal/participatif/proximité, managéri*, encadr*, =déléguer/=délègue/=déléguez, meneu*
      dirig* … équipe/brigade/=personnes/personnel, direction _ équipe, chef/cheffe/responsable _ équipe, anim* … équipe/réseau, gérer/gestion … équipe/personnel, équipe … diriger/encadrer, supervis* … équipe/personne/opérateur/technicien
      motiv*/=encourager/=encourage/=encouragez/=encouragent/=encourageant … équipe/troupe/collaborateur/autres, développ* _ collaborateur/talents, embarqu* … équipe/autres/collaborateur/collègue/gens/monde, =fédérer/=fédère/=fédérez/=fédérateur/=fédératrice, mobilis* … équipe/collaborateur, responsabilis* … équipe/collaborateur, guid* … équipe
      prendre/prend/tenir/tient … =rênes, faire/fait/fera … évoluer … équipe/collaborateur, répart*/distribu* … travail/tâche/rôle/mission, confi* … dossier/rôle/tâche/mission/chacun, faire/fait _ monter/grandir/progresser … équipe/collaborateur, donner/donne _ cap
      donn*/trouver … chacun/chacune … travail/tâche/rôle/place/mission, motiv* … bénévole/employé/collègue/salarié/joueur/gens/personnel, tête … brigade/équipe/service/cuisine, responsable … équipe/service/brigade/personnel, donner/montrer … exemple, entraîn* … équipe/autres/monde
      tirer/sortir … meilleur, =recruter/=recrute/=recrutez … =former/=forme/=formez, décid* … qui … quoi/sert/fait/travaille/va
      mener/mène/diriger/dirige/gérer/gère/encadr* … équipe/brigade/atelier/cuisine/équipage, répart* … travail/tâches/horaires/rôles/postes, qui fait quoi, dire/dit … équipe/équipage … … quoi/faire, # personnes/collaborateurs/employés/cuisiniers/chauffeurs … sous, soud* … équipe, faire/fait … avancer … groupe/équipe/monde, faire/fait travailler … ensemble, confi* … tâche/rôle/travail
      bonne personne … bon/bonne place/endroit/poste, faire/fait … tourner … équipe/boutique/service/maison, qui va/travaille … où, répart* … rues/chantiers/clients/chambres/tables/zones/=tournées/postes
      donner/donne/donnez … à chacun/tous/tout … quelque chose/tâche/rôle … faire
      qui peut/sait faire quoi, qui … bon … quoi, =met/=mettre/=mets/=place/=placer/=placent/=placez … gens/chacun/chacune … où, confi* … chacun … sait/sache … faire
      animation … personnel/équipe/équipes/collaborateurs, port*/partag*/incarn* … vision
      cohésion … équipe/groupe/collaborateurs, anim*/développ*/renforc*/assur*/favoris* … cohésion, attend*/tourn* … savoir quoi faire, tourn* vers elle/lui/vous/toi, savoir quoi faire … elle/lui/vous
      attend* … dis*/dire/montr* … quoi/comment faire
    `,
  },
  {
    facet: 'pressure',
    en: `
      under … pressure, =pressure, tight/short/strict … deadline/schedule/timeline, fast paced/moving, high pace, =emergency/=emergencies, interrupt*, hectic, quick turnaround, high stakes
      busy environment/shift/kitchen/evening/weekend/restaurant/night, high/heavy/large _ workload, when … hectic, minutes before, against _ clock, last minute, full … night/house
      phone/telephone/bell … =stop/=stops/=stopping/=ringing, never stop/stops … ringing, when … alarm/ambulance/siren/emergency, every second/minute count/counts, race against, orders … pour/pile/fly … in/up, rush hour, work/act/react … fast/quickly … when
      queue … door/street/corner, long queue/queues, hundred/hundreds/thousand/thousands … customer/people/guest/visitor/meal/call … hour/minutes/evening/day/once
      several/many … patient/customer/order/guest … =at once
      queue … never/out/door/long/round/around, everything/everyone/everybody … at once/yesterday, wants/want … yesterday, no time … breathe/lunch/think, flat out, phone … never/not … stops/stop/quiet, month/year/quarter end, just before christmas/holidays, all … come/arrive/ring/call … same time
      trains/planes/ferry/ferries/customers/guests/ships … t/not wait, # … people/customers/patients/calls/orders … within/in … # minutes/minute/hour, forty/thirty/twenty/fifty/hundred … people/customers/calls … minutes/hour, queue … customers/people/guests/cars, all want/wants … now/once
      phone/telephone … not/t/never … stop/stops/quiet
      # … ship/ships/truck/trucks/lorry/lorries/car/cars/plane/planes/guest/guests/plate/plates/meal/meals/table/tables/visitor/visitors/pupil/pupils/child/children/message/messages/mail/mails/alarm/alarms … … within/in # minutes/minute
      freeze/freezes/panic/panics … when, not/t freeze/panic, # … people/customers/guests/patients/calls … same time/once, respond*/react* … emergency/emergencies/alarm/alarms
    `,
    fr: `
      sous … pression, =pression, délai … serré/court/contraint/tendu, urgence, interruption, interrompu, cadence, plein service, minutes avant, dernière minute, contre _ montre, soir/samedi/service complet
      pic/pics … charge/activité/appels, forte activité, rythme … soutenu/intense/élevé/rapide, activité … intense/soutenue, environnement … exigeant/intense
      quand … monde/bourré/=déborde/file/accélère/queue, charge … travail … importante/élevée
      téléphone … arrêt*/cesse/partout, sonn* … arrêt/cesse/partout, quand … chauffe/alarme/ambulance/sirène/urgent, vite … quand/ambulance/alarme, faire vite, chaque seconde/minute … compte, course … montre, commande/appel/client … tomb*/afflu*/pleuv*/arriv* … même temps, commande/appel/client … tomb*/afflu*/pleuv*, coup _ chaud
      queue/file … rue/porte/trottoir/dehors, cent/cents/mille/milliers/centaines … client/personne/couvert/visiteur/appel/repas … heure/minutes/soir/jour/fois, chaque geste compte, cuisine/service/équipe/bureau … débord*
      plusieurs … client/patient/commande … =en =même =temps
      file/queue … s arrêt*/longue/porte/rue/finit, tout … pour hier, pas … minute … à soi/pour/pause/souffl*, =téléphone … arrête/sonner/sonne, fin _ mois/année, bouclement*, avant … noël/fêtes, tous/tout … arriv*/appell* … même temps/fois, veut/veulent … pour hier
      trains/avions/clients … attendent pas, # … personnes/clients/patients/appels/commandes … en … # minutes/minute/heure, file/queue … clients/gens/voitures/personnes/attente, tous veulent … en même temps
      téléphone … arrêt*/cesse pas, téléphone … pas … arrêt*
      # … client/clients/personne/personnes/appel/appels/commande/commandes/bateau/bateaux/camion/camions/avion/avions/assiette/assiettes/repas/table/tables/visiteur/visiteurs/élève/élèves/enfant/enfants/message/messages/mail/mails/alarme/alarmes … … en # minutes
      perd*/perdre … moyens/pédales/pied, # … clients/personnes/patients/appels … même temps/fois, réag*/répond*/interven* … urgence/urgences/alarme/alarmes
    `,
  },
  {
    facet: 'flexibility',
    en: `
      flexib*, adaptab*, adapt*, =agile/=agility, versatil*, multi skilled, uncertaint*, ambiguity, unexpected, plan b, =pivot/=pivots/=pivoting, open/openness … change, embrace _ change, react … quickly
      cope/deal/handle/navigate/comfortable … change/ambiguity/uncertainty/unforeseen, manage … ambiguity/uncertainty/unforeseen, plans … change/changing, priorities … change/changing
      change/changing … priority/plan/circumstance/environment/requirement/direction/exercise/approach/method/course/tack, switch … task/plan/gear/between/role/station, adjust … change/priority/plan, when things/something/plan/circumstances … move/change/fall
      no day … same/like/alike/other, no two … same/alike, plan/schedule … rarely/never/seldom … survive/hold/last, change … with it, jump in, fill in for, help/jump/step/work … where … needed, what … day … brings, last minute/moment change/changes
      new/unfamiliar/unexpected/unforeseen situation/circumstances, change … mind, one day … next, plan/route/programme/schedule … redrawn/redone/changes
      when … rains/late/changes … move/rearrange/reshuffle, move … work/tour/shift … around
      someone/somebody/driver/colleague/one … sick/ill/absent/stuck, change/changes … mind, plan … window, redo/redraw/rebuild/rework/reshuffle … plan/schedule/rota/route/programme, no/not … two … alike/same, turn/turned … upside, different … tomorrow, switch/swap … between … task/till/section/station
      wherever/anywhere … needed/short/help, where … we … short, no routine, t/not … like/love routine, help/helps out … in/at/on … wherever/kitchen/counter/bar, hop/hops … between, floater, springer
      change/switch/adjust … programme/program/route/itinerary/plan/schedule/order … when/if/because
      every/each day/week/month/morning … different/another/new … department/team/place/site/shop/school/ward/office/house/task/job, take … as they come, take … as it comes
      not one day … like/same, no _ day … like/same
      if/when … cancelled/cancels … redo/redoes/replans/replan/new/again/another, redo/redoes/redoing … plan/plans/schedule/rota/route/everything
      won/not … be … same/job, today … tomorrow … different/change/changes/something
      keep/keeps changing, rota/plan/plans/schedule/schedules/things/task/tasks/job/work/route/routes/programme/days/situation … change/changes … every/daily/weekly/constantly, rota/plan/plans/schedule/schedules/things/task/tasks/job/work/route/routes/programme/days/situation … change/changes all the time
    `,
    fr: `
      flexib*, adaptab*, s adapt*, =adapter/=adapte/=adaptez/=adaptation, =agile/=agiles/=agilité, polyvalen*, soupl*, touche =à tout, plan b, imprévu*, =aléa/=aléas, incertitude, ambiguïté, rebond*
      ouvert*/ouverture/prêt* _ changement, gérer/gestion/face/accept*/accompagn* … changement/imprévu/aléa, environnement … mouvant/changeant/évoluti*, évolution constante/permanente/rapide
      chang* … plan/méthode/poste/cap/tâche/priorité/programme/exercice/avis, plan … chang*, quand ça/tout/date/plan/planning/programme/situation/règle … change/saute/bouge, quand ça … marche/prend/passe pas, refai*/refaire/recommenc* … quand … change/tombe/annule/absent/malade, refai*/refaire … plan/planning/programme/horaire/=tournée/=tournées/itinéraire
      aucun/pas … jour/journée … ressembl*/même/autre/pareil*, jamais … même/pareil/pareille, plan/planning/programme … tenir … rarement/jamais, plan/planning/programme … boug*/saut*, là où … besoin, minute … chang*, chang* … dernière minute, langue/tâche/poste/machine … =à =l autre, rarement/jamais comme prévu
      situation nouvelle/imprévue/inattendue, nouvelle/nouvelles situation/situations, client/patron/chef … chang* … avis, un jour … lendemain/autre, plan/planning/=tournée/=tournées … refait/redessiné/modifié
      quand … pleut/tard/change … déplac*/réorganis*, déplac* … travail/=tournée/=tournées/équipe
      quelqu/chauffeur/collègue/quelqu un … malade/absent/coincé/retard, client/clients … chang* … avis, tout … boulevers*/chamboul*, passer … tâche/poste/autre … à … autre, matin … après midi … autre, jamais … pareil/prévu, chaque jour … différent/autre
      là où … manque/faut, partout où, pas … routine, remplace* … partout, volant/volante … étage/service/équipe/magasin, un jour … en/à/au … lendemain
      quand/si/lorsque/dès … chang*/modifi*/adapt* … programme/itinéraire/parcours/plan/route/=tournée/=tournées, chang* … programme/itinéraire/parcours/plan/route/=tournée/=tournées … quand/si/selon/lorsque, chang* de programme/itinéraire/parcours/plan/route/=tournée/=tournées
      chaque/tous jour/semaine/mois/matin … autre/nouveau/nouvelle/différent/différente … équipe/lieu/service/site/école/magasin/crèche/tâche, prendre … comme … vient/viennent
      refait/refaire/refont … tout/plan/planning/programme/=tournée/=tournées/itinéraire, si/quand/lorsqu … supprimé/annulé/annulée/annule/supprimée … refait/change/autre/nouveau
      sera/seront pas … celui/celle/même/mêmes/ceux
      bouge/bougent/change/changent … sans arrêt/cesse, planning/horaire/horaires/plan/plans/programme/tâche/tâches/travail/logiciel/logiciels/produit/produits/situation … bouge/bougent/change/changent … chaque/souvent, bouge/bougent/change/changent … tout temps
    `,
  },
  {
    facet: 'learning',
    en: `
      fast/quick/rapid/keen/continuous/lifelong/eager learner, learn … quickly/quick/fast/rapidly, quick/quickly … learn/pick, =willing/eager/keen/desire/ready/hungry/want/appetite/ability/able/willingness … learn, continuous learning, trainable
      pick … up … quickly/fast/new/tool/skill, learning agility/mindset/curve, growth mindset, learn … new, self taught, self development, keep learning, interest … learning, show … once
      learn … from … mistake/feedback, ask … feedback, open/receptive/accept/welcome/receive/seek/take … feedback/criticism/guidance, act … on feedback
      understand/grasp … quickly/fast, stay … abreast/current/date, keep abreast, keep yourself/himself/herself … date, keep up with … new/change/development/technology, better every day/week, not know everything
      get to know … machine/tool/product/software, open to … shown/new/learning/ideas, try … new … tool/tools/machine/software/method, take/accept/welcome … advice
      does/do/doing … differently/better … next time/shown/told, take/takes … advice/tip/remark/criticism/correction, keep … learning, go/goes … look … up, asks/ask … question … when, we … show … once
      be told/shown … wrong/better/again, being corrected, take … correction, wants/want/eager/keen/happy to … learn, everything … new, no previous/prior … knowledge
      ask … when … unsure, same mistake … twice/again, get/gets … wrong … again/until
      find … feet, get/gets/getting to grips, better every/each day/week
      show/shows/shown … once … … gets/get/does/can/knows/remembers/runs, listen/listens … corrected/correct/corrects, better next/the time
      keep/keeps/keeping/stay/stays/staying current/abreast with/of/on, watch/watches … once/twice … do/does/know/knows/remember/remembers, watch/watches … do … once/twice
    `,
    fr: `
      appren* … vite/rapidement, capacité/envie/volonté/soif/goût/plaisir/=désir … apprendre/apprentissage, =apprendre, appren* … nouveau/nouvelle/nouveaux/nouvelles/métier/logiciel, apprenant*, autodidacte, assimil* … vite/rapidement
      prise _ main rapide, prend/prendre vite/rapidement … main, monter/montée … compétence, se/te/vous/s former, formation continue, remise/remettre … question
      accept*/écout*/reçoi*/recevoir … critique/remarque/feedback, montr* … fois
      demand*/sollicit* … feedback/retour/commentaire/remarque, accept*/écout*/recevoir … conseil, tirer/tire … leçon/enseignement, appren* … erreur
      vite/rapidement … compren*/retenir/retien*, compren*/retien* … vite/rapidement, =demande/=demander/=demandez/=demandent … avis, tenir compte … avis/remarque/conseil/critique, se tenir … courant/informé/jour, envie/volonté/désir … progresser
      essay* … nouveau/nouvel/nouveaux/nouvelle/nouvelles … outil/machine/logiciel/méthode, accepter/écout*/suivre … conseil/conseils
      refai*/fait/faire … autrement/mieux … quand/après/fois, quand on … montre/explique/corrige, =accepte/=accepter/=acceptez … remarque/critique/conseil/correction, pose/poser/posez … question … quand, apprend* … regard*/montr*
      accept* … qu … dise/montre/corrige/reprenne, se laisser … montrer/corriger, tout … nouveau, envie … apprendre/progresser, aucune connaissance préalable
      même erreur … deux/fois, deux fois … même erreur, se tromp* … recommenc*
      prendre/prend … =marques, trouver … =marques/=repères, progresser … jour/semaine/mois
      montr* … une fois … débrouille/sait/retient/souvient/fait/refait, écout* … corrig*, mieux … fois … après/suivante/prochaine
      =se =tenir/=tient … jour/courant, =vous =vous =tenez/=tenir … jour/courant, =reste/=rester/=restez … à jour, =reste/=rester/=restez _ =courant, regard* … une/deux fois … fait/faire/refait/refaire/sait
    `,
  },
  {
    facet: 'improvising',
    en: `
      resourceful*, improvis*, =make/=makes/=making =do, workaround*, pragmati*, scrappy, can do attitude/mindset/approach/spirit, =handy, handyman, on the spot, patch … up, roll … sleeve
      with what/whatever … hand/available/have/there/got, fix … with … hand/have, practical … mind/mindset/approach/person/solution/sense, hands on attitude/approach/mentality/mindset/person, little/limited … resource/means/equipment
      find … another/other way/solution, solution when
      what/whatever … lying around/there, with what … left/fridge/cupboard/shed, find … way … when/missing/without/anyway, when … die/crash/fail/missing … carry/use/find/continue, carry on … without/anyway/with, do without, out of nothing, think … feet, quick fix, tinker*
      if/when … part/tool/prop/ingredient/item … missing/broken/gone, with what … in … van/fridge/cupboard/drawer/toolbox/kitchen/car, manage/cope … anyway/without, out of … cardboard/scrap/leftover
      fix/repair … anything/everything
      something … go/goes/went … wrong, spare/right part/tool/ingredient … missing/never/not/late, fix/fixes/repair/repairs … anyway/somehow, make/makes do, make/makes … work … anyway/somehow, get/gets by, no/without … manual/spare parts/instructions/right tool, rig … up, when … delivery/part/truck/ingredient … late/missing/arrive
      t/not … everything we need, t/not always … have … what/right, with what we have, middle … nowhere, no workshop/shop/supplier … near/nearby
      part/parts … no longer … made/available/sold, part/parts … hard to find
      come up with something, something/solution/fix/repair/patch … hold/last … till/until, temporary fix/repair/solution, hold … together with tape/string/wire
      make/build … himself/herself/themselves/yourself, part/parts … not/t/no … bought/available, make/makes do with
      with what is/s/are … there/hand/available/left/around/workshop/cupboard/fridge/drawer/shed/garage/store/van
    `,
    fr: `
      débrouill*, improvis*, système D, sens/esprit pratique, bon sens pratique, moyen _ bord, solution _ contournement/fortune, bidouill*, bricol*, pragmati*, astucieu*, =ingénieux/=ingénieuse, ingéniosité
      faire/fait avec, avec =ce =qu … =a/=ont/=avons/=avez/=reste, sous … main, peu _ moyens, ressource limitée, pied levé, trouv* … solution quand, trouv* … autre … solution/moyen/chemin/façon
      avec ce qui … traîne/reste/trouve/main, ce qui … traîne, trouver … moyen/solution/façon … quand/malgré/manque, quand … pièce/outil/matériel/ingrédient/produit/personne/quelqu … manque, continu* … sans/avec … papier/électricité/ordinateur, sans … électricité/ordinateur/outil/internet/matériel, partir … rien, trois fois rien
      si/s/quand … manqu* … fabriqu*/trouver/remplac*/bricol*, avec ce que/qu … camionnette/frigo/tiroir/atelier/cuisine/placard/voiture, s arrang*, faire/fabriqu* … avec … carton/récup*/restes, récup
      réparer … importe quoi, réparer … tout
      quelque chose … =casse/=cloche/=lâche/=foire, pièce/outil/matériel/décor/livraison … manque/retard/arrive pas, répar*/fai*/continu* … quand même, avec =ce =qu … sous/main/a/là, sans … mode … emploi/notice/pièce/outil, trouv* … moyen … malgré/quand/si
      pas … toujours … ce qu … faut, avec ce qu … on a, avec ce qu … a/ont … sac/poche/bord, loin de tout, au milieu … nulle part
      pièce/pièces … ne … fabriqu*/plus/trouv*
      solution/réparation/bricolage/quelque chose … tenir … jusqu/jusque, réparation/solution provisoire/temporaire, solution _ fortune, moyens _ bord
      fabriqu*/bricol* … =même, pièce … existe/existent plus, pièce … plus … fabriqu*/trouv*/disponible, avec … trois fois rien
      avec ce qu … trouve/reste/main/atelier/placard/frigo/tiroir/garage/camionnette
    `,
  },
  {
    facet: 'ideas',
    en: `
      creativ*, =innovative/=innovate, innovat* … idea/solution/mind/mindset/thinking/approach/spirit/person, inventive*, imaginat*, originality, original … idea/thinking/solution/approach, =out =of box, outside box, brainstorm*, unconventional, ideation
      =ideas, new/fresh/bold/novel/own/different … idea/angle, better way, come … up with … idea/solution/concept/way, think differently, pioneer* spirit
      develop/create … concept/idea/format/theme, own concept/idea/recipe, nobody/anyone … tried/thought/done … before, no one … tried/thought/done … before, never … done/tried/seen … before, invent/create/make/build … something new, try … new … thing/recipe/way/idea, surprise … guest/customer/visitor/audience
      surprised by/with, nobody/anyone … knows/seen/has … yet/before, new/other way/ways … doing
      own ideas, try/find/create/invent/think … something new/different, propose/suggest/bring/bringing … idea/ideas, nobody … thought/tried, no one … thought/tried, surprise … guest/customer/audience/children/people, dream* up, more fun/beautiful/interesting, renew* … menu/window/offer/programme
      make/makes … care/laugh/curious/dream/listen, not/t … another/same … textbook/routine, fresh look/eye/eyes/view, same … ten/five/twenty years
      come/comes/came up with … things/ideas/idea/solution/solutions/one
      fresh thinking/ideas/eyes/look/wind/approach, menu/window/windows/display/displays/programme/program/website/design … same … years/ages/decades, looked/look/looks … same … years
    `,
    fr: `
      =créatif/=créatifs/=créative/=créatives/=créativité, =innover/=innovant/=innovante, novat*, inventi*, inventer, =imaginatif/=imaginative/=imagination, originalité, conceptuel*
      esprit _ innovation/invention, goût/sens/capacité/passion/intérêt … innovation, =idées, idée … originale/nouvelle/neuve/novatrice/innovante/fraîche, nouvelle idée, propos* … idée/solution/amélioration/piste, piste … différente
      hors _ cadre/sentier/boîte, sort* … cadre/sentier, penser autrement/différemment
      développ*/crée*/imagin* … concept/format/thème/univers, propre/propres concept/idée/recette/création, personne … encore/jamais … essay*/fait/pens*/vu, =jamais =vu, créer/inventer/faire … quelque chose … nouveau/neuf, surpren* … client/invité/public/visiteur
      être … surpris … par, manière/façon … nouvelle/différente/autre, autre/nouvelle/nouvelles façon/manière/manières
      propre/propres … idée/idées, trouv*/créer/crée/invent*/essay* … quelque chose _ nouveau/autre/original, propos*/apport*/amen* … idée/idées/nouveauté/nouveautés, personne … pensé/essayé, surpren* … hôte/client/public/enfants/gens, renouvel* … carte/vitrine/offre/programme
      donner/donne … envie … découvrir/lire/apprendre/manger/goûter, rendre … vivant/amusant/passionnant, regard neuf, œil neuf, nouveau souffle, invent* … plat/plats/jeu/jeux/recette/histoire/activité
      =brainstorming/=brainstormings
      trouv* … =idées/genre/truc/trucs … idée/idées, trouv* … genre … idée/idées/truc/trucs/chose/choses
      faut/veut/voulons/cherch*/besoin … =du =neuf, vitrine/vitrines/carte/cartes/menu/menus/site/sites … se ressemblent, vitrine/vitrines/carte/menu/menus/programme/décor/site … même/mêmes … depuis, même/mêmes … vitrine/vitrines/carte/menu/menus/programme/décor … depuis
    `,
  },
]

/** Words that often go with a skill and can also mean something else. They count half. */
export const HINTED: readonly SkillRow[] = [
  { facet: 'cause', en: '=analysis skill, analytics mindset, complex problem/issue, puzzle, analyse … data/information/situation/trend/figure/result, [analysis]', fr: 'trouver _ solution, problème complexe, dysfonctionnement, logique, analyser … donnée/résultat/situation/information/besoin, [analyse]' },
  { facet: 'judgement', en: 'decide, informed decision', fr: 'décider, arbitrer/arbitrage, =recul' },
  { facet: 'sequencing', en: 'roadmap, logistics planning, =timing, first … then', fr: 'feuille route, =timing, d abord … ensuite/puis/après' },
  { facet: 'prioritising', en: 'workload', fr: 'gérer _ agenda' },
  { facet: 'resources', en: '=budget/=budgets', fr: '=budget/=budgets, rentabilité' },
  { facet: 'precision', en: 'quality standard/control/work, high standard … work, observation skill/ability, =observant, get … right', fr: 'travail/sens _ qualité, sens _ observation, observateur/observatrice' },
  { facet: 'vigilance', en: '=alert, whole shift', fr: '=attentif/=attentive, pendant tout … service/nuit/poste' },
  { facet: 'reliability', en: 'complian* with, safety rule, consistent*, =responsible, =reliability, rain or shine', fr: '=fiabilité, conformité … norme/règle/procédure, autocontrôle, tous temps' },
  { facet: 'challenge', en: 'be/=are/=is/highly =driven', fr: '=ambition, [exigence]' },
  { facet: 'initiative', en: 'take … responsibility, driving force, =alone, from scratch, blank page/sheet/slate', fr: 'responsabilis*, être/est/êtes/sera/serez/souvent/parfois/reste*/travaill* … =seul/=seule, =seul/=seule … nuit/magasin/cuisine/bureau/boutique/soir/week/matin/place/site/route/poste, [seul], [seule], feuille blanche, part*/repart* … zéro' },
  { facet: 'support', en: 'customer service', fr: 'assister … équipe, [=service]' },
  { facet: 'empathy', en: 'relationship, customer facing, client facing', fr: '=écoute, contact client' },
  { facet: 'sharing', en: 'communicat* with team/colleague/stakeholder', fr: 'équipe/mode/contexte/environnement … pluridisciplinaire/multidisciplinaire/transverse' },
  { facet: 'briefing', en: 'give/make/hold/prepare/deliver … presentation, listen, =presenting', fr: '=présenter/=présentez, faire/préparer … présentation' },
  { facet: 'negotiation', en: 'influence, commercial acumen/awareness/mindset, =assertive, assertiveness', fr: 'influence, aisance commerciale, =assertif/=assertive, assertivité' },
  { facet: 'leading', en: 'lead … project/workstream, =supervise/=supervises/=supervising/=supervision', fr: '=management, piloter … équipe, supervis*, =délégation' },
  { facet: 'pressure', en: 'deadline, demanding environment/role, high volume', fr: 'rythme' },
  { facet: 'flexibility', en: '=change/=changes, dynamic environment', fr: '=changement/=changements' },
  { facet: 'learning', en: '=learn/=learning', fr: 'nouvel/nouveau/nouveaux/nouvelle outil/technologie' },
  { facet: 'improvising', en: 'hands on', fr: 'sens _ concret, hands on' },
  { facet: 'ideas', en: '=innovation, continuous improvement', fr: '=innovation, amélioration continue, =idée' },
]
