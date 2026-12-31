import type { SkillRow } from '@/hiring/words-skills'

/**
 * What people do all day, and the skill it usually takes. Most briefs never name a skill: they say
 * that somebody "chases missing invoices" or « prévient l’équipe du soir ». Such words count a
 * little less than a skill that is named, and the reader says why it thought of the skill.
 */
export const TASKS: readonly SkillRow[] = [
  {
    facet: 'cause',
    en: `
      fix/repair … machine/equipment/breakdown/fault/bug/device/vehicle/appliance, find … bug/leak/breakdown, test … find/see
      something … work/working, stop working, number/figure … add up, one … =at time
      reproduce … fault/bug/error/problem, look/search/spot/find/identify … pattern, analyse … how/why/where, analyse … figure/data/number/account/sale/market/result, which … work/works … not, hypothesis/hypotheses, research/investigate … subject/topic/story, check … source, cross check
      nobody … repair/fix/solve/explain, error code/message, listen … engine/motor/machine
      why … late/slow/missing/empty, leak/noise/smell … comes/coming from, spot … inconsistenc*/contradiction
    `,
    fr: `
      réparer/réparation … machine/appareil/panne/équipement/véhicule, corrig* … bug/bogue/panne, cherch*/trouv* … panne/bug/fuite, ça … marche/fonctionne pas
      tomb* en panne, chiffre … collent/tombent, une chose =à =la fois
      reprodui* … panne/bogue/bug/erreur/problème, cherch*/repér*/trouv* … régularité/tendance/schéma, analys* … comment/pourquoi/où, analys* … chiffre/donnée/compte/marché/résultat/vente, quel/quelle … marche/fonctionne, ce qui marche, hypothèse, enquêt* … sur, recoup* … source/information
      personne … réparer/résoudre/expliquer, code/codes … =erreur, écout* … moteur/machine
      pourquoi … panne/retard/marche/manque
    `,
  },
  {
    facet: 'systems',
    en: 'adjust/regulate/set … temperature/flow/pressure/speed/dose/level, keep … temperature/level/flow/line … steady/stable/constant/within, within _ tolerance/limit, watch/monitor … load/capacity/consumption, add … capacity, correct/adjust/change … setting/parameter, improve/optimise … production/manufacturing process, measure … effect, work/goods/traffic flow … between/evenly/smoothly, adjust … recipe/dose/mix/temperature/pressure/humidity, set … temperature/pressure/humidity, balance … load/flow/level, what … orders/order/ordered/changes/change/does/do … today … … days/weeks/months, see/sees … coming, touch/move/moves/change/changes … one … moves/changes/move/change … up/further/elsewhere/else, # floors up/down/away',
    fr: `
      régl*/ajust*/régul* … température/débit/vitesse/paramètre/réglage/niveau/dosage/pression, maintien*/gard* … température/niveau/cote
      surveill* … température/débit/pression/niveau/paramètre, avant … dérive
      observ*/surveill* … charge/capacité, ajout* … capacité, corrig* … paramètre/réglage, améliorer/optimiser … procédé/flux/rendement, mesur* … effet, travail/marchandise circuler … entre/bien
      ajust* … dosage/recette/mélange/température/pression, régler/règle/réglez … température/pression/débit/four
      command*/chang*/fait … aujourd … … dans # jours/semaines/mois
      voir/voit … venir, touch*/bouge/change … une/un … change/bouge … plus haut/loin/bas/ailleurs
    `,
  },
  {
    facet: 'judgement',
    en: 'decide _ whether/which/if/when, choose … between, approve … or … refuse/reject/not/decline, accept or refuse/reject, say no when/if, estimate … cost/time/price/value/risk, evaluate … application/offer/bid/option, recommend/check/judge/say/consider … whether, how certain/sure/reliable … is, weigh … argument/evidence/interest/option/pro, can … afford, which … serious, grant/refuse/approve/reject … permit/loan/application/claim/request/licence, safe enough, good enough … or',
    fr: 'décid* _ si/quel/quelle/quand/laquelle/lequel, choisi* _ entre, accept* ou refus*, refus* quand/si, estim* … coût/durée/prix/valeur/temps/risque, évalu* … candidature/offre/dossier/situation, vérifi*/jug*/dire/dit/sait … =si … peut, à quel point … sûr/fiable, pèse/peser/pesez … pour … contre, quel/quelle … =grave/=graves, décid* … traitement/mesure, accorder/refuser/accepter/accorde/refuse/accepte … permis/crédit/demande/dossier/prêt/licence, assez … sûr/bon … ou',
  },
  {
    facet: 'sequencing',
    en: `
      plan … tour/trip/route/delivery/visit/shift/rota/menu/meal/production/meeting/appointment/round/season, prepare/write/make … rota/roster/agenda/timetable/itinerary
      organise … trip/tour/meeting/delivery/visit/move/round/appointment/activity, one after other, find … route/order
      book … room/train/flight/venue/speaker/travel/hotel/transport, before … arrive, before … guest/customer/visitor/door/shop/audience/patient/public … open/come, lay/set out … step/plan/project
      prepare … lesson/course/class/season, organise … transport/shipment/travel/lesson/schedule, sure … arrive/arrives/ready/there … before/when/time, best route, plan … production/week/month, arrange … meeting/appointment/travel/visit
      what goes in … first/next, who works/starts/does … when, fit … into … day/week/schedule, timetable, everything … at … right/same moment/time, week … organised
      invitations … days/weeks before
    `,
    fr: `
      prépar*/fait/faire/établi* … planning/=tournée/=tournées/itinéraire/programme/agenda/semaine/horaires, organis* … =tournée/=tournées/réunion/déplacement/rendez/visite/livraison/sortie
      dans _ ordre, un après autre, chacun/chacune … temps, tenir/tient … agenda
      réserv* … salle/train/vol/hôtel/intervenant/transport/billet, avant … arrivée/arrive/arrivent, avant … ouverture … magasin/boutique/porte/guichet/musée/restaurant/salle/client, prépar*/prêt/prête/prêts/prêtes/install*/dress*/mis/mise/mettre/rang*/allum* … … avant … ouverture
      prépar* … leçon/cours/semaine/saison, organis* … transport/expédition/voyage/séance, établi* … plan/calendrier, fix* … rendez/date/étape, meilleur trajet, arriv*/prêt*/prêts … avant … ouvrier/équipe/client/début, réserv* … voyage
      qui travaille/commence/fait … quand, caser … semaine/journée/planning/agenda, tout … au bon/même moment, enchaîn* … rendez/chantier/séance/intervention
      convocation*, convoquer/convoque … jours/séance
    `,
  },
  {
    facet: 'prioritising',
    en: 'sort … request/call/email/mail/ticket/urgent, most urgent, while … phone rings/serving/answering, answer … phone while, sort … alert/file/case/order, by urgency/importance, which … next version/release/week, phone/post/email/visitor … at =same =time, at =same =time … phone/post/email/visitor, hundred/thousand things, everyone/everybody … wants … first/now, everything … urgent, all … urgent, pile … on … desk',
    fr: 'trier … demande/appel/courrier/mail/commande/ticket, commenc* … par … urgent/important, tout en … téléphone/caisse/client, trier … alerte/dossier, par urgence/importance/priorité, quel/quelle … prochain/prochaine version/semaine, en même temps … courrier/téléphone/visiteur, téléphone/courrier/visiteur … en même temps, cent/mille choses, chacun/tous … veut/veulent … premier/tout de suite, tout … urgent, pile … bureau',
  },
  {
    facet: 'resources',
    en: '=order/=orders/=ordering … stock/supplies/goods/materials/ingredients, restock*, stock take, enough … left/week/month, count … stock, nothing … left over, waste … low/down/less, donation/fund/grant … spent/used, calculate … menu/cost/quantity, order … so … enough/nothing, three/several/more … offer/quote … for, compare … offer/quote/price/supplier, fixed/small/tight/limited budget, # euros/francs/pounds/dollars … per/a/for, stock … last/lasts/enough',
    fr: '=commander … marchandise/matériel/stock/fourniture/matière, pass* … commande, réassort*, réapprovision*, assez … semaine/mois/fin, compt* … stock, compter … restant/restants, compter =ce _ =reste, pour que/qu … reste pas/rien, don/fonds/subvention … utilis*/dépens*, calculer/calcule … menu/coût/quantité, évit* … reste/perte, trois/plusieurs … offre/devis … pour, compar* … offre/devis/prix/fournisseur, petit/maigre/faible budget, budget … serré/limité/fixe/petit, # euros/francs … par/pour, stock … suffi*/tenir',
  },
  {
    facet: 'precision',
    en: `
      check … against/list/label/invoice/figure/booking/order/quality/address/date/form/amount/bill/measurement/dose, count … cash/till/money/change/pills
      compare … with/against, enter … data/figure/invoice, measure … part/piece/length/dose/quantity, reconcil*, correct … proofs/text/copy, label … correctly
      correctly … labelled/labeled/filed/entered/recorded/priced/packed/filled/documented, file/enter/record/price/pack/fill/document … correctly
      note/record … every/each/all, frame by frame, word by word, match … payment/invoice/record/number … with/to/against, read … diagram/drawing/contract/blueprint, calculate … load/dose/tax/wage/size, check … drawing/plan/calculation/account/backup/prescription, balance … till/cash/account/book, connect/wire/cable/assemble … correctly, take … payment
      test/inspect/examine … every/each
      sort … by … colour/size/number/name/customer/date, check … stain/seam/label
      back in … right place, right place/shelf/box/drawer, spell* … name, in … right order … shelf
      weigh/weighs/measure/measures … ingredient/part/dose/portion, label/labels … box/sample/bottle/everything
      check … document/paper/paperwork/form/application/contract/statement/certificate/evidence/label/date/batch
    `,
    fr: `
      contrôl*/vérifi* … facture/liste/étiquette/commande/réservation/chiffre/qualité/date/adresse/dossier/montant/dose/pièce/livraison/chambre
      compt* _ caisse/monnaie, compar* … avec/liste/plan, saisi* … donnée/facture/commande, mesur* … pièce/dose/quantité, rapproch* bancaire, corrig* … texte/épreuve/copie
      correctement … étiquet*/rang*/rempli*/saisi*/class*/enregistr*/document*, étiquet*/rang*/rempli*/saisi*/class*/enregistr*/document* correctement
      noter/consigner/consigne/enregistrer … chaque, image par image, mot par mot, rapprocher … paiement/compte/facture, lire/lit/lisez … schéma/contrat/dessin, calculer/calcule … charge/dose/impôt/salaire, contrôl*/vérifi* … livre/compte/plan/calcul/sauvegarde/ordonnance, faire/fait/tenir/tient _ caisse, =encaisser/=encaisse/=encaissez, raccord*/mont*/branch*/câbl* … correctement
      trier … par … couleur/taille/numéro/nom/client/date, contrôl* … tache/couture/étiquette
      bonne place/étagère/case/boîte, bon tiroir/casier/rayon, orthographe … nom/juste
      =peser/=pèse/=pesez … ingrédient/produit/pièce/dose/tout, étiquet*, dos* … ingrédient/produit
      vérifi*/contrôl* … document/pièce/formulaire/demande/contrat/relevé/certificat/justificatif/étiquette/date
      contrôle _ qualité
    `,
  },
  {
    facet: 'vigilance',
    en: 'keep* … eye … screen/door/pool/child/monitor/oven/machine, look/check/inspect … # … day/hour/shift, watch … screen/door/entrance/pool/child/monitor/gate, guard … site/door/entrance/building, patrol*, do/make _ rounds, watch … line/belt, monitor/watch … network/activity/area/conveyor/corridor, unusual activity/noise/behaviour/movement, # hours … alert/attentive/attention, rounds … every … hour/hours, night … watch/rounds, long … drive/drives/driving, detect* … incident/incidents/threat/threats/anomaly/anomalies, detection … resolution/response',
    fr: 'contrôl*/vérifi*/inspect* … # … par jour/heure/poste, faire/fait/fais … ronde, gard* … entrée/site/porte/bâtiment, surveill* … porte/entrée/nuit, veill* … nuit/sécurité, surveill* … réseau/activité/zone/ligne/couloir/installation, regard* … ligne/écran/tapis, activité/bruit/comportement/mouvement inhabituel, # heures … attentif/attention, ronde/rondes … toutes … heures, tour/tours … toutes … heures, longs trajets, conduite/conduire … nuit, détect* … incident/incidents/menace/menaces/intrusion/intrusions',
  },
  {
    facet: 'reliability',
    en: `
      =open/=opens/=opening/=close/=closes/=closing … shop/store/office/restaurant/till, follow … checklist/list/script/sheet, work from … sheet/list/plan/drawing
      keep … record/register/log/paper/paperwork (in) (order), be there at, # sharp
      according/accordance … requirement/guideline/instruction/regulation/policy/specification/law, in line with … policy/procedure/guideline/standard/regulation
      =calibrate/=calibrates/=calibrating, keep … rest break, keep … speed/time limit, deliver/submit/finish/file … before … deadline, in line with … law, test/inspect … before … hand/deliver/use, maintain … equipment/tool/vehicle, document … code/work/step
      lock … up/door/shop/building, every … two/three/four hours, same … way every time, on … road … by
      keep … record/file/list/stock/inventory/base/register/documentation/log … up to date, record/records/files/books … up to date, look/looks into … every … before
      must/has/have … … paid/sent/filed/submitted/delivered … on #
      be/=is there at #, always … same … steps/order/way
      logbook, structured … environment, keep/keeps/keeping/maintain/maintains/maintaining/complete/completes/completing … record/records/documentation
    `,
    fr: `
      ouvr*/ferm* … boutique/magasin/bureau/restaurant/caisse, suivre/suit … liste/plan/fiche
      tenir … registre/cahier/papiers, noter … tout
      conformément/accord/conformité … exigence/instruction/directive/réglementation/standard/législation/cahier
      nettoy*/contrôl* … tous jours, étalonn*, respect* … pause/limitation/vitesse, conformément … loi/droit, livr*/rend*/dépos*/remet*/charg*/termin* … =à =temps, livr*/rend*/dépos*/remet*/charg*/termin* … =à =l =heure, livr*/rend*/dépos*/remet*/termin* … délai, rend* … avant … heure/date/bouclage, entretenir/entretient/entretenez … matériel/équipement/outil/véhicule, test*/contrôl* … avant … remettre/livrer, documenter … code/travail/étape
      fermer/ferme/fermez … porte/magasin/bâtiment/caisse … soir, toutes _ deux/trois/quatre heures, chaque fois … même/pareil
      tenir/tient/tenez/mettre/mettez … à jour … dossier/fichier/registre/liste/procédure/base/documentation/inventaire, dossier/dossiers/fichier/fichiers/registre … à jour, regard*/pass* … chaque … avant
      rendu/rendus/rendue/rendues/livré/livrés/livrée/livrées/envoyé/envoyés/envoyée/envoyées … =le #, à # heures … prêt/prête/prêts/ouvert/table/étagère/place … tous jours
      =là =à # heures, toujours … mêmes … étapes/gestes/ordre, saut* … dernière
      environnement … structuré, tenir/tient/tenez/complét*/rempl* … registre/registres/documentation
    `,
  },
  {
    facet: 'persistence',
    en: 'chase … payment/invoice/supplier/client/customer/missing, follow up … unpaid/quote/lead/refusal, repeat … until, try again, try … every/all … until, win/gain/find … new client/customer, send … reminder, not paid yet, haven/hasn/have/has … not/t paid, bill/bills/invoice/invoices/customer/customers/client/clients … not/t paid, stand up to, takes … months/weeks/years … before/until/to, long … project/negotiation/search, remind … people/customers/colleagues, first # … say/says/said … no/away, say/says/said no … next/still/another, still get/gets … smile',
    fr: 'relanc* … client/fournisseur/impayé/facture/devis, rappel* … fois/jusqu, recommenc* … jusqu, encore et encore, réessa*, essay* … tout/tous/toutes/chaque … jusqu, gagner/conquérir/trouver … nouveau/nouveaux client, prospect* … client/téléphone/terrain, envoyer/envoie … rappel/relance, pas payé, tenir tête, prend/prendre/dure … mois/années/semaines … avant, recherche/projet/chantier … long/longue, premiers/premières … disent/dit/refusent … non, disent/dit non … suivant/suivante/prochain/même',
  },
  {
    facet: 'challenge',
    en: 'target … month/week/quarter/year, be/become/make/want … best … region/store/shop, best … result, sales/monthly/weekly target/targets, target/targets … exceed/beat/reach, take/takes/taking … hard/difficult/tough/tricky/complicated task/tasks/job/jobs/case/cases/one/ones/route/patient, hard/difficult/tough … not … easy',
    fr: 'objectif … mois/semaine/trimestre/vente, meilleur … résultat/magasin, objectif … mois/vente/semaine/chiffre, objectif … atteindre/dépasser, pren*/=prend/accept* … difficile/difficiles/compliqué/compliqués/compliquée/compliquées/dur/durs, =choisit/=choisir/=choisissez … tâche/tâches/cas/dossier/dossiers/route … difficile/difficiles/compliqué/compliqués/compliquée/compliquées, difficile/difficiles … pas … facile/faciles',
  },
  {
    facet: 'initiative',
    en: 'by themselves/himself/herself, no … manager/boss/supervisor … there/around, run … own, before … calls/asks, up to =you, before … fail/fails/breaks/wrong, alone … shift/shop/night/branch/office, suggest/suggests/suggesting … improvement/change/better',
    fr: 'sans … responsable/chef/patron … place, vous/soi/elle/lui même, dépend* de =vous/=toi, avant que/qu … tomb*/cass*/lâche, seul/seule … bureau/magasin/équipe/nuit/chantier/site, propos* … changement',
  },
  {
    facet: 'support',
    en: `
      help/assist … resident/patient/pupil/student/customer/guest/user/child/elderly/people/passenger/visitor, care for, show … how, teach … new/trainee/apprentice/newcomer/colleague, staff/team/people/employee/newcomer … =trained
      stand in for/when, replace … colleague/absent, take care of … people/patient/resident/child/guest
      show … new … around/system/shop/work, help … participant/people/tenant/learner/newcomer/employee, support … pupil/student/family/child/participant/learner/resident/patient, wash/dress/feed … resident/patient/child/people, look after … new/employee/trainee/apprentice, make/makes progress, for elderly
      help/helps … form/homework/move/shopping/customers/visitors/guests/users, help/helps … get up/dressed/started/settled, look/looks after … children/residents/people/animals/patients/guests
      colleague/colleagues/others … swamped/overwhelmed/overloaded/drowning/snowed
      customer service … skill/skills/orientation/mindset/communication
    `,
    fr: `
      aid* … résident/patient/client/usager/utilisateur/personne/enfant/voyageur/visiteur, occup* … enfant/résident/patient/malade/client, occup* personne âgée/handicapée/dépendante/malade/seule, montr* … comment
      remplac* … collègue/absent, veill* … formé/formés, soign* … patient/malade/animaux, accompagn* … enfant/usager/famille
      montrer … nouveau/nouvelle/débutant/stagiaire/apprenti, occup* … nouveau/nouveaux/employé/apprenti/stagiaire, aid* … participant/gens/locataire/candidat/famille, =soutenir/=soutient/=soutenez/=soutiennent … élève/famille/enfant/patient/résident/collègue, laver/habiller … résident/patient/personne/enfant, progress* … participant/élève/équipe, =accompagner/=accompagne/=accompagnez … équipe/membre/collaborateur/élève/résident/patient
      aid* … formulaire/devoirs/courses/clients/visiteurs/hôtes/usagers, aid* … lever/habiller/marcher/manger/installer, s occup* … enfants/résidents/personnes/animaux/patients
      collègue/collègues … débordé/débordée/débordés/débordées
    `,
  },
  {
    facet: 'empathy',
    en: `
      what customer/client/guest/patient/people/person/they/he/she/others/each/everyone/somebody/someone/child/resident/visitor/user/member/family/tenant … need/want/expect/mean/feel/struggle/worry/know, welcome/greet … guest/customer/visitor/patient/client/family/people/everyone
      answer/deal … customer/guest/client/patient/visitor/caller/complaint/question/enquiry, complaint, calm … down/customer/guest/people/patient, reassur*
      talk … to/with … customer/guest/family/patient/client/people/user/applicant, advise … customer/client/guest, notice/see/sense … when … somebody/someone/resident/guest, take … time with, interact with … people/audience/customer/client/public/others/guest/patient/user
      what … struggle with
      take … call … from … customer/client/people, advise … family/patient/parent/people/buyer/tenant, interview … customer/user/family/people, talk/speak … parent/relative/resident/tenant/child, listen … family/people/resident/customer/patient/parent/client, watch/observe … people/user/customer … use, where … stuck, answer … doubt/worry, recommend … guest/customer
      visitor/customer/guest/people … complain/complains/shout/shouts/cry/cries, families … difficult/situation, take/takes … time for/to listen, chat … with … customer/resident/guest/people
      notice/see/sense/spot … somebody/someone/people/resident/guest/patient/child/colleague … not/t … well/right/fine/okay
    `,
    fr: `
      ce que/qu … =veut/=veulent/=sait/=savent/=ressent/=ressentent/=attend/=attendent/=pense/=pensent, ce que/qu … ose/osent pas/demander/dire, ce qui/qu … gêne, compren* ce qui … passe, accueil* … client/visiteur/patient/voyageur/famille/public/gens/enfant/hôte
      répon* … client/question/appel/patient/visiteur/demande/réclamation, réclamation, rassur*, calm*/apais* … client/patient/gens/famille
      parl*/discut*/échang* … avec/aux … client/patient/famille/gens/parent, renseign*, conseil* … client/acheteur, remarqu*/sent/sentir/voit … quelqu … bien/mal, prend* … temps avec, =interagir/=interagit/=interagissez avec
      =conseiller/=conseille/=conseillez/=conseillent/=conseillerez … client/clientèle/usager/visiteur/patient
      contact … gens/public/clientèle/enfant/personnes
      prendre/prend/prenez … appel … client/patient/famille, conseiller … famille/acheteur/patient/personne/parent/jeune, interrog* … client/utilisateur/gens/usager/famille, écouter … famille/gens/client/patient/résident/parent/usager, répon* … doute/inquiétude/crainte, observ*/regard* … gens/utilisateur … utilis*, où … bloqu*
      gens/client/hôte/usager … crie*/pleur*/plaint/plaignent, familles … situation, bavard* … avec, discut* … avec … client/résident/patient/usager/famille
      remarqu*/sent/sentir/voit … quelqu … pas bien, remarqu*/sent/sentir/voit … quand … va _ pas
    `,
  },
  {
    facet: 'sharing',
    en: `
      tell/inform/warn/alert/let … team/colleague/kitchen/driver/office/shift/warehouse/workshop/nurse/others/department/know, update … team/colleague/others/everyone/customer/client, pass on, write/writes/note/notes … logbook, log book
      leave … note/message, note … next/others/team/shift, together with … team/kitchen/colleague/workshop/nurse, report … once/immediately
      get along/on with … team/colleague/others/everyone
      write it/this/them/thing/everything =up/=down, write … =up/=down … so
      so … colleague/others/team … can/continue, keep … department/team/everyone/client/office … up to date/informed/loop, care report, take/pass/leave … message, hand … over … to
      note/write … what … happened/did/done/said, call/phone/tell … office/kitchen/workshop/nurse … when/if, update … board/log/file/list … for
    `,
    fr: `
      prévenir/=informer/=informe/=informez/=informent/avert*/signal*/dire … équipe/collègue/cuisine/bureau/relève/atelier/chauffeur/autres/responsable/infirmier/infirmière/service/suite
      transm* … équipe/collègue/relève/suivant, cahier liaison/transmission/consigne, laiss* … mot/note/message/consigne, faire/fait/font _ point, pass* … relais, avec … cuisine/atelier/collègue
      noter/note/notez … ce qu … fait, mettre/met … par écrit
      pour que/qu … collègue/autres/équipe/suivant … puisse/puissent/reprendre, prendre/transmettre … message, dossier _ soins, compte rendu … relève/hôpital/équipe, faire/fait … coordination
      note*/écri*/inscri* … ce qui/qu … passé/fait/dit, appeler/prévenir … bureau/cuisine/atelier/infirmière, cahier _ transmissions/liaison
    `,
  },
  {
    facet: 'briefing',
    en: `
      present … customer/client/team/board/management/visitor/class/public, write … report/minutes/summary/article/letter/instruction/email/text/manual/guide/documentation/=notice/=notices/note, teach, take … minutes
      give … tour/talk/lesson/presentation/instruction, guide … visitor/group/tourist, report … to/back … manager/management/client/director, tell/tells … what … know
      write … press/post/speech/briefing/information, prepare … chart/graph/slide/presentation/briefing, run/hold … course/workshop/training/class, chart … understand
      guide/guides … visitors/groups/tours, guided tour, school group/class/classes
      write/writes/writing/sum/sums … up/down … what … decided/agreed/said/discussed, so that … want/wants … read/try/taste/hear/come
    `,
    fr: `
      présent* … client/équipe/direction/visiteur/public/classe/produit, rédig*/écri* … rapport/compte/note/synthèse/article/courrier/texte/procédure/procès/pv/document*/mail/message/notice/lettre/protocole/consigne/instruction/contenu, =enseigner/=enseigne/=enseignez
      fai* visiter, guid* … visiteur/groupe/touriste, =donner/=donne/=donnez/=donnent … conférence/conférences, anim* … réunion/visite/groupe
      rédig*/écri* … communiqué/publication/discours/information, prépar* … graphique/présentation/synthèse, appren* … enfant/élève/adulte … à, donn* … formation/atelier
      guid* … visiteurs/groupes, visite guidée, classe/groupe … école/scolaire
      écri*/résum*/not* … ce qui … décidé/convenu/discuté, résum* … ce qui … dit, parl* … envie
      parl* … … envie
    `,
  },
  {
    facet: 'negotiation',
    en: 'agree … price/terms/date/delivery/contract, find … solution … with/both, =sell/=sells/=selling, discuss … price/terms/contract, get … to accept/sign, keep … client/customer, manage/engage/influence … stakeholder, solution … suit/suits … both/customer/everybody/everyone/client, show … flat/house/property/apartment, settle … complaint, =fundraising, instalments, rent … arrears/late/behind, quote … customer/price … discuss',
    fr: 'trouv* … solution … avec/entre, discut* … prix/condition/contrat/délai, =vend/=vendre/=vends/=vendez, faire/fait accepter/signer, gérer/trait* … réclamation, gérer/gestion … parties prenantes, convenir/convient/convenez … prix/délai/date/condition, solution … convient/convienne … client/tous/monde/parties, régler … différend/litige, visiter … appartement/maison/bien, échelonn*, loyer … retard/impayé, devis … discut*/client',
  },
  {
    facet: 'leading',
    en: 'run … shift/kitchen, who does what, tell … people/staff/team … what to do, direct … trade/staff/crew/site/works, hand/give … responsibility, =trust/=trusts … team/staff, manage … shop/store/restaurant/hotel/school … with # employee/staff, small team of, twelve/ten/eight/six agents/employees/staff, head of … department/team/shift/kitchen, rota/roster/schedule/shifts … for # people/staff/nurse/nurses/colleague/colleagues, in each other way, get/gets … each other … way',
    fr: 'qui fait quoi, gérer/tenir/tient … cuisine/chantier/équipe, distribu*/répart* … étage/poste/=tournée/=tournées, diriger … corps/magasin/chantier/restaurant/hôtel/école/personnel/brigade/service/atelier/cuisine, confier … responsabilité, faire/fait/faites confiance … équipe/collaborateur, responsable … # personnes/collaborateurs/employés, chef/cheffe _ équipe, chef/cheffe de cuisine/service/rang, planning/horaire/horaires … # personnes/collègues/collaborateurs/employés/infirmières/soignants/vendeuses/vendeurs, planning/horaire/horaires … équipe, march* … dessus … personne/si/sinon/chacun, =se =marchent dessus',
  },
  {
    facet: 'pressure',
    en: 'when … full/packed/crowded/queue, everyone … waiting, everything … at once, is/are/get/gets full/packed/crowded, when … =at once, # … come/arrive/order … =at once, keep/keeps up, # … plate/meal/cover/customer/patient/order/call/parcel/guest … hour, # … call … day/shift, full terrace/restaurant/waiting, burning building/house, before christmas, market day, sale season, summer season, all/everybody … want/wants … something … from you, between noon _ two, covers … evening/night/lunch/service, customers/people/guests/patients … queue/queuing/queueing, customers/people/guests/patients … in line, queue/line … out … door/street, everybody/everyone … in hurry',
    fr: 'quand … plein/complet/foule, file attente, pendant … soldes, tout … en même temps, est/sont plein/pleine/pleins/bondé/bondée/complet/complète, quand … =à =la fois, # … arriv* =à =la fois, suivre/suit/tenir/tient _ cadence, # … assiette/couvert/repas/client/appel/commande/colis/patient … heure, # … appel … jour, terrasse/salle/restaurant plein/pleine, =aux =urgences, bâtiment/maison … feu/flamme, jour/jours _ marché, haute saison, saison … soldes, tous … veulent … quelque chose … vous/toi, entre midi _ deux, # couverts, fait/font/faire _ queue, file/queue … porte/rue/trottoir, chacun/tous/monde/clients/gens … pressé/pressés/pressée, temps/commande/délai =presse/=pressent',
  },
  {
    facet: 'flexibility',
    en: 'every/each day … different, no two days, short notice, move/jump … between … task/station/site, replace … short, different … every/each day/morning/week/night, change/adapt … rule/programme/program/lesson/route/course … when/if, find another/other … when/if, weather … change/changes/decide/decides, depend/depends … weather/season, each/every … another/different question/problem/case/request/story/fault, each/every … … =its/=their =own way/fault/problem/story/question',
    fr: 'chaque jour … différent, aucune journée … même, pass* … =à =l autre, selon … jour/météo/arrivage/saison, autre/différent … chaque jour/matin/semaine/soir, changer/modifier/adapter … règle/programme/cours/trajet/parcours … quand/si, trouver … autre … quand/si, météo … chang*/décid*, selon … météo/saison/temps, chacun/chacune/chaque … autre/différent/différente question/problème/cas/demande/histoire/panne, chacun/chacune … =sa/=son panne/défaut/histoire/problème/question/cas',
  },
  {
    facet: 'learning',
    en: 'learn … machine/system/software/menu/product/trade/job/recipe/names, new software/machine/product/menu/system/rule … every/each/month/season/year/regularly, train … on … job, we … train/teach you, new things, new … programme/software/machine/recipe/product … every/each, every … new machine/software/recipe/product, no experience … learn',
    fr: 'appren* … machine/carte/produit/recette/geste, nouveau/nouvelle/nouveaux/nouvelles … produit/logiciel/machine/carte/règle … chaque/tous/toutes/mois/saison, form* … place/tas, nous … formons/formerons, nouvelles choses, nouveau/nouvelle/nouveaux … logiciel/machine/recette/produit … chaque/tous, chaque … nouveau/nouvelle … machine/logiciel/recette/produit',
  },
  {
    facet: 'improvising',
    en: 'something … missing, missing part/tool/ingredient/item, without … right/proper tool/part/equipment, no spare, when … break/breaks/broken, fix … small/things, spare part … no longer, something … break/breaks/broken … every/again, old … machine/van/building/boiler, made/make/makes/making … from/out … tin/tins/box/boxes/cardboard/leftovers/scraps/old',
    fr: 'manque … outil/ingrédient/matériel/personnel, faire/fait sans, quand … =casse/=lâche, petites réparations, dépann* … avec, pièce rechange … plus/pas/introuvable*, tombe* … panne, vieux/vieille/vieilles … machine/camion/bâtiment/chaudière, fait/faite/faits/faites/fabriqu*/bricol* … dans/avec/en … moule/carton/cartons/boîte/boîtes/récup/récupération/chutes/restes, fabriqu*/bricol*/répar* … avec … vieux/vieille/vieilles/restes/chutes/récup',
  },
  {
    facet: 'ideas',
    en: `
      design … menu/dish/display/poster/activity/game/campaign/visual/collection/window, =invent/=invents, create … menu/dish/recipe/display/activity/content/campaign/visual/game
      new dish/recipe/activity/display/concept, think up, write … story/slogan
      design level, design … character/logo/layout/exercise/visual, create … character/world/logo/concept, sketch*, develop … campaign/concept/format, different/several version … layout/design/draft/logo, write … post/copy … social/website, find … new way/approach/angle, angle … nobody/else, arrange … window, bring … to life, surprise … player/guest/customer/reader
      design … garden/dress/room/stand/poster/bouquet/programme, activity/activities … children/residents/guests, arrange … flower/bouquet/table/shelf
      =decorate/=decorates/=decorating … room/hall/window/table/cake/shop/stage
      draw/sketch … several/two/three … possible/versions/designs
    `,
    fr: `
      créer/conçoi*/concev*/=imagine/=imaginer … menu/plat/recette/carte/vitrine/visuel/activité/affiche/contenu/campagne/jeu/animation/décor
      nouveau/nouvelle plat/recette/carte/activité/animation/concept, décor* … vitrine/salle
      créer/conçoi*/concev*/dessin* niveau, créer/conçoi*/concev*/dessin* … personnage/monde/logo/version/exercice, =mise _ page, =développer/=développe/=développez … campagne/concept/format, trouver … nouvelle/nouveau façon/manière/approche/angle, angle … personne, arrang* … vitrine, surpren* … joueur/client/lecteur/public, publication/post … réseaux sociaux, donner … vie
      conçoi*/créer/dessin*/propos* … jardin/robe/affiche/bouquet/programme/plantation, activité/activités/animation/animations … enfants/résidents/hôtes, arrang*/compos* … fleurs/bouquet/table/rayon
      =décorer/=décore/=décorez … salle/vitrine/table/gâteau/magasin/scène
      dessin* … deux/trois/plusieurs … possible/possibles/versions/projets
    `,
  },
]
