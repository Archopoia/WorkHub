import type { Lang } from '@/i18n/text'

/** Names of jobs that the roles on file lack, and what a name needs beside it to be clear. */
export interface MoreNames {
  role: string
  names: Record<Lang, readonly string[]>
  /** The name counts only where one of these words stands somewhere in the text. */
  beside: readonly string[] | null
}

export const MORE_NAMES: readonly MoreNames[] = [
  { role: 'systems-administrator', names: { en: ['system administrator', 'systems administrator', 'network engineer', 'systems engineer'], fr: ['administrateur réseau', 'administrateur système'] }, beside: null },
  { role: 'it-support-technician', names: { en: ['it technician', 'support technician', 'computer technician', 'it person', 'it specialist', 'it support'], fr: ['technicien support', 'informaticien', 'informaticienne'] }, beside: null },
  { role: 'ux-designer', names: { en: ['ux designer'], fr: [] }, beside: null },
  { role: 'process-engineer', names: { en: ['process engineer'], fr: [] }, beside: null },
  { role: 'animator-3d-artist', names: { en: ['animator'], fr: ['animatrice', 'animateur'] }, beside: ['3d', '2d', 'film', 'game', 'games', 'jeu', 'jeux', 'studio', 'vfx'] },
  { role: 'sales-representative', names: { en: ['sales executive', 'sales consultant', 'field sales representative'], fr: ['conseiller commercial', 'conseillère commerciale', 'représentant commercial'] }, beside: null },
  { role: 'customer-support-agent', names: { en: ['customer service agent', 'customer service adviser', 'customer service advisor', 'support agent', 'call centre operator'], fr: ['conseiller relation client', 'conseiller service client', 'conseiller service clientèle', 'agent de support'] }, beside: null },
  { role: 'accountant', names: { en: ['accountant'], fr: ['comptable'] }, beside: null },
  { role: 'bank-adviser', names: { en: ['bank adviser', 'bank advisor', 'wealth adviser', 'wealth advisor', 'financial advisor'], fr: ['conseiller clientèle privée', 'conseillère clientèle privée', 'gérant de fortune', 'conseiller en placement'] }, beside: null },
  { role: 'bank-adviser', names: { en: ['client adviser', 'client advisor'], fr: ['conseiller clientèle', 'conseillère clientèle', 'chargé de clientèle', 'gestionnaire de clientèle'] }, beside: ['bank', 'banking', 'wealth', 'banque', 'bancaire', 'patrimoine', 'placements'] },
  { role: 'project-manager', names: { en: ['project officer'], fr: ['chargé de projet', 'chargée de projet', 'gestionnaire de projet'] }, beside: null },
  { role: 'hr-officer', names: { en: ['hr officer', 'hr adviser', 'hr advisor', 'hr assistant'], fr: ['assistante rh', 'assistant rh', 'conseiller rh', 'conseillère rh'] }, beside: null },
  { role: 'nurse', names: { en: ['nurse'], fr: [] }, beside: null },
  { role: 'care-assistant', names: { en: ['care assistant', 'carer', 'nursing home assistant'], fr: ['aide en soins'] }, beside: null },
  { role: 'lab-technician', names: { en: ['laboratory technician'], fr: ['technicien en laboratoire'] }, beside: null },
  { role: 'primary-teacher', names: { en: ['teacher'], fr: ['professeur', 'professeure', 'enseignant', 'enseignante', 'maîtresse'] }, beside: ['primary', 'elementary', 'infant', 'primaire', 'élémentaire'] },
  { role: 'secondary-teacher', names: { en: ['teacher'], fr: ['professeur', 'professeure', 'enseignant', 'enseignante'] }, beside: ['secondary', 'college', 'sixth', 'gcse', 'collège', 'lycée', 'gymnase', 'secondaire'] },
  { role: 'warehouse-worker', names: { en: ['forklift driver', 'warehouse assistant', 'warehouse employee', 'packer'], fr: ['employé logistique', 'aide-magasinier', 'ouvrier logistique', 'conducteur de chariot'] }, beside: null },
  { role: 'delivery-driver', names: { en: ['bike courier', 'delivery rider', 'cycle courier'], fr: ['chauffeur livreur', 'coursier à vélo'] }, beside: null },
  { role: 'logistics-coordinator', names: { en: ['logistics planner'], fr: ['dispatcheur', 'dispatcheuse', 'planificateur logistique'] }, beside: null },
  { role: 'maintenance-technician', names: { en: ['maintenance engineer'], fr: ['mécanicien de maintenance', 'technicien d’entretien'] }, beside: null },
  { role: 'machine-operator', names: { en: ['cnc operator', 'production worker', 'factory worker'], fr: ['opérateur de production', 'ouvrier de production', 'ouvrière de production', 'opérateur machine'] }, beside: null },
  { role: 'hotel-receptionist', names: { en: ['night auditor', 'night porter', 'front desk officer'], fr: ['veilleur de nuit', 'night auditor'] }, beside: ['hotel', 'hostel', 'hôtel', 'auberge'] },
  { role: 'waiter', names: { en: ['waiter', 'waitress', 'waiting staff'], fr: ['garçon de café', 'garçon de salle'] }, beside: null },
  { role: 'retail-salesperson', names: { en: ['shop worker', 'store assistant', 'retail assistant'], fr: ['employé de magasin', 'employée de magasin', 'conseiller en vente'] }, beside: null },
  { role: 'administrative-assistant', names: { en: ['office manager', 'administrator', 'medical receptionist', 'dental receptionist', 'medical secretary'], fr: ['secrétaire médicale', 'réceptionniste médicale', 'collaborateur administratif', 'collaboratrice administrative', 'employée administrative', 'employé administratif'] }, beside: null },
  { role: 'social-worker', names: { en: ['support worker'], fr: ['éducateur social', 'éducatrice sociale', 'intervenant social', 'intervenante sociale'] }, beside: null },
  { role: 'operations-manager', names: { en: ['operations director', 'factory manager'], fr: ['directeur d’usine', 'directrice d’usine', 'responsable d’usine'] }, beside: null },
]

