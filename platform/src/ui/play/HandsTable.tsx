import type { ReactNode } from 'react'
import type { InputDevice } from '@/engine/input/Input'
import type { Text } from '@/i18n/text'
import { Table } from '../kit/Table'
import { useWords, type Words } from '../kit/words'
import { Key, Mouse, Pad, Thumb } from './Controls'
import { useSettings } from './hooks'
import { Icon, type IconName } from './icons'

/** One way of doing something: a drawing of what is pressed, and in words what it is and how. */
function Way({ drawn, says = [] }: { drawn?: ReactNode; says?: readonly Words[] }): React.ReactElement {
  const words = useWords()
  return (
    <span className="way">
      {drawn}
      {says.length > 0 && <span>{says.map(words).join(' ')}</span>}
    </span>
  )
}

/** A round button as it lies on the glass. Whoever cannot see the drawing hears that it is one. */
function Round({ name }: { name: IconName }): React.ReactElement {
  const words = useWords()
  return (
    <>
      <span className="round" aria-hidden="true">
        <Icon name={name} size={24} />
      </span>
      <span className="visually-hidden">{words(HOW.round)} </span>
    </>
  )
}

/** What the body can do, in the order in which somebody needs it. */
export const DOES = {
  walk: { en: 'Walk', fr: 'Marcher' },
  run: { en: 'Run', fr: 'Courir' },
  look: { en: 'Look around', fr: 'Regarder autour de vous' },
  use: { en: 'Hands: take, pull, push, give, put down', fr: 'Mains : prendre, tirer, pousser, donner, poser' },
  call: { en: 'Leave an animal where you stand', fr: 'Laisser un animal là où vous êtes' },
  whistle: { en: 'Whistle for all the animals', fr: 'Siffler tout le troupeau' },
  jump: { en: 'Jump, and glide', fr: 'Sauter, et planer' },
  lens: { en: 'Look through the spyglass', fr: 'Regarder dans la longue-vue' },
  skiff: { en: 'Get on the sand-skiff, and off', fr: 'Monter sur la voile des sables, en descendre' },
  follow: { en: 'Follow the road without steering', fr: 'Suivre la route sans diriger' },
  back: { en: 'Open this page', fr: 'Ouvrir cette page' },
} satisfies Record<string, Text>
type Deed = keyof typeof DOES

