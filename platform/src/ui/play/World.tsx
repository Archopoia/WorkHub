import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import type { Actor } from '@/game/Actor'
import { isSceneLeft } from '@/game/Clockwork'
import { setHud } from '@/game/hud'
import { SoundBoard } from '@/game/SoundBoard'
import { lang, trBoth, type Text } from '@/i18n/text'
import { newJourney } from '@/journey/journey'
import { mayApply } from '@/journey/ledger'
import { noticeFor } from '@/journey/notice'
import { Refusal } from '@/journey/refusal'
import { FIRST_OUTFIT, outfitLook } from '@/journey/wardrobe'
import { theirs } from '@/journey/words'
import { atlasFor, chart } from '@/realm/chart'
import { tellOffer } from '@/realm/company/hiring'
import { headOf } from '@/realm/hub/Hub'
import { Quest } from '@/realm/Quest'
import { Realm } from '@/realm/Realm'
import { boardStore } from '@/store/board'
import { journeyStore } from '@/store/journey'
import { mailbox } from '@/store/mailbox'
import { sendApplication, startApplication, takeBack } from '@/store/post'
import { sought } from '@/store/sought'
import { station } from '@/stations'
import { isBuilt } from '@/stations/common'
import { useShared } from '@/ui/player/useShared'
import { atmosphereOf } from '@/world/atmosphere'
import { bakeWorld, type BakedWorld } from '@/world/bake'
import { LAND } from '@/world/land'
import { go, href } from '../kit/address'
import { useStill } from './hooks'
import { Lost, type Loss } from './Lost'
import { PausePage } from './Pause'
import { PlayHud } from './PlayHud'
import { SelfSheet } from './SelfSheet'
import { Waiting } from './Waiting'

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

/**
 * Takes back applications whose road still leads to a place that has no landscape: they were begun
 * when such places were offered, and nobody could ever finish them. What was done stays the
 * person's own, and they may begin again for the same job.
 */
async function endBroken(): Promise<void> {
  const broken = (journeyStore.getState().journey?.candidacies ?? []).filter(
    ({ sentOn, state, visits, job }) => sentOn === null && state !== 'withdrawn' && job.quest.stops.some((stop, i) => visits[i] === null && !isBuilt(station(stop.station))),
  )
  for (const { id } of broken) await takeBack(id)
}

/** The world while it is open. */
interface Opened {
  realm: Realm
  quest: Quest | null
}

const GOAL: Text = { en: 'Talk to somebody who offers work: {title}', fr: 'Parlez à quelqu’un qui propose du travail : {title}' }
const EMPTY: Text = { en: 'Nobody is looking for people today. The desert is yours.', fr: 'Personne ne cherche quelqu’un aujourd’hui. Le désert est à vous.' }

/** Puts somebody without a road in front of the first who offers work: the one they came for by a link, or the newest. */
function welcome({ game, chart: { roads }, nearby }: Realm): void {
  const open = roads.filter((r) => r.open && !r.candidacy)
  const first = open.find((r) => r.job.id === sought.get()) ?? open.toSorted((a, b) => b.job.publishedOn.localeCompare(a.job.publishedOn))[0]
  if (first) {
    const [from, to] = [headOf(first, 18), headOf(first)]
    game.arrive(from.x, from.z, Math.atan2(to.x - from.x, -(to.z - from.z)))
    game.goal = { says: trBoth(GOAL, { title: theirs(first.job.title) }), at: () => new THREE.Vector3(to.x, game.world.heightAt(to.x, to.z) + 2, to.z) }
  } else {
    game.arrive(0, 24, 0)
    game.goal = { says: EMPTY, at: null }
  }
  nearby.settle()
}

/**
 * '/play': the world. This is the only page of the platform that brings three.js along. It reads
 * what the visitor has applied for and which jobs are open, makes the land that belongs to that,
 * and carries on the road of the newest application where it was left.
 */
