import { useEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'
import { same, trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Live, Pills, Says } from '@/ui/plain/parts'
import type { PlainProps } from '../contract'
import { Aqueduct, Drawing } from './Drawing'
import { clay, laid, type Action, type Form, type State } from './rules'
import { foundIn, openJoints, shown, spouts, understood } from './scene'
import { LOAVES, SHORT, SHORT_LOAVES, STONES, type Family, type Shift, type Slip, type Stone } from './stones'
import { oddOn, pointed, RULE, SAY, shapeOf, SOUP, WHO } from './story'
import './wall.css'

/** Moves the focus to the new heading whenever another part of the page comes up, so that whoever listens is taken along. */
function useHeading(part: string | number): RefObject<HTMLHeadingElement | null> {
  const heading = useRef<HTMLHeadingElement>(null)
  const last = useRef(part)
  useEffect(() => {
    if (last.current === part) return
    last.current = part
    heading.current?.focus()
  }, [part])
  return heading
}

/** Stones that stand in front of somebody at a time. */
const VIEW = 3
const STOPS = STONES / VIEW

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

const T = {
  see: { en: 'How would you like to meet the wall?', fr: 'Comment voulez-vous découvrir le mur ?' },
  drawn: { en: 'drawn', fr: 'en dessins' },
  words: { en: 'in words', fr: 'en mots' },
  either: { en: 'If you listen to this page, take the words. I note which one you used, because one may be harder than the other.', fr: 'Si vous écoutez cette page, prenez les mots. Je note votre choix, car l’un est peut-être plus difficile que l’autre.' },
  short: { en: 'The short line by the road', fr: 'La petite ligne, au bord de la route' },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  lays: { en: 'Ruler lays a loaf of clay into each of the three joints. The third one he lays where everything fits, looks again, shakes his head, takes it out and lays it where it belongs. Then the rope once more: no water jumps out, and the bowl at the end fills.', fr: 'Réglet pose un pain d’argile dans chacun des trois joints. Le troisième, il le pose là où tout va, regarde encore, secoue la tête, le reprend et le met au bon endroit. Puis on tire de nouveau : l’eau ne jaillit plus, et au bout, le bol se remplit.' },
  yours: { en: 'Now you', fr: 'À vous' },
  nine: { en: 'Nine places, three loaves', fr: 'Neuf places, trois pains' },
  shortHaul: { en: 'Haul the rope', fr: 'Tirer la corde' },
  bowl: { en: 'No water jumps out. The bowl at the end fills, and six thirsty animals drink from it.', fr: 'L’eau ne jaillit nulle part. Au bout, le bol se remplit, et six animaux assoiffés viennent y boire.' },
  jumps: { en: 'Three drops reach the bowl. The water jumped out on the way, {where}.', fr: 'Trois gouttes arrivent au bol. L’eau a jailli en chemin, {where}.' },
  turn: { en: 'Turn the beam', fr: 'Tourner la poutre' },
  together: { en: 'Ruler takes the last loaves and lays them with you. The bowl fills, and six thirsty animals drink from it.', fr: 'Réglet prend les derniers pains et les pose avec vous. Le bol se remplit, et six animaux assoiffés viennent y boire.' },
  up: { en: 'Go up to the wall', fr: 'Monter jusqu’au mur' },
  lay: { en: 'Lay a loaf', fr: 'Poser un pain' },
  take: { en: 'Take it back', fr: 'Le reprendre' },
  one: { en: ', the one {at}', fr: ', celui qui est {at}' },
  lies: { en: 'A loaf of clay lies {at}.', fr: 'Un pain d’argile est posé {at}.' },
  gone: { en: 'No loaf lies {at} any more.', fr: 'Il n’y a plus de pain {at}.' },
  empty: { en: 'The tray is empty. A loaf that lies somewhere can still be taken back.', fr: 'Le plateau est vide. Un pain déjà posé peut toujours être repris.' },
  left: { en: 'Loaves on the tray: {n}', fr: 'Pains sur le plateau : {n}' },
  offers: { en: 'Buckle turns round and holds out the tray. {n} loaves are still on it.', fr: 'Boucle se retourne et tend le plateau. Il y reste {n} pains.' },
  offersOne: { en: 'Buckle turns round and holds out the tray. One loaf is still on it.', fr: 'Boucle se retourne et tend le plateau. Il y reste un pain.' },
  on: { en: 'Walk on', fr: 'Avancer' },
  back: { en: 'Go back a few steps', fr: 'Revenir un peu en arrière' },
  down: { en: 'Go back down', fr: 'Redescendre' },
  next: { en: 'Go up to the next line', fr: 'Monter à la ligne suivante' },
  platform: { en: 'Go up to the platform', fr: 'Monter sur la plateforme' },
  here: { en: '{line}, {span}', fr: '{line}, {span}' },
  over: { en: 'The wall so far', fr: 'Le mur jusqu’ici' },
  stop: { en: '{span}, loaves: {n}', fr: '{span}, pains : {n}' },
  recall: { en: 'What was shown by the road', fr: 'Ce qu’on a montré au bord de la route' },
  tray: { en: 'He walks a step ahead of you and holds the tray, with five loaves of clay on it.', fr: 'Il marche un pas devant vous et porte le plateau, avec cinq pains d’argile.' },
  fresh: { en: 'Five new loaves lie on the tray.', fr: 'Cinq nouveaux pains sont sur le plateau.' },
  day: { en: 'Buckle did this line by day.', fr: 'Boucle a fait cette ligne de jour.' },
  dusk: { en: 'Buckle did this line at dusk.', fr: 'Boucle a fait cette ligne au crépuscule.' },
  night: { en: 'Buckle did this line by night. His lantern is still burning. He blows it out without a word.', fr: 'Boucle a fait cette ligne de nuit. Sa lanterne brûle encore. Il la souffle sans un mot.' },
  top: { en: 'The platform', fr: 'La plateforme' },
  wind: { en: 'Wind, the smell of soup, and the whole way you have come, seen from above. Needle sits on the end of the great rope. When she sees the empty tray she gets up.', fr: 'Du vent, une odeur de soupe, et tout le chemin que vous avez fait, vu d’en haut. Aiguille est assise sur le bout de la grande corde. En voyant le plateau vide, elle se lève.' },
  into: { en: 'Into the soup: {x}', fr: 'Dans la soupe : {x}' },
  stirred: { en: 'Into the pot goes {x}. Needle stirs, tastes, and stirs again.', fr: 'Dans la marmite : {x}. Aiguille remue, goûte, et remue encore.' },
  haul: { en: 'Haul the great rope', fr: 'Tirer la grande corde' },
  more: { en: 'Haul on', fr: 'Tirer encore' },
  release: { en: 'Let go of the rope', fr: 'Lâcher la corde' },
  water: { en: 'The water', fr: 'L’eau' },
  comes: { en: 'It sounds like a tune. Then Ruler lifts a hand, and for a moment nobody breathes. He nods. Needle pulls the peg out of the sluice, and a bright line of water crosses the plain, turns, and crosses it twice more.', fr: 'On dirait un air de musique. Puis Réglet lève la main, et pendant un instant personne ne respire. Il fait oui de la tête. Aiguille retire la bonde, et un trait d’eau claire traverse la plaine, tourne, et la traverse encore deux fois.' },
  spout: { en: 'on {line} at {places}', fr: 'sur {line}, {places}' },
  seals: { en: 'Ruler follows the water with a lantern and seals what spouts, as he does every time.', fr: 'Réglet suit l’eau avec une lanterne et colmate ce qui fuit, comme chaque fois.' },
  feels: { en: 'Ruler follows the water with a lantern and feels along every joint, as he does every time.', fr: 'Réglet suit l’eau avec une lanterne et passe la main sur chaque joint, comme chaque fois.' },
  jars: { en: 'Below, Lid lifts the lids of six jars, one after the other.', fr: 'En bas, Couvercle soulève les couvercles de six jarres, l’un après l’autre.' },
} satisfies Record<string, Text>

/** The two sets of rules have other things to look at, and other words for them. */
const PARTS: Record<Family, Record<'how' | 'title' | 'span' | 'at' | 'place' | 'places' | 'above' | 'below' | 'rope' | 'fits' | 'task' | 'picture' | 'halt' | 'falls' | 'spouts', Text>> = {
  0: {
    how: { en: 'The upper stones of this wall stand on feet, and under every foot lies its shoe: a small block with the print of that foot in it. After a sandstorm the wall takes its shoes off, because there is sand in them. Buckle, the apprentice, has shaken them out and put them all back, in one day and one night.', fr: 'Les pierres du haut de ce mur se tiennent sur des pieds, et sous chaque pied il y a son soulier : un petit bloc qui porte l’empreinte de ce pied. Après une tempête de sable, le mur ôte ses souliers, parce qu’il y a du sable dedans. Boucle, l’apprenti, les a secoués et les a tous remis, en un jour et une nuit.' },
    title: { en: 'Stone {n}', fr: 'Pierre {n}' },
    span: { en: 'stones {a} to {b}', fr: 'pierres {a} à {b}' },
    at: { en: 'under stone {n}', fr: 'sous la pierre {n}' },
    place: { en: 'stone {n}', fr: 'à la pierre {n}' },
    places: { en: 'stones {n}', fr: 'aux pierres {n}' },
    above: { en: 'Above', fr: 'En haut' },
    below: { en: 'Below', fr: 'En bas' },
    rope: { en: 'Buckle hauls the short rope to let nine stones down. Six sit tight, tok. Three stay up, askew, and water jumps out there. Ruler’s finger goes from each foot down to its shoe.', fr: 'Boucle tire la petite corde pour faire descendre neuf pierres. Six se posent bien, toc. Trois restent en l’air, de travers, et l’eau jaillit là. Le doigt de Réglet va de chaque pied à son soulier.' },
    fits: { en: 'This one went down like five others. Every foot has its own print right below, and the snail does no harm.', fr: 'Celle-ci est descendue, comme cinq autres. Chaque pied a sa propre empreinte juste en dessous, et l’escargot ne gêne pas.' },
    task: { en: 'Buckle turns the beam, and other shoes come up. Three of these nine stones will not go down. Lay a loaf under each of the three, then haul the rope.', fr: 'Boucle tourne la poutre, et d’autres souliers apparaissent. Trois de ces neuf pierres ne descendront pas. Posez un pain sous chacune des trois, puis tirez la corde.' },
    picture: { en: 'Drawing of feet and shoes', fr: 'Dessin de pieds et de souliers' },
    halt: { en: 'The props creak and dust trickles down. The rope can still be let go. One more pull and they fall.', fr: 'Les étais craquent et un peu de poussière tombe. On peut encore lâcher la corde. Encore un coup, et ils tombent.' },
    falls: { en: 'The props fall, and the wall steps into its shoes, stone after stone, three lines long.', fr: 'Les étais tombent, et le mur enfile ses souliers, pierre après pierre, sur trois lignes.' },
    spouts: { en: 'Here and there the water jumps out of a joint: {where}.', fr: 'Par endroits, l’eau jaillit d’un joint : {where}.' },
  },
  1: {
    how: { en: 'The upper boards of this wall have doors, each cut in the shape of the animal that lives there. After a sandstorm the rooms are swept. Buckle, the apprentice, has carried all the tenants out and back again, asleep, in one day and one night. Now they snore on the sill below their doors, always in another order.', fr: 'Les panneaux du haut de ce mur ont des portes, chacune à la forme de l’animal qui l’habite. Après une tempête de sable, on balaie les chambres. Boucle, l’apprenti, a sorti tous les locataires et les a rapportés, endormis, en un jour et une nuit. Maintenant ils ronflent sur le seuil, sous leurs portes, toujours dans un autre ordre.' },
    title: { en: 'Board {n}', fr: 'Panneau {n}' },
    span: { en: 'boards {a} to {b}', fr: 'panneaux {a} à {b}' },
    at: { en: 'below board {n}', fr: 'sous le panneau {n}' },
    place: { en: 'board {n}', fr: 'au panneau {n}' },
    places: { en: 'boards {n}', fr: 'aux panneaux {n}' },
    above: { en: 'Doors', fr: 'Portes' },
    below: { en: 'Asleep below', fr: 'Endormis dessous' },
    rope: { en: 'Buckle hauls the short rope. A clapper rattles, everybody wakes up, walks home and shuts the door with their back. Six of nine boards are tight, tok. On three a door stays open, and water jumps out there. Ruler’s finger goes from the doors down to the sill.', fr: 'Boucle tire la petite corde. Une claquette retentit, tout le monde se réveille, rentre chez soi et ferme la porte avec son dos. Six panneaux sur neuf sont étanches, toc. Sur trois, une porte reste ouverte, et l’eau jaillit là. Le doigt de Réglet va des portes au seuil.' },
    fits: { en: 'This one closed like five others. For every door somebody of its shape sleeps below; the order does not matter, and the snail does no harm.', fr: 'Celui-ci s’est fermé, comme cinq autres. Pour chaque porte, quelqu’un de sa forme dort dessous ; l’ordre ne compte pas, et l’escargot ne gêne pas.' },
    task: { en: 'Buckle turns the beam, and others lie there asleep. Three of these nine boards will not close. Lay a loaf below each of the three, then haul the rope.', fr: 'Boucle tourne la poutre, et d’autres y dorment. Trois de ces neuf panneaux ne se fermeront pas. Posez un pain sous chacun des trois, puis tirez la corde.' },
    picture: { en: 'Drawing of doors and sleepers', fr: 'Dessin de portes et de dormeurs' },
    halt: { en: 'The clappers click once, and somebody turns over in their sleep. The rope can still be let go. One more pull and everybody wakes up.', fr: 'Les claquettes font un premier bruit, et quelqu’un se retourne dans son sommeil. On peut encore lâcher la corde. Encore un coup, et tout le monde se réveille.' },
    falls: { en: 'The clappers wake everybody up. They walk home, three lines of them, and shut the doors with their backs.', fr: 'Les claquettes réveillent tout le monde. Ils rentrent chez eux, sur trois lignes, et ferment les portes avec leur dos.' },
    spouts: { en: 'Here and there a door stays open and the water jumps out: {where}.', fr: 'Par endroits, une porte reste ouverte et l’eau jaillit : {where}.' },
  },
}

const LINES: readonly Text[] = [
  { en: 'the first line', fr: 'la première ligne' },
  { en: 'the second line', fr: 'la deuxième ligne' },
  { en: 'the third line', fr: 'la troisième ligne' },
]
const capital = ({ en, fr }: Text): Text => ({ en: en.charAt(0).toUpperCase() + en.slice(1), fr: fr.charAt(0).toUpperCase() + fr.slice(1) })
/** « 4, 5 et 13 » */
const listed = (list: readonly Text[]): Text => ({ en: new Intl.ListFormat('en-GB').format(list.map((x) => x.en)), fr: new Intl.ListFormat('fr').format(list.map((x) => x.fr)) })
const spanOf = (family: Family, stop: number): Text => trBoth(PARTS[family].span, { a: stop * VIEW + 1, b: (stop + 1) * VIEW })
const lineOf = (line: number): Text => LINES[line] as Text
/** What Buckle does when somebody wants to go on with clay left on the tray. */
const offers = (left: number): Text => (left === 1 ? T.offersOne : trBoth(T.offers, { n: left }))

/**
 * A stone told in words: everything above, then everything below. One list after the other and not side by side,
 * because holding one against the other is what the drawing asks for as well.
 */
function InWords({ stone, family, shift, lies }: { stone: Stone; family: Family; shift: Shift; lies: Text | null }): ReactElement {
  const say = useText()
  const row = (kinds: Stone['bed']): string => kinds.map((k) => say(shapeOf(k, family))).join(', ')
  return (
    <>
      <dl>
        <dt>{say(PARTS[family].above)}</dt>
        <dd>{row(stone.top)}</dd>
        <dt>{say(PARTS[family].below)}</dt>
        <dd>{row(stone.bed)}</dd>
      </dl>
      {stone.odd !== null && <p>{say(oddOn(stone.odd, shift))}</p>}
      {lies && <p>{say(lies)}</p>}
    </>
  )
}

/** How the wall is met, the same for every stone on the page. */
interface Look {
  family: Family
  shift: Shift
  words: boolean
}

/** One stone: what stands above, what lies below, and the loaf between. */
function Place({ look, stone, n, under, onClay, finger = false, children }: {
  look: Look
  stone: Stone
  /** Its number on the line; none where a stone is only shown. */
  n?: number
  under: boolean
  onClay?: (on: boolean) => void
  finger?: boolean
  children?: ReactNode
}): ReactElement {
  const say = useText()
  const { family, shift, words } = look
  const part = PARTS[family]
  const at = trBoth(part.at, { n: n ?? '' })
  return (
    <li className="place">
      {n !== undefined && (
        <div className="head">
          <h3>{say(part.title, { n })}</h3>
          {onClay && (
            <button type="button" className="act" onClick={() => onClay(!under)}>
              {say(under ? T.take : T.lay)}
              <span className="visually-hidden">{under ? say(T.one, { at }) : ` ${say(at)}`}</span>
            </button>
          )}
        </div>
      )}
      {words ? <InWords stone={stone} family={family} shift={shift} lies={under ? trBoth(T.lies, { at }) : null} /> : <Drawing stone={stone} family={family} shift={shift} clay={under} pointed={finger} turned={(n ?? 0) % 2 === 1} label={say(part.picture)} />}
      {children}
    </li>
  )
}

/** What Ruler's finger shows at one stone. */
function Finger({ stone, family }: { stone: Stone; family: Family }): ReactElement | null {
  const say = useText()
  const words = pointed(stone, family)
  return words && <p>{say(words)}</p>
}

/** What a hand on a loaf leads to, in words. */
function handled(family: Family, stone: number, on: boolean, done: boolean): Text {
  return done ? trBoth(on ? T.lies : T.gone, { at: trBoth(PARTS[family].at, { n: stone + 1 }) }) : T.empty
}

/** The loaves that are left, as a count and as loaves. */
function Tray({ left }: { left: number }): ReactElement {
  const say = useText()
  return (
    <p className="tray">
      {say(T.left, { n: left })}
      <span aria-hidden="true">
        {range(left).map((i) => (
          <i key={i} />
        ))}
      </span>
    </p>
  )
}

/** The short line by the road: shown once, then three goes. Ends with whether somebody knows what is asked. */
function ShortLine({ form: { lesson, family }, look, onKnown, onUp }: { form: Form; look: Look; onKnown: (ok: boolean) => void; onUp: () => void }): ReactElement {
  const say = useText()
  const part = PARTS[family]
  const none = range(SHORT).map(() => false)
  const [goes, setGoes] = useState<readonly (readonly Slip[])[]>([])
  const [phase, setPhase] = useState<'shown' | 'try' | 'poured'>('shown')
  const [under, setUnder] = useState<readonly boolean[]>(none)
  const [told, setTold] = useState<Text | null>(null)
  const heading = useHeading(`${phase}${goes.length}`)
  const go = (to: 'try' | 'poured'): void => {
    setPhase(to)
    setTold(null)
    if (to === 'try') setUnder(none)
  }

  if (phase === 'shown') {
    const side = lesson[0] ?? []
    const snail = side.find((stone) => stone.odd === 2)
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.short)}
        </h2>
        <p>{say(T.unnoted)}</p>
        <p>{say(part.how)}</p>
        <Says who={WHO.ruler}>{SAY.shy}</Says>
        <p>{say(part.rope)}</p>
        <ul className="stones wide">
          {snail && (
            <Place look={look} stone={snail} under={false}>
              <p>{say(part.fits)}</p>
            </Place>
          )}
          {shown(side).where.map((i) => side[i]).map((stone, i) => stone && (
            <Place key={i} look={look} stone={stone} under={false} finger>
              <Finger stone={stone} family={family} />
            </Place>
          ))}
        </ul>
        <p>{say(T.lays)}</p>
        <Act primary label={T.yours} onClick={() => go('try')} />
      </>
    )
  }

  const side = lesson[phase === 'try' ? goes.length + 1 : goes.length] ?? []
  const left = SHORT_LOAVES - under.filter(Boolean).length
  if (phase === 'try') {
    const lay = (stone: number, on: boolean): void => {
      const next = clay(under, stone, on, SHORT_LOAVES)
      setUnder(next)
      setTold(handled(family, stone, on, next !== under))
    }
    const haul = (): void => {
      if (left > 0) {
        setTold(offers(left))
        return
      }
      const all = [...goes, foundIn(side, under)]
      setGoes(all)
      go('poured')
      const clear = understood(all)
      if (clear !== null) onKnown(clear)
    }
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.nine)}
        </h2>
        <p>{say(part.task)}</p>
        <ul className="stones">
          {side.map((stone, i) => (
            <Place key={i} look={look} stone={stone} n={i + 1} under={under[i] ?? false} onClay={(on) => lay(i, on)} />
          ))}
        </ul>
        <Tray left={left} />
        <Live>{told}</Live>
        <Act primary label={T.shortHaul} onClick={haul} />
      </>
    )
  }

  const open = spouts(side, under)
  const clear = understood(goes)
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.water)}
      </h2>
      <p>{say(open.length === 0 ? T.bowl : trBoth(T.jumps, { where: listed(open.map((i) => trBoth(part.at, { n: i + 1 }))) }))}</p>
      {open.length > 0 && (
        <ul className="stones">
          {open.map((i) => {
            const stone = side[i]
            return stone && (
              <Place key={i} look={look} stone={stone} n={i + 1} under={false} finger>
                <Finger stone={stone} family={family} />
              </Place>
            )
          })}
        </ul>
      )}
      {clear !== null && open.length > 0 && <p>{say(T.together)}</p>}
      {clear === null ? <Act primary label={T.turn} onClick={() => go('try')} /> : <Act primary label={T.up} onClick={onUp} />}
    </>
  )
}

