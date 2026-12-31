import type { Text } from '@/i18n/text'

/**
 * What Saucer says, and what the animals look like to somebody who cannot see them. In the world nobody
 * has to read or hear any of it. The page without a world tells the whole morning, in paper.ts.
 */

export const SAUCER: Text = { en: 'Saucer', fr: 'Soucoupe' }

/** All she ever says. She never comments on anything anybody does. */
export const SAY = {
  /** With the empty kettle in her arm. */
  early: { en: 'You are early. Or we are late. Either way, there will be tea.', fr: 'Vous êtes en avance. Ou c’est nous qui sommes en retard. De toute façon, il y aura du thé.' },
  /** When the great kettle tips. */
  size: { en: 'That is all there is to know. The rest is a question of size.', fr: 'Voilà tout ce qu’il y a à savoir. Le reste est une question de taille.' },
  whistle: { en: 'They come for anything that whistles.', fr: 'Elles viennent dès que quelque chose siffle.' },
  six: { en: 'Six. I will count again tomorrow. Sit where you like.', fr: 'Six. Je recompterai demain. Asseyez-vous où vous voulez.' },
  /** With the first jar in her arm. */
  left: { en: 'They thought there was some left.', fr: 'Elles ont cru qu’il en restait.' },
} satisfies Record<string, Text>

/** The six, in the order of src/game/herd/beast.ts: when one of them is met, and once it is known. */
export const ANIMALS: ReadonlyArray<{ met: Text; known: Text }> = [
  { met: { en: 'a white animal with stubby horns', fr: 'une bête blanche aux petites cornes' }, known: { en: 'the white one with the stubby horns', fr: 'la blanche aux petites cornes' } },
  { met: { en: 'a pink animal with ram’s horns', fr: 'une bête rose aux cornes de bélier' }, known: { en: 'the pink one with the ram’s horns', fr: 'la bête rose aux cornes de bélier' } },
  { met: { en: 'a blue animal with long horns', fr: 'une bête bleue aux longues cornes' }, known: { en: 'the blue one with the long horns', fr: 'la bleue aux longues cornes' } },
  { met: { en: 'a yellow animal with a single horn', fr: 'une bête jaune à la corne unique' }, known: { en: 'the yellow one with the single horn', fr: 'la jaune à la corne unique' } },
  { met: { en: 'a tall lilac animal with antlers', fr: 'une grande bête mauve aux bois de cerf' }, known: { en: 'the tall lilac one with the antlers', fr: 'la grande mauve aux bois de cerf' } },
  { met: { en: 'a small green animal with a tuft', fr: 'une petite bête verte à la houppe' }, known: { en: 'the small green one with the tuft', fr: 'la petite verte à la houppe' } },
]
