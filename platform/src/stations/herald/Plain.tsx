import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Pills, Says } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import { shown, WHICH, type Action, type Form, type Kind, type Ledge, type LedgeLog, type Place, type State, type Which } from './road'
import { actInLane, castOf, enterLane, goAgain, journey, listed, markOf, pull, putRight, sitting, standing, toldAt, type LaneAction } from './scene'
import { beside, capital, ENVELOPE, LOSSES, oneOf, SAY, sentences, WORDS, type Someone } from './story'

const T = {
  cliff: {
    en: 'Three ledges run along a cliff, one above the other. At their left end stands a round frame with nothing in it but sky. At their right end sit three families, and each has kept a third of the wheel that belongs there. Tonight they come along the ledges to put it together, each with a soufflé for the others. A soufflé sinks every time somebody carrying it has to stop, and the storm has left things up there that make people stop.',
    fr: 'Trois corniches longent une falaise, les unes au-dessus des autres. Au bout, à gauche, un cadre rond avec du ciel dedans, et rien d’autre. Au bout, à droite, trois familles ; chacune a gardé un tiers de la roue qui va dans ce cadre. Ce soir, elles viennent par les corniches pour la remettre en place, chacune avec un soufflé pour les autres. Un soufflé retombe chaque fois que la personne qui le porte doit s’arrêter, et la tempête a laissé là-haut de quoi arrêter les gens.',
  },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  yours: { en: 'Your turn', fr: 'À vous' },
  touchHer: { en: 'Touch her on the arm', fr: 'Lui toucher le bras' },
  slabs: { en: 'Three slabs, all alike. {bad} is the one that tips under a cart.', fr: 'Trois dalles, toutes pareilles. {bad} est celle qui bascule sous une charrette.' },
  runs: { en: '{who} has run ahead and tells it {there}. Nothing moves.', fr: '{who} a couru devant et le raconte {there}. Rien ne bouge.' },
  cord: { en: 'The cord', fr: 'Le cordon' },
  pullCord: { en: 'Pull the cord', fr: 'Tirer le cordon' },
  waves: { en: 'The cord squeaks. Napkin waves with a spoon: she is still sitting.', fr: 'Le cordon grince. Serviette fait signe avec une cuillère : elle est encore assise.' },
  setsOut: { en: 'The cord squeaks, and Napkin sets out.', fr: 'Le cordon grince, et Serviette se met en route.' },
  knocks: { en: 'At the slabs a door lies in her way. She knocks, and waits.', fr: 'Devant les dalles, une porte lui barre le chemin. Elle frappe, et attend.' },
  slides: { en: 'At the drifts her train slides over the rug.', fr: 'Sur le sable, sa traîne glisse sur le tapis.' },
  hangs: { en: 'At the drifts her train hangs in the thorns.', fr: 'Sur le sable, sa traîne reste prise dans les épines.' },
  smooth: { en: 'She goes back to her place. The wind smooths the sand, and nobody can tell any more where the thorns are.', fr: 'Elle retourne à sa place. Le vent lisse le sable, et plus personne ne voit où sont les épines.' },
  toCliff: { en: 'On to the cliff', fr: 'Aller à la falaise' },
  upThere: {
    en: 'On every ledge there are five bays. In each of them three things look alike, and one of the three stops people. Somebody sits there and tells about it. At the far end sits the family that will come along.',
    fr: 'Sur chaque corniche, il y a cinq niches. Dans chacune, trois choses toutes pareilles, et l’une des trois arrête les gens. Quelqu’un est assis là et raconte. Tout au bout, il y a la famille qui va passer.',
  },
  family: { en: 'The family at the far end', fr: 'La famille, tout au bout' },
  touch: { en: 'Touch one of them on the arm', fr: 'Toucher le bras de quelqu’un' },
  up: { en: 'They shake out the blanket, and when it comes down they stand there as they will go.', fr: 'On secoue la couverture, et quand elle retombe, la famille est debout, comme elle partira.' },
  sits: { en: 'On the bench sits {who} with {mark}.', fr: 'Sur le banc, il y a {who} avec {mark}.' },
  bench: { en: 'Somebody has left {lost} here.', fr: 'Quelqu’un a laissé là {lost}.' },
  listen: { en: 'Listen to {who}', fr: 'Écouter {who}' },
  shows: { en: '{who} gets up and shows it.', fr: '{who} se lève et le montre.' },
  kneels: { en: '{who} kneels down.', fr: '{who} se met à genoux.' },
  tells: { en: '{who} tells it {there}, and nothing moves.', fr: '{who} le raconte {there}, et rien ne bouge.' },
  points: { en: 'A finger points along the ledge at {who}, who waves back.', fr: 'Un doigt montre, plus loin, {who}, qui répond d’un signe de la main.' },
  comes: { en: '{who} comes over and stands {there}.', fr: '{who} s’approche et se place {there}.' },
  bring: { en: 'Bring somebody to the {bay}', fr: 'Amener quelqu’un devant les {bay}' },
  nobody: { en: 'Choose somebody', fr: 'Choisir quelqu’un' },
  option: { en: '{who}, with {mark}', fr: '{who}, avec {mark}' },
  fetch: { en: 'Take them by the arm', fr: 'Prendre par le bras' },
  led: { en: 'You lead {who} there by the arm.', fr: 'Vous menez {who} jusque-là par le bras.' },
  nothing: { en: 'Nothing moves. A look at all three, a shrug, and back to the bench.', fr: 'Rien ne bouge. Un regard sur les trois, un haussement d’épaules, et retour au banc.' },
  left: { en: 'left', fr: 'à gauche' },
  middle: { en: 'middle', fr: 'au milieu' },
  right: { en: 'right', fr: 'à droite' },
  climb: { en: 'Climb to {ledge}', fr: 'Monter sur {ledge}' },
  down: { en: 'Go down to {ledge}', fr: 'Descendre sur {ledge}' },
  toRock: { en: 'Go down to the rock with the rope', fr: 'Descendre au rocher, à la corde' },
  rope: {
    en: 'From here one sees all three ledges. The rope calls the families. Once they are on their way, nothing can be changed any more.',
    fr: 'D’ici, on voit les trois corniches. La corde appelle les familles. Une fois qu’elles sont en route, on ne peut plus rien changer.',
  },
  view: { en: 'What one sees from here', fr: 'Ce qu’on voit d’ici' },
  ledge: { en: 'Ledge', fr: 'Corniche' },
  high: { en: 'top', fr: 'haut' },
  between: { en: 'middle', fr: 'milieu' },
  low: { en: 'lowest', fr: 'bas' },
  who: { en: 'Family', fr: 'Famille' },
  road: { en: 'On the road', fr: 'Sur le chemin' },
  ready: { en: 'stands ready', fr: 'debout, prête' },
  still: { en: 'still sits', fr: 'encore assise' },
  bare: { en: 'nothing', fr: 'rien' },
  haul: { en: 'Haul the rope', fr: 'Tirer la corde' },
  squeaks: { en: 'The rope squeaks. From {where} somebody waves with a spoon: the family there still sits.', fr: 'La corde grince. Sur {where}, quelqu’un agite une cuillère : là-haut, on n’est pas encore debout.' },
  stops: {
    en: 'The roller squeaks, the copper light runs off the wall, and on all three ledges the talking stops. For a moment one hears only a donkey chewing. Then an oven opens.',
    fr: 'Le rouleau grince, la lumière de cuivre quitte le mur, et sur les trois corniches plus personne ne parle. Un moment, on n’entend qu’un âne qui mâche. Puis un four s’ouvre.',
  },
  bow: {
    en: 'At the frame they bow, as people do who have never met, and put their thirds together. By the time they have agreed whose goes in upside down, all three soufflés are flat, and are eaten as pancakes, everybody side by side on the top bench.',
    fr: 'Devant le cadre, on s’incline, comme des gens qui ne se sont jamais vus, et on assemble les tiers. Le temps de décider lequel se met à l’envers, les trois soufflés sont plats, et on les mange comme des crêpes, tous côte à côte sur le banc du haut.',
  },
  water: {
    en: 'You haul the rope once more. The wheel turns with a hiccup, and the water runs along all three ledges. On the benches everybody lifts their feet, one after the other.',
    fr: 'Vous tirez la corde encore une fois. La roue tourne avec un hoquet, et l’eau court le long des trois corniches. Sur les bancs, tout le monde lève les pieds, à tour de rôle.',
  },
} satisfies Record<string, Text>