/** Three joints from far away, with whatever clay lies in them. */
function Joints({ under }: { under: readonly boolean[] }): ReactElement[] {
  return under.map((on, i) => <span key={i} data-clay={on} />)
}

/** The wall as far as somebody has come: where the loaves lie, and a way along the line they stand on. Other lines are up or down the stairs. */
function Overview({ family, state, far, at, onGo }: { family: Family; state: State; far: number; at: number; onGo: (stop: number) => void }): ReactElement {
  const say = useText()
  return (
    <section className="overview">
      <h3>{say(T.over)}</h3>
      {[...state.loaf.entries()].reverse().map(([line, under]) => {
        if (far < line * STOPS) return null
        const name = capital(lineOf(line))
        const stops = range(STOPS).map((i) => ({ stop: line * STOPS + i, span: spanOf(family, i), three: under.slice(i * VIEW, (i + 1) * VIEW) }))
        const here = Math.floor(at / STOPS) === line
        return (
          <div key={line} role={here ? 'group' : undefined} aria-label={here ? say(name) : undefined}>
            <span aria-hidden={here}>{say(name)}</span>
            {stops.map(({ stop, span, three }) =>
              here ? (
                <button key={stop} type="button" disabled={stop > far} aria-current={stop === at ? 'location' : undefined} aria-label={say(T.stop, { span: capital(span), n: three.filter(Boolean).length })} onClick={() => onGo(stop)}>
                  <Joints under={three} />
                </button>
              ) : (
                <span key={stop} aria-hidden="true">
                  <Joints under={three} />
                </span>
              ),
            )}
            {!here && <span className="visually-hidden">{say(T.left, { n: LOAVES - laid(state, line) })}</span>}
          </div>
        )
      })}
    </section>
  )
}

