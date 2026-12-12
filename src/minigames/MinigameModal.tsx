import { motion } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BOT_STYLE, NOVA_STYLE } from '../rooms'
import { getAction, getBot, getPartName } from '../sim/engine'
import { useMission } from '../store/useMission'
import { AlarmMatch } from './AlarmMatch'
import { CalibrateDial } from './CalibrateDial'
import { Checklist } from './Checklist'
import { LightPattern } from './LightPattern'
import { NeedleTiming } from './NeedleTiming'
import { PartSwap } from './PartSwap'
import { ScanSweep } from './ScanSweep'
import { WireConnect } from './WireConnect'
import { Device } from './kit'

/**
 * Which mini-game each task uses. Edit freely: any component with an onDone() works.
 * Tasks not listed fall back to PartSwap.
 */
const GAMES: Record<string, (done: () => void, part: string) => React.ReactNode> = {
  diagnose: (done) => <AlarmMatch onDone={done} />,
  scan: (done) => <ScanSweep onDone={done} />,
  power_fix: (done) => <WireConnect onDone={done} title="New fuse is in. Reconnect the power bus." />,
  life_fast: (done, part) => <PartSwap onDone={done} part={part} />,
  life_eco: (done, part) => <PartSwap onDone={done} part={part} />,
  attitude_fix: (done) => <LightPattern onDone={done} />,
  calibrate: (done) => <CalibrateDial onDone={done} />,
  dock_fix: (done) => <NeedleTiming onDone={done} />,
  verify: (done) => <Checklist onDone={done} />,
  comms_fix: (done) => <WireConnect onDone={done} title="Patch the new data cable into the antenna." />,
}

/** One line that says exactly what to do, shown above every game. */
export const GOALS: Record<string, string> = {
  diagnose: 'Tap the root-cause alarm, then the others in a working repair order.',
  scan: 'Find the 2 bad bays: one has low volts, one runs hot (over 60 °C).',
  power_fix: 'Drag each cable to the socket with its symbol in the KEY.',
  comms_fix: 'Drag each cable to the socket with its symbol in the KEY.',
  life_fast: 'Unbolt 4 bolts → pull the old filter → drag in the new one → tighten 1-2-3-4.',
  life_eco: 'Unbolt 4 bolts → pull the old filter → drag in the new one → tighten 1-2-3-4.',
  attitude_fix: 'Watch the lights, then tap them in the same order. 3 rounds.',
  calibrate: 'Turn the knob (or drag the gyroscope) to 1.0° and hold it for 3 s.',
  dock_fix: 'Press TORQUE (or Space) when the needle is in the green. 3 bolts.',
  verify: 'Flip every switch to confirm the readings.',
}

/** Everything a running mini-game needs: the task, who does it, the game element, and complete(). */
function useMinigame(botId: string, actionId: string, onClose: () => void) {
  const s = useMission((st) => st.state)
  const run = useMission((st) => st.run)
  const a = getAction(s, actionId)!
  const bot = getBot(s, botId)
  const finished = useRef(false)

  const complete = useCallback(() => {
    if (finished.current) return
    finished.current = true
    run(botId, actionId)
    onClose()
  }, [run, botId, actionId, onClose])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const part = Object.keys(a.parts_required)[0]
  const partName = part ? getPartName(s, part) : 'part'
  const game = (GAMES[actionId] ?? ((done, p) => <PartSwap onDone={done} part={p} />))(complete, partName)
  const who = bot ? { ...BOT_STYLE[botId], name: bot.name } : { ...NOVA_STYLE, name: 'Miku' }
  const cost = `On completion: ${a.duration_min} min · −${a.energy_cost} energy · −${a.battery_cost} battery${part ? ` · −1 ${partName}` : ''}`
  const goal = GOALS[actionId] ?? 'Finish the task on the screen.'
  return { a, who, cost, game, complete, goal }
}

/**
 * The mini-game played on a room's own screen: the game is laid out at a fixed design width and
 * scaled to fit the screen box (whatever its shape). Title and Cancel/Skip float over the page.
 */
export function ScreenGame({ botId, actionId, onClose, instant = false }: { botId: string; actionId: string; onClose: () => void; instant?: boolean }) {
  const { a, who, cost, game, complete, goal } = useMinigame(botId, actionId, onClose)
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(1)

  useLayoutEffect(() => {
    const fit = () => {
      const o = outer.current
      const i = inner.current
      if (!o || !i || !i.offsetHeight || !o.offsetHeight) return
      setK(Math.min(o.offsetWidth / i.offsetWidth, o.offsetHeight / i.offsetHeight))
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    if (outer.current) ro.observe(outer.current)
    if (inner.current) ro.observe(inner.current)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={outer} role="dialog" aria-labelledby="mg-title" className="relative h-full w-full">
      <motion.div
        ref={inner}
        className="absolute left-1/2 top-1/2 w-[620px]"
        style={{ x: '-50%', y: '-50%', scale: k }}
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35 }}
      >
        <Device key={actionId} bare>
          {game}
        </Device>
      </motion.div>
      {createPortal(
        <>
          <motion.div initial={{ y: -80 }} animate={{ y: 0 }} className="panel fixed left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-4 px-4 py-2">
            <div>
              <div className={`text-[11px] font-bold tracking-wider ${who.color}`}>
                {who.emoji} {who.name} ON THE JOB
              </div>
              <h2 id="mg-title" className="text-lg font-bold leading-tight">
                {a.name}
              </h2>
              <div className="mt-0.5 text-[13px] font-semibold text-gold">🎯 Goal: {goal}</div>
              <div className="num text-[11px] text-frost/60">{cost}</div>
            </div>
          </motion.div>
          <motion.div initial={{ y: 80 }} animate={{ y: 0 }} className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 gap-3 text-sm">
            <button onClick={onClose} className="panel px-4 py-2 text-frost/80 hover:text-frost">
              ✕ Cancel <span className="text-frost/50">(nothing is spent)</span>
            </button>
            <button onClick={complete} className="panel px-4 py-2 text-frost/80 hover:text-frost">
              Skip, let the bot do it →
            </button>
          </motion.div>
        </>,
        document.body,
      )}
    </div>
  )
}

export function MinigameModal({ botId, actionId, onClose }: { botId: string; actionId: string; onClose: () => void }) {
  const { a, who, cost, game, complete, goal } = useMinigame(botId, actionId, onClose)
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => dialog.current?.focus(), [])

  // Portal: the cockpit stage is CSS-transformed, which would trap a fixed overlay inside it.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-void/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mg-title"
        initial={{ rotateX: 28, y: 40, scale: 0.9, opacity: 0 }}
        animate={{ rotateX: 0, y: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 18 }}
        style={{ transformPerspective: 1200 }}
        onClick={(e) => e.stopPropagation()}
        className="panel w-full max-w-xl p-5 focus:outline-none"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className={`text-xs font-bold tracking-wider ${who.color}`}>
              {who.emoji} {who.name} ON THE JOB
            </div>
            <h2 id="mg-title" className="text-xl font-bold">
              {a.name}
            </h2>
            <div className="mt-0.5 text-[13px] font-semibold text-gold">🎯 Goal: {goal}</div>
            <div className="num text-xs text-frost/60">{cost}</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg px-2 text-frost/60 hover:text-frost">
            ✕
          </button>
        </div>
        <Device key={actionId}>{game}</Device>
        <div className="mt-4 flex justify-between border-t border-line pt-3 text-xs">
          <button onClick={onClose} className="text-frost/60 underline">
            Cancel (nothing is spent)
          </button>
          <button onClick={complete} className="text-frost/60 underline">
            Skip, let the bot do it →
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