/** Thirds of a soufflé, from flat to whole. */
const HEIGHTS: readonly [Text, Text, Text, Text] = [
  { en: 'The soufflé arrives flat.', fr: 'Le soufflé arrive tout plat.' },
  { en: 'A third of the soufflé arrives.', fr: 'À l’arrivée, il reste un tiers du soufflé.' },
  { en: 'Two thirds of the soufflé arrive.', fr: 'À l’arrivée, il reste deux tiers du soufflé.' },
  { en: 'The soufflé arrives as tall as it left.', fr: 'Le soufflé arrive aussi haut qu’au départ.' },
]

/** From below. */
const LEDGES: readonly Text[] = [
  { en: 'the lowest ledge', fr: 'la corniche du bas' },
  { en: 'the middle ledge', fr: 'la corniche du milieu' },
  { en: 'the top ledge', fr: 'la corniche du haut' },
]

/** What the air is like up there. */
const AIR: readonly Text[] = [
  { en: 'Down here it smells of all three ovens.', fr: 'En bas, ça sent les trois fours à la fois.' },
  { en: 'Here every step has an echo, and the echo has one too.', fr: 'Ici, chaque pas a son écho, et l’écho a le sien.' },
  { en: 'Up here the wind blows, and everybody holds something down.', fr: 'En haut, le vent souffle, et chacun retient quelque chose.' },
]