/** What Buckle and the light tell at the beginning of a line. */
function Beginning({ line, shift, known }: { line: number; shift: Shift; known: boolean }): ReactElement {
  const say = useText()
  return (
    <>
      {line === 0 && !known && <Says who={WHO.ruler}>{SAY.rail}</Says>}
      <p>
        {line === 0 && `${say(T.noted)} `}
        {say(T[shift])} {say(line === 0 ? T.tray : T.fresh)}
      </p>
      {line < 2 && <Says who={WHO.buckle}>{line === 0 ? SAY.five : SAY.tree}</Says>}
    </>
  )
}

/** The soup, and the rope that lets the wall down. Buckle climbs no stairs with a loaf left, so nobody comes here with one missing. */
function Platform({ family, soup, act, heading, onDown }: { family: Family; soup: number | null; act: (a: Action) => State; heading: RefObject<HTMLHeadingElement | null>; onDown: () => void }): ReactElement {
  const say = useText()
  const [taut, setTaut] = useState(false)
  const [told, setTold] = useState<Text | null>(null)
  const haul = (): void => {
    if (taut) act({ do: 'close' })
    else setTold(PARTS[family].halt)
    setTaut(true)
  }
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.top)}
      </h2>
      <p>{say(T.wind)}</p>
      <Says who={WHO.needle}>{SAY.soup}</Says>
      {soup === null ? (
        SOUP.map((x, gets) => <Act key={gets} label={trBoth(T.into, { x })} onClick={() => act({ do: 'soup', gets })} />)
      ) : (
        <p>{say(T.stirred, { x: SOUP[soup] ?? '' })}</p>
      )}
      <Says who={WHO.ruler}>{SAY.proper}</Says>
      <Live>{told}</Live>
      <Act primary label={taut ? T.more : T.haul} onClick={haul} />
      {taut ? (
        <Act
          label={T.release}
          onClick={() => {
            setTaut(false)
            setTold(null)
          }}
        />
      ) : (
        <Act label={T.down} onClick={onDown} />
      )}
    </>
  )
}

