import type { Text } from '@/i18n/text'

/** Everything that can be read on the land and around it. */
export const T = {
  land: { en: 'The land seen from above', fr: 'Le pays vu d’en haut' },
  keys: { en: 'The arrow keys turn it, plus and minus bring it closer and take it further away.', fr: 'Les flèches le font tourner, plus et moins le rapprochent et l’éloignent.' },

  jobs: { en: 'Open jobs: {n}', fr: 'Postes ouverts : {n}' },
  places: { en: 'Places', fr: 'Les lieux' },
  landmarks: { en: 'Landmarks', fr: 'Les grands repères' },

  houseAt: { en: '{house}, {place}', fr: '{house}, {place}' },
  arrived: { en: 'Applications so far: {n}', fr: 'Candidatures reçues : {n}' },
  way: { en: 'Places on the way: {places}', fr: 'Lieux sur le chemin : {places}' },

  direction: { en: 'Direction: {domain}', fr: 'Direction : {domain}' },

  oneJobHere: { en: 'One open job leads through here', fr: 'Un poste ouvert passe par ici' },
  jobsHere: { en: '{n} open jobs lead through here', fr: '{n} postes ouverts passent par ici' },
  dry: { en: 'Dry: no open job leads through here', fr: 'À sec : aucun poste ouvert ne passe par ici' },

  tools: { en: 'Turn the land', fr: 'Faire tourner le pays' },
  left: { en: 'Turn left', fr: 'Vers la gauche' },
  right: { en: 'Turn right', fr: 'Vers la droite' },
  closer: { en: 'Closer', fr: 'Plus près' },
  further: { en: 'Further away', fr: 'Plus loin' },
  whole: { en: 'The whole land', fr: 'Tout le pays' },
} satisfies Record<string, Text>