/** What the two sets of rules show differently: the walk that is shown first, and Napkin, for whom the traveller prepares the lane. */
interface Paper {
  walk: readonly Text[]
  teller: Text
  sits: Text
  stands: Text
  /** How she gets over the slabs when nothing lies there. */
  crosses: Text
  others: Record<'source' | 'other', Text>
  family: Text
  /** What goes with a family, or what hangs on its cart. */
  ready: Text
}

const BRING: Paper = {
  walk: [
    {
      en: 'Envelope touches Corkscrew on the arm, and he gets up. He has big boots and a small cart, and on the cart a soufflé as tall as an arm is long. She pulls a cord at the end of the lane, it squeaks, and he sets out.',
      fr: 'Enveloppe touche le bras de Tire-bouchon, et il se lève. Il a de grosses bottes et une petite charrette, et sur la charrette un soufflé haut comme le bras. Elle tire un cordon au bout de l’allée, ça grince, et le voilà parti.',
    },
    {
      en: 'Three slabs lie across the lane, all alike. {Bad} tips under his wheel. He mends the wheel with string, and meanwhile a third of the soufflé is gone. Further on, somebody has rolled out a rug over the sand. He takes off his boots, crosses it, puts them on again, and another third is gone.',
      fr: 'Trois dalles en travers de l’allée, toutes pareilles. {Bad} bascule sous sa roue. Il répare la roue avec de la ficelle, et pendant ce temps le soufflé retombe d’un tiers. Plus loin, quelqu’un a déroulé un tapis sur le sable. Il retire ses bottes, traverse, les remet, et le soufflé retombe encore d’un tiers.',
    },
    {
      en: 'A man with a bitten hat is telling it already, arms wide, {there}. That one lies still, and he has no cart. So Envelope takes Corkscrew by the arm. He comes along with the cart on his back, like a snail, and beside the slabs she touches him again. He rolls over all three, and {bad} tips.',
      fr: 'Un homme au chapeau mordu raconte déjà tout cela, les bras grands ouverts, {there}. Elle ne bouge pas, et il n’a pas de charrette. Alors Enveloppe prend Tire-bouchon par le bras. Il la suit, la charrette sur le dos comme un escargot, et devant les dalles elle lui touche le bras de nouveau. Il roule sur les trois, et {bad} bascule.',
    },
    {
      en: 'She lays an old door over {bad}, rolls up the rug and leans it on the wall. The cord squeaks again. Corkscrew comes with a new soufflé, over the door, straight through the sand in his boots, and does not stop once. It arrives as tall as it left.',
      fr: 'Elle pose une vieille porte sur {bad}, roule le tapis et l’appuie contre le mur. Le cordon grince de nouveau. Tire-bouchon arrive avec un nouveau soufflé, passe sur la porte, traverse le sable en bottes, et ne s’arrête pas une seule fois. Le soufflé est aussi haut qu’au départ.',
    },
  ],
  teller: { en: 'the man with the bitten hat', fr: 'l’homme au chapeau mordu' },
  sits: { en: 'Napkin sits on a cushion. Beside her stands a cart with a soufflé on it.', fr: 'Serviette est assise sur un coussin. À côté d’elle, une charrette, et dessus un soufflé.' },
  stands: {
    en: 'Napkin gets up and takes the soufflé on her hands. The cushion unrolls: it is the long train of her dress. The cart stays where it is. It was only the table.',
    fr: 'Serviette se lève et prend le soufflé à deux mains. Le coussin se déroule : c’est la longue traîne de sa robe. La charrette reste là. Ce n’était que la table.',
  },
  crosses: { en: 'She walks over the slabs, and they lie still.', fr: 'Elle marche sur les dalles, et elles ne bougent pas.' },
  others: {
    other: { en: 'Corkscrew, with a cart tied up with string', fr: 'Tire-bouchon, avec une charrette rafistolée à la ficelle' },
    source: { en: 'the woman under the roof, with a long train full of thorns', fr: 'la femme sous l’auvent, avec une longue traîne pleine d’épines' },
  },
  family: {
    en: 'The family sits beside its oven, round a small table, on cushions and upturned dishes, a blanket over its knees. The oven has a lid of straw. One also sees {list}.',
    fr: 'La famille est assise près de son four, autour d’une petite table, sur des coussins et des plats retournés, une couverture sur les genoux. Le four a un couvercle de paille. On voit aussi {list}.',
  },
  ready: { en: 'The family will take along {list}.', fr: 'La famille emportera {list}.' },
}

