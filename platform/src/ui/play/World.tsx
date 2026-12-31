import { useEffect, useRef, useState } from 'react'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { setHud } from '@/game/hud'
import { untouched } from '@/game/settings'
import { SoundBoard } from '@/game/SoundBoard'
import type { Text } from '@/i18n/text'
import type { Reusable } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { FIRST_OUTFIT, outfitLook } from '@/journey/wardrobe'
import { atlasFor, chart } from '@/realm/chart'
import type { StationRecord } from '@/game/StageRunner'
import { Quest, type OnPaper } from '@/realm/Quest'
import { Realm } from '@/realm/Realm'
import type { Reading } from '@/science/evidence'
import { station } from '@/stations'
import { boardStore } from '@/store/board'
import { journeyStore } from '@/store/journey'
import { mailbox } from '@/store/mailbox'
import { atmosphereOf } from '@/world/atmosphere'
import { bakeWorld, type BakedWorld } from '@/world/bake'
import { LAND } from '@/world/land'
import { go, href } from '../kit/address'
import { Button } from '../kit/Button'
import { Dialog } from '../kit/Dialog'
import { useWords } from '../kit/words'
import { PlainVisit } from '../plain/PlainVisit'
import { Beginning } from './Beginning'
import { useStill } from './hooks'
import { Lost, type Loss } from './Lost'
import { PausePage } from './Pause'
import { PlayHud } from './PlayHud'
import { useShared } from '@/ui/player/useShared'
import { Waiting } from './Waiting'

const GATE = {
  title: { en: 'You have been here before', fr: 'Vous connaissez déjà ce lieu' },
  open: { en: 'Open the gate', fr: 'Ouvrir la vanne' },
  play: { en: 'Leave it closed and play', fr: 'La laisser fermée et jouer' },
} satisfies Record<string, Text>

/** The bare land, which is the same for everybody and every visit; it is made once for as long as the page is open. */
let land: { done: number; heard: Set<(done: number) => void>; baked: Promise<BakedWorld> } | null = null

function bakeOnce(heard: (done: number) => void): { baked: Promise<BakedWorld>; leave(): void } {
  if (!land) {
    const ears = new Set<(done: number) => void>()
    // The first report can come before bakeWorld has returned.
    let far = 0
    const baked = bakeWorld(LAND, (done) => {
      far = done
      if (land) land.done = done
      for (const ear of ears) ear(done)
    })
    land = { done: far, heard: ears, baked }
  }
  const { heard: ears, baked, done } = land
  ears.add(heard)
  heard(done)
  return { baked, leave: () => ears.delete(heard) }
}

const canDraw = (): boolean => document.createElement('canvas').getContext('webgl2') !== null

/** The world while it is open. */
interface Opened {
  realm: Realm
  quest: Quest | null
}

/** What lies over the world. */
type Cover = { kind: 'pause' } | { kind: 'gate'; offer: Reusable; answer(open: boolean): void } | { kind: 'paper'; place: OnPaper; answer(record: StationRecord, reading: Reading): void }

/**
 * '/play': the world. This is the only page of the platform that brings three.js along. It reads
 * what the visitor has applied for and which jobs are open, makes the land that belongs to that,
 * and carries on the road of the newest application where it was left.
 */
