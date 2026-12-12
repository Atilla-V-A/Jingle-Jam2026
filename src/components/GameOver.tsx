import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { bestPlan } from '../nova/advisor'
import { checkLaunch } from '../sim/engine'
import type { SimState } from '../sim/types'
import { useMission } from '../store/useMission'
import { MissionReplay } from './MissionReplay'
import { NovaAvatar } from './NovaChat'

/**
 * Lost: no route from here can still get the crew home (the exact planner says so: oxygen, energy,
 * time, batteries or parts are gone). Then the screen goes dark and Miku says so. Undo or start over.
 */
export function missionLost(s: SimState): boolean {
  return !s.mission.departed && !bestPlan(s).launchReady
}

/** What ran out, in words, from the best route's end state. */
export function lostReasons(s: SimState): { headline: string; items: string[] } {
  const final = bestPlan(s).plan.final
  const failed = checkLaunch(final).items.filter((i) => !i.ok)
  const ids = failed.map((i) => i.id)
  const headline = ids.includes('oxygen')
    ? 'There is not enough oxygen left to get everyone home.'
    : ids.includes('energy')
      ? 'The station does not have enough energy left for the last repairs.'
      : ids.includes('time') || final.mission.elapsed_min >= final.mission.departure_deadline_min - 10
        ? 'There is no time left before the 06:00 deadline.'
        : 'The bots are out of battery or the spare parts are gone.'
  // where ELF-1 happens to stand at the end of a failed plan is a symptom, not a cause: leave it out
  const shown = failed.filter((i) => i.id !== 'location')
  return { headline, items: shown.slice(0, 4).map((i) => `${i.label}: ${i.detail}`) }
}

const LINES = ["You couldn't make it...", "I'm so sorry. The crew won't be home for Christmas."]

export function GameOver() {
  const lost = useMission((st) => missionLost(st.state))
  const s = useMission((st) => st.state)
  const canUndo = useMission((st) => st.history.length > 0)
  const undo = useMission((st) => st.undo)
  const reset = useMission((st) => st.reset)
  const [show, setShow] = useState(false)
  const [typed, setTyped] = useState(0)

  // Dev only: ?lost=1 wanders the corridors until the mission is lost, to preview this screen.
  useEffect(() => {
    if (!import.meta.env.DEV || !new URLSearchParams(location.search).has('lost')) return
    const m = useMission.getState()
    for (let n = 0; n < 40 && !missionLost(useMission.getState().state); n++) m.travel(n % 2 ? 'hab' : 'power')
  }, [])

  // let the last move's animation finish, then go dark
  useEffect(() => {
    if (!lost) {
      setShow(false)
      setTyped(0)
      return
    }
    const t = setTimeout(() => setShow(true), 1400)
    return () => clearTimeout(t)
  }, [lost])

  // Miku's words, typed out after the fade
  const text = LINES.join('\n')
  useEffect(() => {
    if (!show || typed >= text.length) return
    const t = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 1800 : 38)
    return () => clearTimeout(t)
  }, [show, typed, text.length])

  if (!show) return null
  const why = lostReasons(s)
  const doneTyping = typed >= text.length

  return (
    <motion.div
      role="alertdialog"
      aria-label="Game over"
      aria-describedby="gameover-why"
      className="holo-scroll fixed inset-0 z-[70] flex justify-center overflow-y-auto bg-black p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.8, ease: 'easeIn' }}
    >
      <div className="my-auto flex w-full max-w-2xl flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.4, duration: 0.8 }}
          className="grayscale-[0.6]"
        >
          <NovaAvatar size={96} />
        </motion.div>
        <p className="mt-6 min-h-[64px] whitespace-pre-line text-[22px] font-semibold leading-snug text-frost" aria-live="polite">
          {text.slice(0, typed)}
          {!doneTyping && <span className="animate-pulse">▍</span>}
        </p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: doneTyping ? 1 : 0 }} transition={{ duration: 0.8 }} className="mt-4">
          <p id="gameover-why" className="text-[15px] text-holly/90">
            {why.headline}
          </p>
          {why.items.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-[13px] text-frost/55">
              {why.items.map((i) => (
                <li key={i}>✗ {i}</li>
              ))}
            </ul>
          )}
          <div className="mt-6 text-[40px] font-black tracking-[0.3em] text-holly drop-shadow-[0_0_18px_rgba(255,77,109,0.55)]">GAME OVER</div>
          {/* how the run went, fast */}
          <div className="mt-5">{doneTyping && <MissionReplay />}</div>
          <div className="mt-6 flex justify-center gap-3">
            {canUndo && (
              <button
                onClick={undo}
                className="rounded-xl border border-white/30 px-5 py-2 text-[14px] font-bold text-frost/85 hover:border-ice hover:text-ice"
              >
                ↶ Undo last move
              </button>
            )}
            <button onClick={reset} autoFocus className="rounded-xl border-2 border-ice bg-ice/15 px-6 py-2 text-[14px] font-bold text-ice hover:bg-ice/25">
              ⟲ Try again
            </button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