const LACK: Paper = {
  walk: [
    {
      en: 'Envelope touches Corkscrew on the arm, and he gets up. He has high boots, a dress with a long train and a small cart, and on the cart a soufflé as tall as an arm is long. A rug of his own hangs from the cart on a string. She pulls a cord at the end of the lane, it squeaks, and he sets out.',
      fr: 'Enveloppe touche le bras de Tire-bouchon, et il se lève. Il a de hautes bottes, une robe à longue traîne et une petite charrette, et sur la charrette un soufflé haut comme le bras. Un tapis à lui pend à la charrette, au bout d’une ficelle. Elle tire un cordon au bout de l’allée, ça grince, et le voilà parti.',
    },
    {
      en: 'Three slabs lie across the lane, all alike. {Bad} tips under his wheel. He jumps, a boot stays behind, and a third of the soufflé is gone. Further on there are thorns under the sand. For those he has his own rug: he throws it down in front of him and pulls it along behind. But somebody has rolled out another one there. He takes off the boot he has left, crosses it, puts the boot on again, and another third is gone.',
      fr: 'Trois dalles en travers de l’allée, toutes pareilles. {Bad} bascule sous sa roue. Il saute, une botte reste derrière, et le soufflé retombe d’un tiers. Plus loin, il y a des épines sous le sable. Pour cela, il a son propre tapis : il le jette devant lui et le tire ensuite derrière. Mais quelqu’un en a déjà déroulé un autre. Il retire la botte qui lui reste, traverse, la remet, et le soufflé retombe encore d’un tiers.',
    },
    {
      en: 'A man in two boots is telling it already, arms wide, {there}. That one lies still. The lost boot lies on the bench. Envelope looks from foot to foot and takes Corkscrew by the arm. Beside the slabs she touches him again, he kneels down, {bad} tips under his hand, and he has his boot back.',
      fr: 'Un homme qui a ses deux bottes raconte déjà tout cela, les bras grands ouverts, {there}. Elle ne bouge pas. La botte perdue est sur le banc. Enveloppe regarde tous les pieds, et prend Tire-bouchon par le bras. Devant les dalles, elle lui touche le bras de nouveau, il se met à genoux, {bad} bascule sous sa main, et il retrouve sa botte.',
    },
    {
      en: 'He has no door, so she lays an old one over {bad}. He has a rug, so she rolls up the other and leans it on the wall. The cord squeaks again. Corkscrew comes with a new soufflé, over the door, over his own rug, and does not stop once. It arrives as tall as it left.',
      fr: 'Il n’a pas de porte : elle en pose une vieille sur {bad}. Il a un tapis : elle roule l’autre et l’appuie contre le mur. Le cordon grince de nouveau. Tire-bouchon arrive avec un nouveau soufflé, passe sur la porte, puis sur son propre tapis, et ne s’arrête pas une seule fois. Le soufflé est aussi haut qu’au départ.',
    },
  ],
  teller: { en: 'the man in two boots', fr: 'l’homme aux deux bottes' },
  sits: { en: 'Napkin sits on a rolled-up rug at a small table, in a dress with a long train. Beside her stands a cart.', fr: 'Serviette est assise sur un tapis roulé, devant une petite table, en robe à longue traîne. À côté d’elle, une charrette.' },
  stands: {
    en: 'Napkin gets up and ties the table to her cart: it is an old door. The rug she sat on stays where it is.',
    fr: 'Serviette se lève et attache la table à sa charrette : c’est une vieille porte. Le tapis où elle était assise reste là.',
  },
  crosses: { en: 'She throws down her own door in front of the cart, rolls over it and pulls it along behind.', fr: 'Elle jette sa propre porte devant la charrette, roule dessus et la tire ensuite derrière.' },
  others: {
    other: { en: 'Corkscrew, with both his boots on', fr: 'Tire-bouchon, avec ses deux bottes' },
    source: { en: 'the woman under the roof, with only half a cape', fr: 'la femme sous l’auvent, avec une cape coupée en deux' },
  },
  family: {
    en: 'The family sits beside its oven, a blanket over its knees. It has everything with it that can be caught: a cart, a long train, a straw hat, a tall stack of dishes and a burning lamp. Round about one sees {list}.',
    fr: 'La famille est assise près de son four, une couverture sur les genoux. Elle a avec elle tout ce qui peut être pris : une charrette, une longue traîne, un chapeau de paille, une haute pile de plats et une lampe allumée. Autour, on voit {list}.',
  },
  ready: { en: 'From the family’s cart, on strings, hang {list}.', fr: 'À la charrette de la famille pendent, au bout de ficelles, {list}.' },
}

