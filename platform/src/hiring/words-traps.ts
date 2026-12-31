import type { Row } from '@/hiring/lexicon'

/**
 * Look-alikes: phrases that contain a word from the skill tables and speak of something else. A
 * car diagnostic is a machine, the leading brand leads nobody, and whoever changes the beds does
 * not change course. What such a phrase covers is not read as a skill.
 */
export interface Trap extends Row {
  about: string
}

export const TRAPS: readonly Trap[] = [
  {
    about: 'machines, laboratories and software that carry the name of a skill',
    en: `
      vehicle/car/automotive/medical/molecular/clinical/lab/laboratory diagnostic*, diagnostic* tool/equipment/test/imaging/kit/company/lab/laboratory
      analytic* tool/platform/software/solution/data/engineer/chemistry/method/technique/instrument/laboratory/lab/report, data/product/business/google/web analytics
      learning management system, machine/deep/adaptive learning, creative tech/technology/technologies, planning tool/software/system/department/application, enterprise resource planning, monitoring tool/system/solution/software
      collaboration tool/hub/platform/suite, reporting tool, autonomous _ system/vehicle/agent/driving/robot/execution/operation/workflow/flight/delivery/mobility/ai, responsible/accountable for, reliable _ system/solution/software/data/service/infrastructure/product/car/vehicle/transport/internet
      reliability … system/infrastructure/platform/application/service, reliability … durability/validation/verification/availability/maintainability/test/tests/testing/prediction, durability/availability/safety … reliability … test/tests/testing/standard/standards, diagnostic* … analys*, failure mode/modes, user/family/environmentally/eco/environment/budget/pet friendly, climate change, leadership request/requests/meeting/meetings/update/updates, supplier/vendor/partner/customer/client relationship management, team/company/business/strategic/group/organisational/organizational/client/corporate priorities/priority, site reliability, reliability engineer*, creative cloud/suite, network/system monitoring, service oriented architecture, driven by data/technology, data driven
      pressure vessel/sensor/washer/equipment/test/gauge/cleaning/cooker/pump, high/low pressure washer/cleaning/equipment/water/pump/pipe, blood/water/air/oil/tyre/steam pressure
      alarm/security/surveillance/monitoring system/camera, quality/pest/access/remote/version/configuration control, configuration management
      performance/scalability/availability/security … reliability, reliability … scalability/availability/performance/architecture, responsible decision/business/investment/lending/gaming/ai/use/tourism/sourcing/growth
      raise/lower/increase/measure/check/adjust/regulate pressure
      human in _ loop
      dynamic programming/range/pricing/content/website/link/data/testing
      precision engineering/mechanic/mechanics/farming/agriculture/instrument/tool/machining/optics/medicine/parts/casting, creative accounting/writing/director/agency/hobby/hobbies/industry, pressure ulcer/sore/canner/cookers
    `,
    fr: `
      développement/comptabilité/chimie/méthode/outil/donnée analytique, composant/matériau/équipement/procédé/traitement/thérapie/médicament/molécule/gamme innovant*
      apprentissage automatique/profond/supervisé, outil/plateforme/espace/suite collaborati*, logiciel/système/informatique embarqué, véhicule autonome, suite créative
      appareil/cuve/nettoyeur _ pression, haute/basse pression, pression/tension artérielle, pression pneu/eau/air/huile/vapeur, solution/système/donnée _ fiable, fiable _ solution/système/donnée
      fiabilité … modèle/compte/prévision/donnée/système/infrastructure/service/équipement/information/installation, base … relationnelle, modèle relationnel, relationnel sql
      caméra surveillance, système alarme/surveillance, contrôle technique/accès/qualité/gestion
      monter/baisser/augmenter/mesurer/contrôler/régler/surveiller pression
      dynamique _ fluides/gaz/structures/véhicule/marché/populations, dynamique musculaire/moléculaire/sédimentaire/commerciale
      mécanique/mécanicien/mécanicienne/outil/outillage/instrument/optique/balance/agriculture/usinage/pièce/appareil/horlogerie _ =précision, micromécanique, loisir créatif, atelier créatif, directeur/directrice/direction _ création, cuve/récipient/réservoir/équipement/bouteille sous pression, bière _ pression
    `,
  },
  {
    about: 'the company, its brand and its market',
    en: `
      leading company/provider/brand/global/international/group/supplier/manufacturer/retailer/player/technology/edge/position, world/market/industry/global leader, =leader in/of, thought leader/leadership
      innovative company/product/technology/environment/leader/organisation/project/team, innovative and dynamic, customer/client/people/market/mission/sales/purpose/values driven
      service level/agreement/provider/desk/line/industry/sector/company/center/centre/station, collaborative environment/atmosphere, share price/option/plan, shareholder*, social media/network
      strategic/new/business/global/key/company/marketing/digital/change/csr/sustainability/corporate/improvement/transformation initiative, =initiatives, business/strategic/company/corporate/investment priority
      competitive salary/pay/package/benefit/compensation/remuneration/rate/bonus/advantage/market/landscape, senior/executive/company/business/site/local/regional/global leadership, to/by leadership, work/partner/collaborate/align/liaise/closely … with _ leadership
      independent company/group/restaurant/living/shop/contractor/consultant, planning permission, business/floor/pension/health/meal/seating/action plan
      shop/store/company/firm/brand/bakery/we … =sell/=sells/=selling
      housing/farm/food/workers/consumer/wine/agricultural cooperative, cooperative bank/society/shop/store/association/farm
    `,
    fr: `
      projet/entreprise/objectif/plan/programme/groupe/cabinet _ ambitieu*, =leader mondial/mondiale/européen/français/marché/national/dans/en, entreprise leader, numéro un
      innovant* entreprise/société, entreprise/société/projet/solution/produit/technologie/environnement innovant*, solution créative/innovante, plateforme/organisation/entreprise/modèle/architecture agile
      priorité stratégique/commerciale/entreprise/groupe, initiative/initiatives rse/entreprise/stratégique/groupe/environnementale, décision administrative, développement durable, réseau social, réseaux sociaux
      ambiance/dynamique … équipe/groupe, valeur … partage, partage … valeur, force/équipe/direction commerciale, achat/tourisme/numérique/entreprise responsable, qualité … vie/air/eau/services
      entreprise indépendante, travailleur/commerce indépendant, commerces indépendants, en indépendant, foyer/résidence autonom*, vie autonome, maison retraite, projet vie
      magasin/boutique/entreprise/société/marque/boulangerie/nous … =vend/=vendent/=vendons
    `,
  },
  {
    about: 'what the employer offers',
    en: `
      flexible working/work/hours/schedule/start/benefit/location/remote/arrangement/holiday, flexible hybrid, flextime, learning platform/budget/path/resource/material/program/programme/opportunity, learning and development, e learning
      training provided/offered/program/programme/course/session/plan/budget, full/paid/initial/ongoing/comprehensive/continuous training, on job training, time off, paid time, supportive team/environment/colleague/atmosphere
      warm/friendly/caring/great/motivated/passionate/dynamic/young/small/big/large team, warm/friendly atmosphere/place/welcome, =part =of =our team, =part =of =the team, join … team, good/great/nice colleagues
      caring employer/company, we … look after our/your, new/next/exciting challenge, take on this/new/next/exciting challenge, career/personal/professional development, your training/learning/growth/development/induction, room to grow
      is/are full time
      nothing to lose
    `,
    fr: `
      horaire/planning/télétravail/travail flexible, flexibilité … horaire/travail/organisation, permis … développer/acquérir … compétence/expérience, contrat … apprentissage/alternance, en apprentissage/alternance, centre _ apprentissage
      formation professionnelle/initiale/supérieure/interne/académique/assurée/offerte, plan/plans … formation, équipe _ soudée/passionnée/dynamique/motivée/jeune/sympa/sympathique/bienveillante/chaleureuse/conviviale/accueillante
      dynamique équipe/entreprise, petite/grande/belle/super/jeune équipe, équipe =à =taille humaine, au sein … équipe, rejoin* … équipe, notre/nos équipe, équipe … composée, intégr* … équipe, cadre/ambiance _ bienveillan*/accueillan*
      vous serez accompagné, votre/ta montée … compétence, votre/ta/ton … formation/intégration, esprit … famille, nouveau/nouvelle … défi/challenge, relev* =ce/=ces/nouveau/nouvelle/prochain défi/défis/challenge, ambiance/cadre/lieu/environnement _ chaleureux/chaleureuse
      est/sont plein temps
      durée/période/date/nombre … =déterminé/=déterminée, en équipe jour/nuit/matin/soir/week/alternée/alternées/alternante/successives
      travailler … équipe jour/nuit/matin/soir/week/alternée/alternées/alternante/successives
      rien =à perdre
      répondre =à =vos question
      ambiance/dans/travailler … bonne humeur
    `,
  },
  {
    about: 'words of the office and of the org chart',
    en: `
      time _ zone, full/part/real/first/working time, reporting to, reports to, report to, reporting line/manager, decision maker, supervised by, under _ supervision, account/product/project/office/store/shop/sales/property manager
      customer service representative/advisor/agent/assistant/department/team/manager, relationship manager, customer relationship management, project/product/store/hotel/facility/waste/contract/data/change/risk management, change request/control
      quality assurance/management/system/engineer/department/team/manager/department, support team/desk/engineer/function/role/line, technical/customer/it/administrative support, organisation chart, presentation layer, business/public/customer/press relations
      strategic/urban/town/financial/tax/supply/demand/production/media/capacity/workforce/content/resource planning, budget allocated, initiative backlog/portfolio/owner, risk assessment tool/framework/team/department
      emergency department/room/contact/service/exit/medicine/care/doctor/unit/ward, emergency response plan, agile methodolog*/method/team/environment/scrum/framework/development/delivery/practice/coach/ceremony, scrum, safe agile
      creative director/team/agency/industry/direction/brief/production/department/studio, reporting period, get to know, sales pressure, pressure to, concentration of, investigation report, in charge of … stock/sales/budget/shop/project/marketing/communication
      creative team/department/agency/director/asset/assets/brief/briefs/production, answer =your question, contact =you
      management consultant/consulting/consultancy, consultant … management
    `,
    fr: `
      priorité … achats/travaux/budget/projet, projet/produit/données/risque/contenu/configuration/qualité management, change/project/product/data/configuration management, management _ projet/qualité/système/donnée/contenu
      gestion administrative … personnel, gestion _ risque/projet/paie/contrat/clientèle/salle/données, analyse _ risque/donnée/besoin/fonctionnelle/financière/statistique, planning hebdomadaire/fixe/adapté
      directeur/directrice créati*, direction artistique/créative/générale/régionale/technique/financière/ressources, =conseillère/=conseillères/=conseillers client/clientèle, =conseiller =client, lead developer/tech/dev/artist/designer/data
      service … client/clients/informatique/technique/public/rh/achats/généraux/commercial/financier/juridique/après/civique/traiteur/comptabilité/marketing/urgences/communication, prestation service, société service, station service
      relation … client manager, support client/technique/utilisateur, =collaborateurs, =collaborateur, =collaboratrice, =collaboratrices, =collaborations, analyse _ laboratoire/médicale/chimique, laboratoire _ analyse
      méthode/environnement/mode/projet/développement/équipe agile, agile scrum/safe/kanban, méthodolog* agile, en agile, numéro _ urgence, urgence médicale/vitale, médecine _ urgence, suivi budget marketing
      accueil _ collaborateur, poste … responsable, en qualité, motivation … lettre, lettre … motivation, veille … noël, veille réglementaire/juridique/concurrentielle, rattach* … responsable, sous _ responsabilité, sous _ supervision
      rapport hiérarchique/direct, rapport _ activité, en rapport, par rapport, retour expérience, qualité _ requise, exigence _ qualité/poste/client/réglementaire/légale/technique/métier/norme, niveau exigence
      personne/magasin/poste responsable … service/équipe/magasin/projet/département/site/secteur/compte/boutique, responsable _ qualité, assurance qualité, ingénieur qualité, qualité hygiène/sécurité/environnement, =minutes
      aide ponctuel*, tâche/mission/besoin/intervention/demande/action/événement/renfort/déplacement/soutien/appui/remplacement/projet/travail/travaux/contrat/réunion _ ponctuel*, =ponctuellement, =sens =du/=de/=des, communication interne/externe/digitale/visuelle/institutionnelle
      médiateur/médiatrice scientifique/culturel/culturelle/numérique/santé
      patch/incident/asset/release/service/risk/facility/category/supply/talent management, équipe/service/agence/direction/pôle créatif/créative/créatives, faire monter … compétence
      rendre/rend/rendez/rendrez … compte (au/aux) directeur/directrice/direction/responsable/chef/cheffe/hiérarchie/supérieur/patron/architecte
      avant _ =se =lancer
      =analyste/=analystes … chiffre/donnée/compte/marché/résultat/vente
      consultant/conseil/conseiller … management
    `,
  },
  {
    about: 'things that are handled, not skills: beds that are changed, keys that are handed over',
    en: `
      change … bed/sheet/nappy/dressing/oil/tyre/filter/clothes/linen/towel/bulb/battery/barrel/tool/clothing, small change, change room, hand over … key/customer/client/parcel/purchase
      machine/van/car/lorry/truck/equipment/bus/lift/oven/line … break/breaks/broken =down, take/taking/serve … order, right order … table/customer/guest, order number, in order to, working order
      be/is/are/=being present, solve _ equation, learn* support/assistant/centre/disability, single/double/hotel room, open plan, flight/fire/ground/kitchen/office/house/case/nurse plan, plan/plans … included, listen to music, story time
      neat … hair/beard, fast track, long lasting, emergency exit, field service, helpful but, =be/=is/=are/=field/=experience/=knowledge/=background/=degree helpful, patient … safety/record/data/room/file, share … room/flat/office
      the/a/each/every/per/one/our/with/of/for/in/from/to =patient, meal/floor/house/care/seating plan
      sharp knife/knives, tell/tells … people … words … what to do, no/any/some/slightest/faintest idea why/what/how/where/when, # sentences/words … … in # minutes, sharing economy, team building, team … on/of … people work, exchange rate/student, stock exchange/market, coaching inn
    `,
    fr: `
      chang* … lit/lits/drap/pansement/couche/huile/pneu/filtre/linge/serviette/ampoule/bouteille/fût, =change/=changes … bébé/enfant/patient/résident, remise … clé/colis/chèque/diplôme/prix, remettre … clé/colis
      être/est/êtes/soit/sera/soyez présent*, à présent, cahier charges, ordre … jour/mission/fabrication/travail/virement, cas urgence, conduite accompagnée, à partir, prise _ commande/rendez/sang/tension/service/poste, prendre … commande/service/poste/rendez
      conduite … véhicule/engin/chariot/projet, journée accueil, carte … visite, point … vente/chaud/fixe, pied … pied, face à face, service civique, moyens transport, fait maison
      un/une/la/le/chaque/cette/ce/du/au/par/pour/avec =patient/=patiente, matière/tissu/fibre/gazon/résine/matériau _ synthétique, dossier … manque … pièce, consultant/consultante/responsable/manager/équipe/pôle/direction/département … analytique, plateforme/plateformes/solution/solutions/système/systèmes/architecture/architectures/processus/organisation/organisations/entreprise/entreprises/structure/structures/projet/projets … agile/agiles
      notre/nos … vision/ambition/orientation stratégique/stratégiques, école/écoles/études/master/bachelor/diplôme/formation/licence … management, répon* … appel/appels offre/offres, congé/commerce/économie/épargne/finance solidaire, changement climatique, supplier/vendor/customer/client/partner relationship management, connaissance/connaissances … norme/normes, recommandation/recommandations/conseil/conseils pragmatique/pragmatiques, moindre/aucune idée, idée … raison/pourquoi/cause, # phrases/mots … … en # minutes
      bon/bonne =sens =du/=de/=des, bon sens humour, équipe _ polyvalent*, se rendre/rend compte, en cours, selon expérience, expérience selon, salle … pause/bain/réunion/concert/spectacle, bonne nouvelle/journée/ambiance, peut/peuvent s attendre, jeu … enfant/société, forme libre, développement personnel
    `,
  },
]
