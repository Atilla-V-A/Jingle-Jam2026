import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Cockpit } from './cockpit/Cockpit'
import { Celebration } from './components/Celebration'
import { StoryIntro } from './components/StoryIntro'
import { EarthReveal } from './components/EarthProgress'
import { GameOver } from './components/GameOver'
import { MinigameModal } from './minigames/MinigameModal'
import { CrewLayer } from './crew/CrewLayer'
import { pickBot } from './sim/planner'
import { goTo, useNav, viewForLocation } from './nav'
import { jobsDone } from './sim/engine'
import { bestPlan } from './nova/advisor'
import { roomById } from './rooms'
import { DoorTransition, Toast } from './station/DoorTransition'
import { RoomPage } from './station/RoomPage'
import { useMission } from './store/useMission'

/** Keeps the page in step with where ELF-1 is (e.g. after Undo or Reset), except mid-door. */
function useFollowLocation() {
  const location = useMission((st) => st.state.location)
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  const door = useNav((n) => n.door)
  useEffect(() => {
    if (door) return
    // the deck is a free visit from anywhere (see goTo), so it does not follow ELF-1
    if (room !== 'observe' && roomById(room)?.location !== location) setRoom(viewForLocation(location))
  }, [location, room, door, setRoom])
}

/**
 * Every job done: after the last win (and the look at Earth), the deck comes first, before the console:
 * the red arrows point at it, and the game takes you there.
 * The trip is free by then (see travelMinutes). The cockpit, for separation, is one door away.
 */
function useAutoDeck() {
  const done = useMission((st) => jobsDone(st.state) && !st.state.mission.departed)
  const was = useRef(done)
  useEffect(() => {
    const fresh = done && !was.current
    was.current = done
    if (!fresh) return
    const t = setTimeout(() => {
      const m = useMission.getState()
      if (m.room === 'observe' || m.state.mission.departed || m.deckAfterJobs) return
      m.novaSay(
        "That's every job done! Before we separate, come to the observation deck: the trip is free now. Take one last look outside, then the console next door is all that's left.",
        'launch',
      )
      goTo('observe')
    }, 4600)
    return () => clearTimeout(t)
  }, [done])
}

/** Deep link for demos: ?room=power moves ELF-1 there at start (the trip costs sim time); ?room=launch opens the console. */
function useDeepLink() {
  // Dev only: ?win=1 plays the best route and separates, to preview the ending. It waits for one click first, because
  // browsers only allow the finale's sound after the page was clicked; ?win=auto starts at once (silent, for screenshots); ?win=jobs does every job but does not separate.
  useEffect(() => {
    const win = import.meta.env.DEV ? new URLSearchParams(location.search).get('win') : null
    if (win === null) return
    const go = () => {
      for (const st of bestPlan(useMission.getState().state).plan.steps) {
        if ('travelTo' in st) useMission.getState().travel(st.travelTo)
        else useMission.getState().run(st.botId, st.actionId)
      }
      if (win !== 'jobs') useMission.getState().depart()
    }
    if (win === 'auto' || win === 'jobs') return go()
    window.addEventListener('pointerdown', go, { once: true })
    return () => window.removeEventListener('pointerdown', go)
  }, [])
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('room')
    const meta = id ? roomById(id) : undefined
    if (!meta) return
    const m = useMission.getState()
    if (meta.id !== 'observe' && meta.location !== m.state.location) m.travel(meta.location)
    m.setRoom(meta.id)
  }, [])
}

/** Dev only: ?doorpreview holds the door transition closed, for styling it. */
function useDoorPreview() {
  useEffect(() => {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('doorpreview'))
      useNav.setState({ door: { phase: 'closing', label: 'Power Core', minutes: 10, preview: true } })
  }, [])
}

/** Dev only: ?game=power_fix opens that task's mini-game straight away, for styling it. */
function useGamePreview() {
  const [id, setId] = useState(() => (import.meta.env.DEV ? new URLSearchParams(window.location.search).get('game') : null))
  if (!id) return null
  const s = useMission.getState().state
  return <MinigameModal botId={pickBot(s, id)} actionId={id} onClose={() => setId(null)} />
}

export default function App() {
  useDoorPreview()
  const gamePreview = useGamePreview()
  useDeepLink()
  useFollowLocation()
  useAutoDeck()
  const room = useMission((st) => st.room)
  const departed = useMission((st) => st.state.mission.departed)
  const storySeen = useMission((st) => st.storySeen)
  const deepLinked = new URLSearchParams(window.location.search).has('room') || new URLSearchParams(window.location.search).has('game')
  // The observation deck sits next to the cockpit (no corridor) but is its own page.
  const cockpit = roomById(room)?.location === 'hab' && room !== 'observe'

  return (
    <>
      {cockpit ? <Cockpit /> : <RoomPage roomId={room} />}
      <DoorTransition />
      <CrewLayer />
      <EarthReveal />
      <GameOver />
      {!storySeen && !deepLinked && <StoryIntro />}
      {gamePreview}
      <Toast />

      {departed && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="holo-scroll fixed inset-0 z-40 overflow-y-auto bg-void/70 p-6 backdrop-blur-sm"
        >
          <div className="mx-auto max-w-5xl">
            <Celebration />
          </div>
        </motion.div>
      )}

      <div className="rotate-hint fixed inset-0 z-50 hidden place-items-center bg-void/95 p-8 text-center text-frost">
        <div>
          <div className="text-5xl">📱↻</div>
          <p className="mt-4 text-lg font-semibold">Rotate your device to landscape</p>
          <p className="mt-1 text-sm text-frost/60">Aurora-26 looks best on a wide screen.</p>
        </div>
      </div>
    </>
  )
}