const WOMAN: Text = { en: 'the woman', fr: 'la femme' }
const CORKSCREW: Text = { en: 'Corkscrew', fr: 'Tire-bouchon' }
const NAPKIN: Text = { en: 'Napkin', fr: 'Serviette' }

/** Moves the focus to what a press has brought out, because the button that was pressed is gone. */
function useReveal(): { ref: (el: HTMLElement | null) => void; reveal: () => void } {
  const pressed = useRef(false)
  return {
    ref: (el) => {
      if (!el || !pressed.current) return
      pressed.current = false
      el.focus()
    },
    reveal: () => {
      pressed.current = true
    },
  }
}

/** A part of the page under a heading of its own, with some air around it. */
function Part({ title, children }: { title: Text; children: ReactNode }): React.ReactElement {
  const say = useText()
  return (
    <section style={{ margin: '1.7rem 0' }}>
      <h3>{say(title)}</h3>
      {children}
    </section>
  )
}

/** A menu of people and a button; nothing happens before the button is pressed. */
function Fetch<V extends string | number>({ to, people, onFetch }: { to: Kind; people: ReadonlyArray<{ value: V; label: Text }>; onFetch: (who: V) => void }): React.ReactElement {
  const say = useText()
  const id = useId()
  const [at, setAt] = useState(-1)
  const chosen = people[at]
  const bay = WORDS[to].bay
  return (
    <div>
      <label htmlFor={id}>{say(trBoth(T.bring, { bay: { en: bay.en.toLowerCase(), fr: bay.fr.toLowerCase() } }))}</label>
      <br />
      <select id={id} className="act" style={{ maxWidth: '100%' }} value={at} onChange={(e) => setAt(Number(e.target.value))}>
        <option value={-1}>{say(T.nobody)}</option>
        {people.map((p, i) => (
          <option key={p.value} value={i}>
            {say(capital(p.label))}
          </option>
        ))}
      </select>
      <Act label={T.fetch} disabled={!chosen} onClick={() => chosen && onFetch(chosen.value)} />
    </div>
  )
}

/** Where the thing of a bay goes. */
function Thing({ kind, lies, onLay }: { kind: Kind; lies: Which | null; onLay: (at: Which | null) => void }): React.ReactElement {
  const { theThing, away } = WORDS[kind]
  const options = [{ value: -1, label: away }, ...WHICH.map((w) => ({ value: w, label: [T.left, T.middle, T.right][w] as Text }))]
  return <Pills legend={capital(theThing)} options={options} value={lies ?? -1} onChange={(v) => onLay(WHICH.find((w) => w === v) ?? null)} />
}

/** What moves when somebody shows a place they know from their own feet. */
function again({ kind, bad, lost }: Pick<Place, 'kind' | 'bad' | 'lost'>): Text {
  const one = oneOf(kind, bad)
  return lost ? sentences(capital(trBoth(WORDS[kind].stirs, { one })), LOSSES[lost].back) : trBoth(WORDS[kind].moves, { one })
}