/** The words beside the drawings. */
export const HOW = {
  arrows: { en: 'or the arrow keys', fr: 'ou les flèches' },
  hold: { en: 'A short press does it. Keep it down to pull and push yourself.', fr: 'Un appui court suffit. Maintenez l’appui pour tirer et pousser vous-même.' },
  holdThumb: { en: 'A short press does it. Keep your thumb there and slide it to pull and push yourself.', fr: 'Un appui court suffit. Laissez-y le pouce et faites-le glisser pour tirer et pousser vous-même.' },
  latch: { en: 'Press to take hold, press again to let go.', fr: 'Appuyez pour saisir, appuyez encore pour lâcher.' },
  short: { en: 'A short press.', fr: 'Un appui court.' },
  long: { en: 'For half a second.', fr: 'Pendant une demi-seconde.' },
  longOr: { en: 'for half a second, or', fr: 'pendant une demi-seconde, ou' },
  glide: { en: 'Keep it down to glide.', fr: 'Maintenez l’appui pour planer.' },
  glides: { en: 'You glide by yourself.', fr: 'Vous planez ensuite sans rien faire.' },
  down: { en: 'As long as it is down.', fr: 'Tant que vous appuyez.' },
  toggle: { en: 'Press again to stop.', fr: 'Appuyez encore pour arrêter.' },
  clickRoad: { en: 'Click on the road, far ahead.', fr: 'Cliquez sur la route, loin devant.' },
  clickGround: { en: 'Click on the ground.', fr: 'Cliquez sur le sol.' },
  longWay: { en: 'By itself, on a long way.', fr: 'De soi-même, sur un long trajet.' },
  drag: { en: 'Left button down, then move.', fr: 'Bouton gauche enfoncé, puis bougez.' },
  nearer: { en: 'The wheel goes closer or farther.', fr: 'La molette rapproche ou éloigne.' },
  right: { en: 'Right button. Move the mouse to pull or push. Or click on the thing.', fr: 'Bouton droit. Bougez la souris pour tirer ou pousser. Ou cliquez sur la chose.' },
  wheel: { en: 'Press the wheel.', fr: 'Appuyez sur la molette.' },
  rear: { en: 'The rear button at the side.', fr: 'Le bouton arrière, sur le côté.' },
  front: { en: 'The front button at the side.', fr: 'Le bouton avant, sur le côté.' },
  still: { en: 'Left button, without moving.', fr: 'Bouton gauche, sans bouger.' },
  corner: { en: 'The button in the upper right corner.', fr: 'Le bouton dans le coin en haut à droite.' },
  thumb: { en: 'Left half: put a thumb down and push it. Or tap on the ground.', fr: 'Moitié gauche : posez un pouce et poussez-le. Ou touchez le sol.' },
  farther: { en: 'Push the left thumb farther.', fr: 'Poussez le pouce gauche plus loin.' },
  draw: { en: 'Right half: draw a finger across.', fr: 'Moitié droite : faites glisser un doigt.' },
  round: { en: 'The round button with this name.', fr: 'Le bouton rond qui porte ce nom.' },
  tapThing: { en: 'Or tap on the thing.', fr: 'Ou touchez la chose.' },
  tapRoad: { en: 'Tap on the road, far ahead.', fr: 'Touchez la route, loin devant.' },
  leftStick: { en: 'Left stick.', fr: 'Stick gauche.' },
  rightStick: { en: 'Right stick.', fr: 'Stick droit.' },
  shoulder: { en: 'Right shoulder button.', fr: 'Bouton d’épaule droit.' },
  shoulders: { en: 'Left shoulder button or trigger.', fr: 'Bouton d’épaule ou gâchette de gauche.' },
  padLeft: { en: 'Left one of the four, or right trigger.', fr: 'Celui de gauche parmi les quatre, ou gâchette droite.' },
  padRight: { en: 'Right one of the four.', fr: 'Celui de droite parmi les quatre.' },
  padDown: { en: 'Lower one of the four.', fr: 'Celui du bas parmi les quatre.' },
  padUp: { en: 'Upper one of the four.', fr: 'Celui du haut parmi les quatre.' },
  middleLeft: { en: 'Small button left of the middle.', fr: 'Petit bouton à gauche du milieu.' },
  middleRight: { en: 'Small button right of the middle.', fr: 'Petit bouton à droite du milieu.' },
} satisfies Record<string, Text>