/** Names on file that end with the field that makes them clear, as in "relationship manager bank". */
export const FIELDS: Readonly<Record<string, readonly string[]>> = {
  bank: ['bank', 'banking', 'wealth', 'banque'],
  IT: ['it', 'cyber', 'cybersecurity', 'software', 'network', 'networks'],
  games: ['game', 'games'],
  HR: ['hr', 'people', 'staff'],
  retail: ['shop', 'shops', 'store', 'stores', 'retail', 'boutique'],
  NGO: ['ngo', 'humanitarian', 'aid', 'ong'],
  construction: ['construction', 'building', 'site'],
  B2B: ['b2b'],
}

/** One-word names that many trades share. They are offered as a guess, never taken as said. */
export const SHARED_NAMES: ReadonlySet<string> = new Set(
  (
    'consultant consultante coach tester inspector president founder editor author clerk supervisor controller administrator scientist researcher developer programmer server cook cashier courier doctor ' +
    'commercial commerciale auteur correspondant correspondante correspondent encadrant dirigeant dirigeante soignant soignante prof routier routiere scientifique redactrice gerante animator turner miller stocker facilitator ' +
    'superviseur superviseure secouriste generaliste fonctionnaire reviseur reviseuse maitresse illustrator reporter constable fiduciaire'
  ).split(' '),
)

/** Real words one letter away from the name of a job. "Trainee" is no slip for "trainer", and « courrier » is no courier. */
export const NO_SLIPS: ReadonlySet<string> = new Set(
  (
    'advocate auditory controlled courber developed dispatched dispatches flounder founded graphite journalism lecture lectured lectures policies profess programmed prowess reactor recruited reported researched researches shocker sticker ' +
    'stocked supervisory teaches trailer trained trainee trainees approvisionner caviste chargea charged charger chargez chercher conseille conseillee conseilles conseillez consultent controler correspondait correspondance courrier courriers ' +
    'cuisiner developper dirigeait dirigent encadrent enseignait enseignent ergonomie formater garante genante generalise generalisee generalite gerance graphisme infirmer ingenieux inspecter journalisme machiniste magasiner mairesse medecine ' +
    'medecines millier milliers notarie notoire physicien physiciens pommier processeur programmee programmees programmes reacteur recruter reducteur reductrice remporter reporte reportee reportes reviser saignant secourisme serieuse ' +
    'serieuses servier signant soignait soignent stockee stockes superviser tourner traines traiter vengeur'
  ).split(' '),
)