/** The lane: watched once, then worked. The state of the visit is not touched by it. */
function Practice({ form: { lack, lesson }, proven, onDone }: { form: Form; proven: (ok: boolean) => void; onDone: () => void }): React.ReactElement {
  const say = useText()
  const { ref, reveal } = useReveal()
  const touched = useReveal()
  const paper = lack ? LACK : BRING
  const [lane, setLane] = useState(() => enterLane(lesson))
  const [asked, setAsked] = useState<'source' | 'other' | null>(null)
  const [came, setCame] = useState<Text | null>(null)
  const [advice, setAdvice] = useState<Text | null>(null)
  const [over, setOver] = useState(false)
  const slab = oneOf('slab', lesson.slab)
  const { drift, told } = lesson.goes[lane.go] as Form['lesson']['goes'][number]
  const does = (a: LaneAction): void => setLane(actInLane(lane, a))

  const end = (ok: boolean): void => {
    proven(ok)
    setOver(true)
    reveal()
  }
  const haul = (): void => {
    const went = pull(lesson, lane)
    if (!went) {
      setCame(T.waves)
      return
    }
    const stops = (went.slabs === 'free' ? 0 : 1) + (went.drifts === 'helped' ? 0 : 1)
    const walk = [T.setsOut, went.slabs === 'free' ? paper.crosses : T.knocks, went.drifts === 'helped' ? T.slides : T.hangs, HEIGHTS[3 - stops] as Text]
    setAsked(null)
    if (went.proof) {
      setCame(sentences(...walk))
      setAdvice(null)
      end(true)
    } else if (lane.go + 1 < PRACTICE_GOES) {
      setCame(sentences(...walk, T.smooth))
      setAdvice(stops === 0 ? SAY.lucky : SAY.look)
      setLane(goAgain(lane))
    } else {
      // Envelope puts it right; whoever got here without showing it is not measured by this place.
      setCame(sentences(T.setsOut, paper.crosses, T.slides, HEIGHTS[3]))
      setAdvice(SAY.letMe)
      setLane(putRight(lesson, lane))
      end(false)
    }
  }

  return (
    <>
      <p>{say(T.unnoted)}</p>
      <Says who={ENVELOPE}>{[SAY.welcome, SAY.souffle]}</Says>
      {paper.walk.map((line) => (
        <p key={line.en}>{say(trBoth(line, { bad: slab, Bad: capital(slab), there: beside('slab', lesson.told) }))}</p>
      ))}
      <Part title={T.yours}>
        <Says who={ENVELOPE}>{SAY.yours}</Says>
      </Part>
      {over ? (
        <div ref={ref} tabIndex={-1}>
          {advice && <Says who={ENVELOPE}>{advice}</Says>}
          {came && <p>{say(came)}</p>}
          <Act primary label={T.toCliff} onClick={onDone} />
        </div>
      ) : (
        <>
          <Part title={NAPKIN}>
            {lane.up ? (
              <p ref={touched.ref} tabIndex={-1}>
                {say(paper.stands)}
              </p>
            ) : (
              <>
                <p>{say(paper.sits)}</p>
                <Act
                  label={T.touchHer}
                  onClick={() => {
                    touched.reveal()
                    does({ do: 'greet' })
                  }}
                />
              </>
            )}
          </Part>
          <Part title={WORDS.slab.bay}>
            <p>{say(trBoth(T.slabs, { bad: capital(slab) }))}</p>
            <Thing kind="slab" lies={lane.door} onLay={(at) => does({ do: 'lay', what: 'door', at })} />
          </Part>
          <Part title={WORDS.thorns.bay}>
            <p>{say(sentences(WORDS.thorns.sight, WORDS.thorns.leans, ...(lack ? [trBoth(T.bench, { lost: LOSSES.cape.bench })] : [])))}</p>
            <p>{say(trBoth(T.runs, { who: capital(paper.teller), there: beside('thorns', told) }))}</p>
            <Says who={capital(paper.teller)}>{SAY.thorns}</Says>
            <Fetch
              to="thorns"
              people={(['other', 'source'] as const).map((value) => ({ value, label: paper.others[value] }))}
              onFetch={(who) => {
                setAsked(who)
                does({ do: 'bring', who })
              }}
            />
            <Live>{asked && sentences(trBoth(T.led, { who: asked === 'source' ? WOMAN : CORKSCREW }), asked === 'source' ? again({ kind: 'thorns', bad: drift, lost: lack ? 'cape' : null }) : T.nothing)}</Live>
            <Thing kind="thorns" lies={lane.rug} onLay={(at) => does({ do: 'lay', what: 'rug', at })} />
          </Part>
          <Part title={T.cord}>
            <Act primary label={T.pullCord} onClick={haul} />
            <Live>{came}</Live>
            {advice && <Says who={ENVELOPE}>{advice}</Says>}
          </Part>
        </>
      )}
    </>
  )
}

/** Who will pass, sitting or ready to go. */
function Family({ ledge, lack, greeted, onTouch }: { ledge: Ledge; lack: boolean; greeted: boolean; onTouch: () => void }): React.ReactElement {
  const say = useText()
  const { ref, reveal } = useReveal()
  const paper = lack ? LACK : BRING
  if (greeted) {
    const { along, turns } = standing(ledge, lack)
    return (
      <p ref={ref} tabIndex={-1}>
        {say(sentences(T.up, ...turns, trBoth(paper.ready, { list: listed(along) })))}
      </p>
    )
  }
  return (
    <>
      <p>{say(trBoth(paper.family, { list: listed(sitting(ledge, lack)) }))}</p>
      <Act
        label={T.touch}
        onClick={() => {
          reveal()
          onTouch()
        }}
      />
    </>
  )
}

