import { notBuilt } from '../common'
import type { Station } from '../contract'
import { offered } from './dealing'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { rules, type Action, type Form, type State } from './rules'
import { RULE } from './story'

export const watch: Station<Form, State, Action> = {
  id: 'watch',
  edition: 1,
  name: { en: 'The Narrow Pass', fr: 'Le Défilé' },
  pitch: {
    en: 'Go past two hundred sleeping animals with a lantern, and light the lamp of every load that would not arrive whole.',
    fr: 'Longer deux cents bêtes endormies avec une lanterne, et allumer la lampe de chaque charge qui n’arriverait pas entière.',
  },
  notice: {
    en: 'Here I note which loads you light and which you leave in the dark. Also noted: when you let go of the strap, which never counts against you. Not how fast you do anything. If the beast should walk more slowly, tell me before you set out. No House is told that you asked.',
    fr: 'Ici, je note quelles charges vous éclairez et lesquelles vous laissez dans le noir. Noté aussi : quand vous lâchez la longe, ce qui ne compte jamais contre vous. Pas votre vitesse. Si la bête doit marcher plus lentement, dites-le-moi avant de partir. Aucune Maison ne saura que vous l’avez demandé.',
  },
  shows: {
    en: 'How steadily somebody picks out what needs attention during about eight minutes of an even flow, once they know what to look for. How well they tell it from what only looks like it, and whether they go by a new rule once the old one no longer holds.',
    fr: 'Avec quelle régularité une personne repère ce qui demande de l’attention, pendant environ huit minutes d’un défilé toujours égal, une fois qu’elle sait quoi chercher. Si elle le distingue de ce qui n’en a que l’air, et si elle suit une nouvelle règle quand l’ancienne ne vaut plus.',
  },
  silent: {
    en: 'Nothing about hours of watching, about things that almost never happen, about how fast somebody reacts, or about eyesight, hearing and self-control. And nothing about anybody’s health.',
    fr: 'Rien sur des heures de surveillance, sur ce qui n’arrive presque jamais, sur la rapidité des réactions, ni sur la vue, l’ouïe ou la maîtrise de soi. Et rien sur la santé de qui que ce soit.',
  },
  claims: { vigilance: 1, precision: 0.5, flexibility: 0.5 },
  onlyIf: { en: 'Does this job mostly consist of watching something for a long time?', fr: 'Ce poste consiste-t-il surtout à surveiller quelque chose pendant longtemps ?' },
  memory: 'hand',
  families: [
    { en: 'Cords', fr: 'Ficelles' },
    { en: 'Nests', fr: 'Nids' },
  ],
  rule: RULE,
  echo,
  minutes: [12, 12, 12],
  hour: 'night',
  observables,
  yields: offered,
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