/** What is shown for every deed, for keys and mouse, a touch screen and a gamepad. `latch`: one press instead of holding. */
function waysOf(device: InputDevice, latch: boolean): Array<[Deed, ...ReactNode[]]> {
  const hold = latch ? HOW.latch : HOW.hold
  const glide = latch ? HOW.glides : HOW.glide
  const down = latch ? HOW.toggle : HOW.down
  if (device === 'touch')
    return [
      ['walk', <Way drawn={<Thumb side="left" />} says={[HOW.thumb]} />],
      ['run', <Way says={[HOW.farther]} />],
      ['look', <Way drawn={<Thumb side="right" />} says={[HOW.draw]} />],
      ['use', <Way drawn={<Round name="use" />} says={[latch ? HOW.latch : HOW.holdThumb, HOW.tapThing]} />],
      ['call', <Way drawn={<Round name="call" />} says={[HOW.short]} />],
      ['whistle', <Way drawn={<Round name={latch ? 'whistle' : 'call'} />} says={latch ? [] : [HOW.long]} />],
      ['jump', <Way drawn={<Round name="jump" />} says={[glide]} />],
      ['lens', <Way drawn={<Round name="lens" />} says={[down]} />],
      ['skiff', <Way drawn={<Round name="skiff" />} />],
      ['follow', <Way says={[HOW.tapRoad]} />],
      ['back', <Way drawn={<Round name="pause" />} says={[HOW.corner]} />],
    ]
  if (device === 'gamepad')
    return [
      ['walk', <Way drawn={<Pad parts={['leftStick']} />} says={[HOW.leftStick]} />],
      ['run', <Way drawn={<Pad parts={['rightShoulder']} />} says={[HOW.shoulder, down]} />],
      ['look', <Way drawn={<Pad parts={['rightStick']} />} says={[HOW.rightStick]} />],
      ['use', <Way drawn={<Pad parts={['left', 'rightTrigger']} />} says={[HOW.padLeft, hold]} />],
      ['call', <Way drawn={<Pad parts={['right']} />} says={[HOW.padRight, HOW.short]} />],
      ['whistle', <Way drawn={<Pad parts={['right']} />} says={[HOW.padRight, HOW.long]} />],
      ['jump', <Way drawn={<Pad parts={['down']} />} says={[HOW.padDown, glide]} />],
      ['lens', <Way drawn={<Pad parts={['leftShoulder', 'leftTrigger']} />} says={[HOW.shoulders, down]} />],
      ['skiff', <Way drawn={<Pad parts={['up']} />} says={[HOW.padUp]} />],
      ['follow', <Way drawn={<Pad parts={['back']} />} says={[HOW.middleLeft]} />],
      ['back', <Way drawn={<Pad parts={['start']} />} says={[HOW.middleRight]} />],
    ]
  return [
    ['walk', <Way drawn={<Four up="KeyW" left="KeyA" down="KeyS" right="KeyD" />} says={[HOW.arrows]} />, <Way drawn={<Mouse part="left" />} says={[HOW.clickGround]} />],
    ['run', <Way drawn={<Key code="ShiftLeft" />} says={[down]} />, <Way says={[HOW.longWay]} />],
    ['look', <Way drawn={<Four up="KeyI" left="KeyJ" down="KeyK" right="KeyL" />} />, <Way drawn={<Mouse part="left" />} says={[HOW.drag, HOW.nearer]} />],
    ['use', <Way drawn={<Key code="KeyE" />} says={[hold]} />, <Way drawn={<Mouse part="right" />} says={[HOW.right]} />],
    ['call', <Way drawn={<Key code="KeyQ" />} says={[HOW.short]} />, <Way drawn={<Mouse part="wheel" />} says={[HOW.wheel, HOW.short]} />],
    [
      'whistle',
      <span className="way">
        <Way drawn={<Key code="KeyQ" />} says={[HOW.longOr]} />
        <Key code="KeyX" />
      </span>,
      <Way drawn={<Mouse part="wheel" />} says={[HOW.wheel, HOW.long]} />,
    ],
    ['jump', <Way drawn={<Key code="Space" />} says={[glide]} />, <Way drawn={<Mouse part="back" />} says={[HOW.rear]} />],
    ['lens', <Way drawn={<Key code="KeyC" />} says={[down]} />, <Way drawn={<Mouse part="left" />} says={[HOW.still]} />],
    ['skiff', <Way drawn={<Key code="KeyF" />} />, <Way drawn={<Mouse part="forth" />} says={[HOW.front]} />],
    ['follow', <Way drawn={<Key code="KeyR" />} />, <Way says={[HOW.clickRoad]} />],
    ['back', <Way drawn={<Key code="Escape" />} />, <Way says={[HOW.corner]} />],
  ]
}

/** Four keys as they lie together under three fingers. */
function Four({ up, left, down, right }: Record<'up' | 'left' | 'down' | 'right', string>): React.ReactElement {
  return (
    <span className="four">
      <Key code={up} />
      <Key code={left} />
      <Key code={down} />
      <Key code={right} />
    </span>
  )
}

const HEADS = {
  caption: { en: 'How the hands work', fr: 'Comment marchent les mains' },
  does: { en: 'What you do', fr: 'Ce que vous faites' },
  keys: { en: 'Keys', fr: 'Clavier' },
  mouse: { en: 'Mouse', fr: 'Souris' },
  touch: { en: 'On the screen', fr: 'À l’écran' },
  gamepad: { en: 'Gamepad', fr: 'Manette' },
} satisfies Record<string, Text>

/** Everything the body can do and how, for the device in use. */
export function HandsTable({ device }: { device: InputDevice }): React.ReactElement {
  const words = useWords()
  const { latch } = useSettings()
  const columns = device === 'keyboard' ? [HEADS.does, HEADS.keys, HEADS.mouse] : [HEADS.does, HEADS[device]]
  return <Table caption={HEADS.caption} columns={columns} rows={waysOf(device, latch).map(([deed, ...ways]) => ({ key: deed, cells: [words(DOES[deed]), ...ways] }))} />
}