/** What one sees while a story is told: it moves, or it does not, and then a finger points or a neighbour comes over. */
function gesture(p: Place, teller: Someone, cast: readonly Someone[]): Text {
  const who = capital(teller.the)
  if (p.doubt === null) return sentences(trBoth(p.lost ? T.kneels : T.shows, { who }), again(p))
  const tells = trBoth(T.tells, { who, there: beside(p.kind, p.says) })
  if (p.doubt === 'heard') return sentences(tells, trBoth(T.points, { who: (cast[p.source] as Someone).the }))
  return p.rival ? sentences(tells, trBoth(T.comes, { who: capital((cast[p.rival.who] as Someone).the), there: beside(p.kind, p.rival.says) })) : tells
}

/** One bay: what is there, who tells about it, who else can be brought there, and where the thing goes. */
function Bay({ ledge, k, place, cast, log, act }: { ledge: Ledge; k: number; place: number; cast: readonly Someone[]; log: LedgeLog; act: (a: Action) => void }): React.ReactElement {
  const say = useText()
  const { ref, reveal } = useReveal()
  const p = ledge.places[place] as Place
  const words = WORDS[p.kind]
  const teller = cast[place] as Someone
  const { lines, rival } = toldAt(ledge, k, place)
  const last = log.brought[place]?.at(-1)
  const led = last === undefined ? null : (cast[last] as Someone).the
  const lies = log.lies[place] ?? null
  const heard = (log.heard[place] ?? 0) > 0
  return (
    <Part title={words.bay}>
      <p>{say(sentences(words.sight, words.leans, ...(p.lost ? [trBoth(T.bench, { lost: LOSSES[p.lost].bench })] : [])))}</p>
      <p>{say(trBoth(T.sits, { who: teller.a, mark: markOf(ledge, place) }))}</p>
      {!heard ? (
        <Act
          label={trBoth(T.listen, { who: teller.the })}
          onClick={() => {
            reveal()
            act({ do: 'hear', place })
          }}
        />
      ) : (
        <>
          <div ref={ref} tabIndex={-1}>
            <Says who={capital(teller.the)}>{lines}</Says>
            <p>{say(gesture(p, teller, cast))}</p>
            {p.rival && rival && <Says who={capital((cast[p.rival.who] as Someone).the)}>{rival}</Says>}
          </div>
          <Fetch
            to={p.kind}
            people={cast.flatMap((x, who) => (who === place ? [] : [{ value: who, label: trBoth(T.option, { who: x.the, mark: markOf(ledge, who) }) }]))}
            onFetch={(who) => act({ do: 'bring', who, place })}
          />
          <Live>{led && sentences(trBoth(T.led, { who: led }), last === p.source ? again(p) : T.nothing)}</Live>
        </>
      )}
      {shown(p, log, place) && <p>{say(trBoth(words.trace, { one: oneOf(p.kind, p.bad) }))}</p>}
      <Thing
        kind={p.kind}
        lies={lies}
        onLay={(at) => {
          if (lies !== null) act({ do: 'lift', place })
          if (at !== null) act({ do: 'leave', place, at })
        }}
      />
    </Part>
  )
}

/** The rope, and everything one sees from beside it. */
function Rock({ form, state, act }: { form: Form; state: State; act: (a: Action) => void }): React.ReactElement {
  const say = useText()
  const [heard, setHeard] = useState<Text | null>(null)
  const sit = LEDGES.filter((_, k) => !state.logs[k]?.greeted)
  const lying = (k: number): Text[] =>
    (state.logs[k] as LedgeLog).lies.flatMap((at, i) => {
      const { kind } = (form.ledges[k] as Ledge).places[i] as Place
      return at === null ? [] : [trBoth(WORDS[kind].lies, { one: oneOf(kind, at) })]
    })
  return (
    <>
      <p>{say(T.rope)}</p>
      <Grid
        caption={T.view}
        head={[say(T.ledge), say(T.who), say(T.road)]}
        rows={[T.low, T.between, T.high].map((name, k) => [say(name), say(state.logs[k]?.greeted ? T.ready : T.still), say(lying(k).length > 0 ? listed(lying(k)) : T.bare)]).toReversed()}
      />
      <Act primary={sit.length === 0} label={T.haul} onClick={() => (sit.length > 0 ? setHeard(trBoth(T.squeaks, { where: listed(sit) })) : act({ do: 'call' }))} />
      <Live>{heard}</Live>
      {LEDGES.map((ledge, k) => (
        <Act key={ledge.en} primary={sit[0] === ledge} label={trBoth(T.climb, { ledge })} onClick={() => act({ do: 'climb', ledge: k })} />
      ))}
    </>
  )
}