export default function World(): React.ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [asked, setAsked] = useState(() => !untouched())
  const [progress, setProgress] = useState(0)
  const [opened, setOpened] = useState<Opened | null>(null)
  const [loss, setLoss] = useState<Loss | null>(() => (canDraw() ? null : 'none'))
  const [cover, setCover] = useState<Cover | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (loss) return
    const place = canvas.current
    if (!place) return
    let left = false
    let world: Opened | null = null
    const baking = bakeOnce((done) => {
      if (!left) setProgress(done * 0.9)
    })
    const fit = (): void => world?.realm.game.resize(window.innerWidth, window.innerHeight)
    void (async () => {
      const [baked] = await Promise.all([baking.baked, journeyStore.load(), boardStore.load()])
      if (left) return
      const candidacies = journeyStore.getState().journey?.candidacies ?? []
      const { open } = boardStore.getState()
      const sound = new SoundBoard()
      void sound.prepare()
      const realm = new Realm({
        canvas: place, baked, sound, chart: chart(candidacies, open, atlasFor(candidacies, open)), look: { figure: outfitLook(journeyStore.getState().journey?.outfit ?? FIRST_OUTFIT), mount: FIRST_MOUNT },
        onJob: (id) => go(href('/job/:id', { id })),
      })
      const { game } = realm
      world = { realm, quest: null }
      game.onLost = (gone) => {
        if (gone && !left) setLoss('gone')
      }
      if (realm.chart.travelled)
        world.quest = new Quest(
          realm,
          {
            journey: () => journeyStore.getState().journey ?? newJourney(new Date().toISOString()),
            change: (step) => journeyStore.change(step),
            watch: (candidacy, leg, actions) => mailbox.watch(candidacy, leg, actions),
            now: () => new Date().toISOString(),
          },
          {
            onGate: (offer) =>
              new Promise((resolve) => {
                setCover({
                  kind: 'gate', offer,
                  answer: (yes) => {
                    setCover(null)
                    resolve(yes)
                  },
                })
              }),
            onPaper: (paper) =>
              new Promise((resolve) => {
                setCover({
                  kind: 'paper', place: paper,
                  answer: (record, reading) => {
                    setCover(null)
                    resolve({ record, reading })
                  },
                })
              }),
            onHome: (application) => go(href('/apply/:application', { application })),
          },
        )
      fit()
      if (world.quest) await world.quest.open()
      else {
        game.setAir(atmosphereOf('noon', null), 0)
        game.arrive(0, 24, 0)
        realm.nearby.settle()
      }
      if (left) return
      setProgress(1)
      setHud({ mode: 'play' })
      setOpened(world)
      game.start()
      void world.quest?.run()
    })()
    window.addEventListener('resize', fit)
    return () => {
      left = true
      baking.leave()
      window.removeEventListener('resize', fit)
      world?.quest?.dispose()
      world?.realm.dispose()
      setHud({ mode: 'title' })
      setOpened(null)
    }
  }, [loss, round])

  // Until the first questions are answered nobody is at the controls, and nothing may happen without them.
  useEffect(() => {
    if (opened && !asked) opened.realm.game.paused = true
  }, [opened, asked])

  const application = opened?.realm.chart.travelled?.candidacy?.id
  useShared(application ?? null)
  const pages = (): void => go(application ? href('/apply/:application', { application }) : href('/jobs'))
  return (
    <div className="play">
      <canvas ref={canvas} key={round} tabIndex={0} />
      {opened && asked && !loss && <Over opened={opened} cover={cover} onCover={setCover} onPages={pages} onLeave={() => go(application ? href('/apply/:application', { application }) : href('/'))} hasPages={application !== undefined} />}
      {!asked && !loss && <Beginning onReady={() => setAsked(true)} onPlain={pages} />}
      {asked && !opened && !loss && <Waiting progress={progress} />}
      {loss && (
        <Lost
          loss={loss}
          onRetry={() => {
            setCover(null)
            setLoss(canDraw() ? null : 'none')
            setRound((n) => n + 1)
          }}
          onPlain={pages}
        />
      )}
    </div>
  )
}

/** The little that is drawn while somebody plays, and the page that lies over the world when it stands still. */
function Over({ opened: { realm, quest }, cover, onCover, onPages, onLeave, hasPages }: { opened: Opened; cover: Cover | null; onCover(cover: Cover | null): void; onPages(): void; onLeave(): void; hasPages: boolean }): React.ReactElement {
  const words = useWords()
  const { game } = realm
  useStill(game, cover !== null)
  const runner = quest?.playing ? quest.runner : null
  return (
    <>
      {cover?.kind !== 'paper' && <PlayHud anchors={game.anchors} input={game.input} onPause={() => onCover({ kind: 'pause' })} />}
      {cover?.kind === 'paper' && (
        <div className="play-paper">
          <PlainVisit station={station(cover.place.station)} deal={cover.place.leg.deal} tale={cover.place.tale} familiar={cover.place.terms.familiar} counts={cover.place.terms.counts} known={cover.place.terms.known} watch={cover.place.watch} onDone={cover.answer} />
        </div>
      )}
      {cover?.kind === 'pause' && (
        <PausePage station={runner?.station ?? null} family={runner?.deal.family ?? 0} counted={runner?.noting === true && quest?.terms?.counts === true} onResume={() => onCover(null)} onPlain={hasPages ? onPages : null} onLeave={onLeave} />
      )}
      {cover?.kind === 'gate' && (
        <Dialog title={GATE.title} back={GATE.play} onClose={() => cover.answer(false)} main={<Button main label={GATE.open} onClick={() => cover.answer(true)} />}>
          <p>{words(cover.offer.says)}</p>
        </Dialog>
      )}
    </>
  )
}
