import type { Row } from '@/hiring/lexicon'

/** The small words that turn a brief around: what is not needed, what is only a wish, and what the job cannot do without. */

/**
 * A cue and how it reaches. 'ahead': over what follows. 'near': over what follows, up to the next
 * comma. 'around': over what stands before it in the same breath ("English is a plus"), or, with
 * nothing there, over what follows.
 */
export interface Cue extends Row {
  reach: 'ahead' | 'near' | 'around'
}

interface Refusal extends Row {
  about: string
}

export const NOT_NEEDED: readonly Cue[] = [
  {
    reach: 'ahead',
    en: `
      no need, not/t/nor/never need/needs, without needing/having to, nobody needs, not/t _ _ looking for, not/t/never _ have/has/had to, is/are/s/re not _ _ job/position/role, isn/aren t _ _ job/position/role, not/t about, not/t _ care about, nothing to do with
      no … required/needed/necessary/expected
    `,
    fr: `
      pas _ besoin, inutile, sans besoin, cherch*/recherch* pas, peu importe, pas _ obligé, pas _ peine, est pas _ _ poste/rôle/métier/fonction, rien _ voir avec, on attend* pas
      aucun/aucune … =requis/=requise/=exigé/=exigée/nécessaire/=demandé/=demandée
    `,
  },
  { reach: 'near', en: 'rather than, instead of', fr: 'plutôt que/qu, =au lieu' },
  {
    reach: 'around',
    en: 'not/t/nor/never _ required/necessary/essential/important/mandatory/expected/compulsory/needed, less important',
    fr: 'pas _ nécessaire/obligatoire/indispensable/=exigé/=exigée/=requis/=requise/=demandé/=demandée/important/essentiel, =non obligatoire/=requis/=requise/=exigé/=exigée/nécessaire, moins important',
  },
]

/** Plain negations. They reach a few words ahead, and in French also the verb they enclose: « vous ne vendez rien ». */
export const NOT: readonly Refusal[] = [
  {
    about: 'a plain no',
    en: '=no, =not, =never, =nobody to, =without, =cannot, =nor, =neither, =hardly, don/doesn/didn/won/wouldn/isn/aren/wasn/can/couldn/shouldn/needn/mustn/haven/hasn t',
    fr: '=pas, =jamais, =aucun, =aucune, =sans, =ni, =rien, =ne/=n _ _ =personne',
  },
]

/** Where these stand, a negation means the opposite or nothing at all. */
export const NOT_A_NO: readonly Refusal[] = [
  {
    about: 'a no that refuses nothing',
    en: 'not only/just/merely, not/t/never/without … afraid/shy/scared/hesitate, no fear, no doubt/matter/longer/one, not … until, not to mention, why not, if not, no less, =no #, can/couldn t wait, not … enough',
    fr: 'pas seulement/uniquement/que, non seulement, pas … peur, pas hésiter/hésite/hésitez, hésit* pas, sans crainte/hésiter/doute/hésitation/cesse, pourquoi pas, sinon, pas … moins, pas … assez, pas trop',
  },
]

/** Without it the job cannot be done. */
export const MUST: readonly Cue[] = [
  {
    reach: 'ahead',
    en: '=must, absolutely, above all, most important*, first _ foremost, have/has/need/needs to, paramount, especially, at all costs, number one, always, every single time',
    fr: 'absolument, =impérativement, avant tout, surtout, il faut, =doit/=doivent/=devez, priorité absolue, plus important, toujours',
  },
  {
    reach: 'around',
    en: 'essential, crucial, critical to/for/that, vital, key requirement, mandatory, required, indispensable, imperative, non negotiable, exceptional, outstanding, utmost, very important',
    fr: 'indispensable, impératif/impérative, essentiel*, primordial*, crucial*, obligatoire*, =exigé/=exigée/=exigés/=exigées, =requis/=requise/=requises, =vital/=vitale, =non négociable, très important, irréprochable*, =exemplaire, toute épreuve, sans faille',
  },
]

/** Welcome, but the job can do without it. */
export const WISH: readonly Cue[] = [
  { reach: 'ahead', en: '=ideally, =preferably, maybe, perhaps, we would love, nice to have, good to have, a bit', fr: '=idéalement, idéal serait, de préférence, préférentiellement, =éventuellement, peut être, un peu' },
  {
    reach: 'around',
    en: `
      =plus, =bonus, =preferred, desirable, would … great/nice/good/useful/helpful/advantage/appreciated/ideal/perfect, advantage/advantages/advantageous, if possible, =is/=are/=be/=also/=very welcome, =appreciated, beneficial, optional, some experience, =asset, highly regarded, or willing
    `,
    fr: `
      un/petit =plus, =apprécié/=appréciée/=appréciés/=appréciées, appréciable, =atout, être … =des =atouts, =souhaité/=souhaitée/=souhaités/=souhaitées/=souhaitable/=souhaitables, est/sont/serait/seraient/toujours =bienvenu/=bienvenue/=bienvenus/=bienvenues
      si possible, facultatif*, =bonus, optionnel*, serait/ferait … bien/mieux/idéal, =valorisé/=valorisée/=valorisés
    `,
  },
]