/** They come. What lies there helps or holds them up, and at the end there is water. */
function Arrival({ form, state }: { form: Form; state: State }): React.ReactElement {
  const say = useText()
  return (
    <>
      <p>{say(T.stops)}</p>
      {form.ledges.map((ledge, k) => {
        const { scenes, thirds } = journey(ledge, state.logs[k] as LedgeLog)
        return (
          <Part key={k} title={capital(LEDGES[k] as Text)}>
            <p>{say(sentences(...scenes, HEIGHTS[thirds] as Text))}</p>
          </Part>
        )
      })}
      <p>{say(T.bow)}</p>
      <p>{say(T.water)}</p>
      <Says who={ENVELOPE}>{SAY.asleep}</Says>
    </>
  )
}

const TITLES = {
  lane: { en: 'The lane before the cliff', fr: 'L’allée devant la falaise' },
  rock: { en: 'The rock before the cliff', fr: 'Le rocher devant la falaise' },
  end: { en: 'They come', fr: 'Elles arrivent' },
} satisfies Record<string, Text>

/** The three ledges as a page: the same families, stories and people, met by reading and pressing instead of walking. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const [practising, setPractising] = useState(!known)
  const heading = useRef<HTMLHeadingElement>(null)
  const view = practising ? 'lane' : state.called ? 'end' : state.at < 0 ? 'rock' : state.at
  const first = useRef<typeof view>(view)
  useEffect(() => {
    if (first.current === view) return
    first.current = view
    heading.current?.focus()
  }, [view])

  const title = (
    <h2 ref={heading} tabIndex={-1}>
      {say(typeof view === 'number' ? capital(LEDGES[view] as Text) : TITLES[view])}
    </h2>
  )
  if (view === 'lane') {
    return (
      <>
        <p>{say(T.cliff)}</p>
        {title}
        <Practice form={form} proven={proven} onDone={() => setPractising(false)} />
      </>
    )
  }
  if (view === 'end') {
    return (
      <>
        {title}
        <Arrival form={form} state={state} />
      </>
    )
  }
  if (view === 'rock') {
    const untouched = state.logs.every((l) => !l.greeted && l.heard.every((n) => n === 0) && l.lies.every((at) => at === null))
    return (
      <>
        {untouched && known && <p>{say(T.cliff)}</p>}
        {title}
        {untouched ? (
          <>
            <Says who={ENVELOPE}>{known ? [SAY.wheel, SAY.asAlways] : [SAY.nod, SAY.wheel]}</Says>
            <p>{say(T.upThere)}</p>
            <p>{say(T.noted)}</p>
            <Act primary label={trBoth(T.climb, { ledge: LEDGES[0] as Text })} onClick={() => act({ do: 'climb', ledge: 0 })} />
          </>
        ) : (
          <Rock form={form} state={state} act={act} />
        )}
      </>
    )
  }

  const ledge = form.ledges[view] as Ledge
  const log = state.logs[view] as LedgeLog
  const cast = castOf(tale.seed, form.ledges)[view] as Someone[]
  const top = view === form.ledges.length - 1
  return (
    <>
      {title}
      <p>{say(AIR[view] as Text)}</p>
      <Part title={T.family}>
        <Family key={view} ledge={ledge} lack={form.lack} greeted={log.greeted} onTouch={() => act({ do: 'greet' })} />
      </Part>
      {ledge.places.map((_, place) => (
        <Bay key={`${view}:${place}`} ledge={ledge} k={view} place={place} cast={cast} log={log} act={act} />
      ))}
      {!top && <Act primary label={trBoth(T.climb, { ledge: LEDGES[view + 1] as Text })} onClick={() => act({ do: 'climb', ledge: view + 1 })} />}
      <Act primary={top} label={T.toRock} onClick={() => act({ do: 'climb', ledge: -1 })} />
      {LEDGES.map((name, k) => (k < view ? <Act key={name.en} label={trBoth(T.down, { ledge: name })} onClick={() => act({ do: 'climb', ledge: k })} /> : null))}
    </>
  )
}