export default function World(): React.ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [progress, setProgress] = useState(0)
  const [opened, setOpened] = useState<Opened | null>(null)
  const [loss, setLoss] = useState<Loss | null>(() => (canDraw() ? null : 'none'))
  const [paused, setPaused] = useState(false)
  const [round, setRound] = useState(0)
  /** The person looks at their own skills: at the pool, from the pause page, and once a quest is over. */
  const [mirror, setMirror] = useState(false)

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
      await endBroken()
      if (left) return
      const candidacies = journeyStore.getState().journey?.candidacies ?? []
      const { open } = boardStore.getState()
      const sound = new SoundBoard()
      void sound.prepare()
      const realm = new Realm({
        canvas: place, baked, sound, chart: chart(candidacies, open, atlasFor(candidacies, open)), look: { figure: outfitLook(journeyStore.getState().journey?.outfit ?? FIRST_OUTFIT), mount: FIRST_MOUNT },
        sought: sought.get(),
        onJob: (id, who) => void offered(id, who),
        onPool: () => setMirror(true),
      })
      const { game } = realm
      /** Somebody tells of their job; whoever takes it finds the land drawn anew, with their road in it. */
      const offered = async (id: string, who: Actor): Promise<void> => {
        const offer = open.find((o) => o.job.id === id)
        if (!offer || game.talk.open) return
        const { journey } = journeyStore.getState()
        const now = new Date().toISOString()
        try {
          const outlook = mayApply(journey ?? newJourney(now), offer.job, now)
          if (!outlook.open) return await game.talk.say(who, outlook.says)
          const name = await tellOffer(game.talk, who, offer, { name: journey?.candidacies.at(-1)?.person.name ?? '', linked: offer.job.id === sought.get() })
          if (name === null) return
          const { edition } = noticeFor(offer.house, offer.job)
          await startApplication(offer, { edition, on: new Date().toISOString(), lang: lang() }, name)
          if (!left) setRound((n) => n + 1)
        } catch (e) {
          if (e instanceof Refusal) await game.talk.say(who, e.text).catch(() => {})
          else if (!isSceneLeft(e)) throw e
        }
      }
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
            send: async (application) => (await sendApplication(application)).say,
            onSent: () => {
              if (left) return
              setMirror(true)
              setRound((n) => n + 1)
            },
          },
        )
      fit()
      if (world.quest) await world.quest.open()
      else {
        game.setAir(atmosphereOf('noon', null), 0)
        welcome(realm)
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

  const application = opened?.realm.chart.travelled?.candidacy?.id
  useShared(application ?? null)
  const pages = (): void => go(application ? href('/apply/:application', { application }) : href('/jobs'))
  return (
    <div className="play">
      <canvas ref={canvas} key={round} tabIndex={0} />
      {opened && !loss && <Over key={`over-${round}`} opened={opened} paused={paused} mirror={mirror} onMirror={setMirror} onPause={setPaused} onPages={pages} onLeave={() => go(application ? href('/apply/:application', { application }) : href('/'))} hasPages={application !== undefined} />}
      {!opened && !loss && <Waiting progress={progress} />}
      {loss && (
        <Lost
          loss={loss}
          onRetry={() => {
            setPaused(false)
            setLoss(canDraw() ? null : 'none')
            setRound((n) => n + 1)
          }}
          onPlain={pages}
        />
      )}
    </div>
  )
}

/** What is drawn while somebody plays, and the pause page while the world stands still. */
function Over({ opened: { realm, quest }, paused, mirror, onMirror, onPause, onPages, onLeave, hasPages }: { opened: Opened; paused: boolean; mirror: boolean; onMirror(on: boolean): void; onPause(on: boolean): void; onPages(): void; onLeave(): void; hasPages: boolean }): React.ReactElement {
  const { game, chart } = realm
  useStill(game, paused || mirror)
  const runner = quest?.playing ? quest.runner : null
  const { travelled } = chart
  return (
    <>
      <PlayHud game={game} chart={chart} onPause={() => !mirror && onPause(true)} />
      {mirror && <SelfSheet onClose={() => onMirror(false)} />}
      {paused && !mirror && (
        <PausePage
          station={runner?.station ?? null}
          family={runner?.deal.family ?? 0}
          counted={runner?.noting === true && quest?.terms?.counts === true}
          notice={travelled && noticeFor(travelled.house, travelled.job)}
          onResume={() => onPause(false)}
          onPlain={hasPages ? onPages : null}
          onLeave={onLeave}
          onMirror={() => {
            onPause(false)
            onMirror(true)
          }}
        />
      )}
    </>
  )
}
