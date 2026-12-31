import type { Text } from '@/i18n/text'
import { aubrelles } from './aubrelles'
import { bancDuSoir } from './bancDuSoir'
import { cables } from './cables'
import { eauxLentes } from './eauxLentes'
import { mallePercee } from './mallePercee'
import { muleBleue } from './muleBleue'
import { pierreDormante } from './pierreDormante'
import { quatreLanternes } from './quatreLanternes'
import type { ExampleHouse } from './shape'
import { tommeErrante } from './tommeErrante'
import { vergerHaut } from './vergerHaut'

/** Ten Houses in the order in which they opened, which is the order in which they found their springs. */
export const EXAMPLE_HOUSES: readonly ExampleHouse[] = [cables, vergerHaut, muleBleue, quatreLanternes, eauxLentes, pierreDormante, mallePercee, bancDuSoir, aubrelles, tommeErrante]

/**
 * The job on whose desk nine applications lie, for somebody who wants to look around before writing
 * a job. It has an id of its own, because the job in the desert is still open while people have
 * been met here already.
 */
export const EXAMPLE_DESK = 'j-example-lift-technician-desk'

/** The same job in the desert, still open, with people on the road at this moment: what a House sees while they play. */
export const EXAMPLE_LIVE = 'j-example-lift-technician'

/**
 * What is said wherever an example could be taken for real. Somebody who looks for work must never
 * lose an hour to a job that does not exist without having been told so first.
 */
export const EXAMPLE_NOTICES = {
  /** One line under the name of the House. */
  house: { en: 'An example. This House is invented.', fr: 'Un exemple. Cette Maison est inventée.' },
  /** Before somebody starts the quest. */
  begin: {
    en: 'This job is an example, so that you can try everything. Nobody receives your application. What you do in the places is real, stays on your device and can answer for a real job later.',
    fr: 'Ce poste est un exemple, pour que vous puissiez tout essayer. Personne ne reçoit votre candidature. Ce que vous faites dans les lieux est réel, reste sur votre appareil et pourra servir plus tard pour un vrai poste.',
  },
  /** Beside the button that sends. */
  send: {
    en: 'Nobody receives your application. You can still send it, to see what a House would see.',
    fr: 'Personne ne reçoit votre candidature. Vous pouvez quand même l’envoyer, pour voir ce qu’une Maison verrait.',
  },
  /** At the top of the desk on which people are still playing. */
  live: {
    en: 'An example. These people are invented, and a program plays for them. While you watch, one of them finishes a place every quarter of a minute. Real people take about ten minutes for each.',
    fr: 'Un exemple. Ces personnes sont inventées, et un programme joue à leur place. Pendant que vous regardez, l’une d’elles termine un lieu tous les quarts de minute. Une vraie personne met environ dix minutes par lieu.',
  },
  /** At the top of the example desk. */
  desk: {
    en: 'An example desk. The nine people are invented, and a program played the quest for them. Look around and change what you like: when you reload the page or change the language, everything is as before.',
    fr: 'Un bureau d’exemple. Les neuf personnes sont inventées, et un programme a joué la quête à leur place. Regardez partout et changez ce que vous voulez : quand vous rechargez la page ou changez de langue, tout est comme avant.',
  },
} as const satisfies Record<string, Text>