/** The wall is down. Everything that follows is told in one tone. */
function Water({ form, state, heading }: { form: Form; state: State; heading: RefObject<HTMLHeadingElement | null> }): ReactElement {
  const say = useText()
  const open = openJoints(form, state)
  const { place, places, falls, spouts: jumps } = PARTS[form.family]
  const where = open.flatMap((stones, line) => {
    const n = listed(stones.map((i) => same(`${i + 1}`)))
    return stones.length > 0 ? [trBoth(T.spout, { line: lineOf(line), places: trBoth(stones.length > 1 ? places : place, { n }) })] : []
  })
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.water)}
      </h2>
      <p>
        {say(falls)} {say(T.comes)}
      </p>
      <Aqueduct loaves={state.loaf} open={open} />
      <p>
        {where.length > 0 && `${say(jumps, { where: { en: where.map((x) => x.en).join(', '), fr: where.map((x) => x.fr).join(' ; ') } })} `}
        {say(where.length > 0 ? T.seals : T.feels)}
      </p>
      <Says who={WHO.needle}>{SAY.joints}</Says>
      <p>{say(T.jars)}</p>
      <Says who={WHO.lid}>{SAY.counted}</Says>
    </>
  )
}

/** The wall as a page: three stones at a time, and as much time as one likes. */
export function Plain({ form, state, act, known, proven }: PlainProps<Form, State, Action>): ReactElement {
  const say = useText()
  const { family, lines } = form
  const [words, setWords] = useState(false)
  /** Where somebody stands, counted in stops along all three lines; the platform comes after the last. */
  const [at, setAt] = useState(known ? 0 : -1)
  const [far, setFar] = useState(0)
  const [told, setTold] = useState<Text | null>(null)
  const heading = useHeading(state.closed ? 'water' : at)
  const top = lines.length * STOPS
  const line = Math.floor(at / STOPS)
  const stop = at % STOPS
  const here = lines[line]

  useEffect(() => {
    if (words && here && !state.closed && !state.words[line]) act({ do: 'words', line })
  }, [words, here, line, state, act])

  const go = (to: number): void => {
    setAt(to)
    setFar(Math.max(far, to))
    setTold(null)
  }
  const walkOn = (): void => {
    let now = state
    for (const i of range(VIEW)) now = act({ do: 'pass', line, stone: stop * VIEW + i })
    const left = LOAVES - laid(now, line)
    if (stop === STOPS - 1 && left > 0) setTold(offers(left))
    else go(at + 1)
  }
  const lay = (stone: number, on: boolean): void => {
    const next = act({ do: 'loaf', line, stone, on })
    setTold(handled(family, stone, on, next !== state))
  }

  if (state.closed) return <Water form={form} state={state} heading={heading} />
  const look: Look = { family, shift: here?.kind ?? 'day', words }
  return (
    <>
      {at < top && (
        <>
          <Pills legend={T.see} options={[{ value: 'drawn', label: T.drawn }, { value: 'words', label: T.words }]} value={words ? 'words' : 'drawn'} onChange={(v) => setWords(v === 'words')} />
          {(at < 0 || (known && far === 0)) && <p>{say(T.either)}</p>}
        </>
      )}
      {at < 0 && <ShortLine form={form} look={look} onKnown={proven} onUp={() => go(0)} />}
      {here && (
        <>
          <h2 ref={heading} tabIndex={-1}>
            {say(T.here, { line: capital(lineOf(line)), span: spanOf(family, stop) })}
          </h2>
          {stop === 0 && <Beginning line={line} shift={here.kind} known={known} />}
          <ul className="stones">
            {here.stones.slice(stop * VIEW, (stop + 1) * VIEW).map((stone, i) => {
              const j = stop * VIEW + i
              return <Place key={j} look={look} stone={stone} n={j + 1} under={state.loaf[line]?.[j] ?? false} onClay={(on) => lay(j, on)} />
            })}
          </ul>
          <Tray left={LOAVES - laid(state, line)} />
          <Live>{told}</Live>
          <Act primary label={stop < STOPS - 1 ? T.on : line < lines.length - 1 ? T.next : T.platform} onClick={walkOn} />
          {at > 0 && <Act label={stop > 0 ? T.back : T.down} onClick={() => go(at - 1)} />}
        </>
      )}
      {at === top && <Platform family={family} soup={state.soup} act={act} heading={heading} onDown={() => go(at - 1)} />}
      {at >= 0 && (
        <>
          <Overview family={family} state={state} far={far} at={at} onGo={go} />
          <details>
            <summary>{say(T.recall)}</summary>
            <p>{say(RULE[family] ?? T.recall)}</p>
          </details>
        </>
      )}
    </>
  )
}
