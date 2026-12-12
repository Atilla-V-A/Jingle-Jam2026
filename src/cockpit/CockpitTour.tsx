import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { bestPlan } from '../nova/advisor'
import { minutesLeft, oxygenRate } from '../sim/engine'
import type { SimState } from '../sim/types'
import { useMission } from '../store/useMission'
import { RECTS, SCREENS, STAGE_W, type Quad, type Rect } from './layout'

const PAD = 10
const box = (q: Quad): Rect => {
  const xs = q.map((p) => p[0])
  const ys = q.map((p) => p[1])
  const x = Math.min(...xs) - PAD
  const y = Math.min(...ys) - PAD
  return { x, y, w: Math.max(...xs) + PAD - x, h: Math.max(...ys) + PAD - y }
}
const grow = (r: Rect, p = 6): Rect => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p })
const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

type Step = { rect: Rect; title: string; text: (s: SimState) => string }

/** One stop per screen or key, in reading order; texts use the live numbers. */
const STEPS: Step[] = [
  {
    rect: box(SCREENS.left),
    title: 'Station map',
    text: () =>
      'Every room, and the corridor minutes between them. Each trip costs those minutes plus the oxygen we breathe on the way. ' +
      "A room's ring shows its system: red critical, amber degraded, purple blocked, green fixed.",
  },
  {
    rect: box(SCREENS.center),
    title: 'Time, energy, oxygen',
    text: (s) =>
      `To deadline: ${minutesLeft(s)} min left to repair and separate. ` +
      `Energy: ${s.resources.energy_units}; separating needs at least ${s.resources.minimum_energy_at_departure}. ` +
      `Oxygen: ${s.resources.oxygen_units}, falling ${oxygenRate(s)} per minute; separating needs at least ${s.resources.minimum_oxygen_at_departure}. ` +
      'Fixing life support slows the drain.',
  },
  {
    rect: box(SCREENS.right),
    title: 'The bots on ELF-1',
    text: (s) =>
      s.bots.map((b) => `${b.name}: battery ${b.battery_units}, ${b.skills.join(' & ')}`).join(' · ') +
      '. A job needs a bot with the right skill, and it drains that bot’s battery.',
  },
  {
    rect: box(SCREENS.farLeft),
    title: 'Crew',
    text: (s) => `The ${s.crew.length} astronauts and how they are. All of them must be safe before the capsule can separate.`,
  },
  {
    rect: box(SCREENS.farRight),
    title: 'Forecast',
    text: (s) => {
      const best = bestPlan(s)
      return best.launchReady
        ? `If we follow Miku's best plan we can separate at minute ${best.minutes}, with ${s.mission.departure_deadline_min - best.minutes} minutes to spare. Every detour eats into that.`
        : 'Miku’s forecast of when we can separate, and how much time is left over.'
    },
  },
  {
    rect: grow(union(RECTS.navLeft, RECTS.navRight)),
    title: 'Room keys',
    text: () =>
      'Fly ELF-1 to another room. The small number on a key is the trip in minutes. The red arrow points at the room where the next job is. The Deck is free to visit.',
  },
  {
    rect: grow(RECTS.consoleKey),
    title: 'Console',
    text: () => 'The cockpit’s own jobs, and at the very end, separation. Start here: diagnose the alarms.',
  },
  {
    rect: { x: 690, y: 250, w: 220, h: 300 },
    title: 'Miku',
    text: () => 'Tap Miku to ask anything, or press “What’s next?” at the bottom. She suggests; you decide.',
  },
]

const CARD_W = 420

/**
 * First visit to the cockpit: a short tour. A spotlight moves from screen to screen with a card that explains it,
 * using the live numbers. Next / Back / Skip, or the arrow keys and Esc. Stage px, front layer.
 */
export function CockpitTour({ onClose }: { onClose: () => void }) {
  const s = useMission((st) => st.state)
  const [i, setI] = useState(0)
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const r = step.rect

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') last ? onClose() : setI(i + 1)
      else if (e.key === 'ArrowLeft') setI(Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [i, last, onClose])

  // card above the spotlight when it sits low on the dashboard, below it otherwise
  const above = r.y > 380
  const cardX = Math.min(Math.max(16, r.x + r.w / 2 - CARD_W / 2), STAGE_W - CARD_W - 16)

  return (
    <div className="absolute inset-0 z-30" role="dialog" aria-label="Cockpit tour">
      {/* the spotlight: everything outside it is dimmed and blocked */}
      <motion.div
        className="tour-spot pointer-events-none absolute rounded-2xl"
        initial={false}
        animate={{ left: r.x, top: r.y, width: r.w, height: r.h }}
        transition={{ type: 'spring', stiffness: 140, damping: 22 }}
      />
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          className="panel absolute p-4"
          style={{ left: cardX, width: CARD_W, ...(above ? { bottom: 900 - r.y + 16 } : { top: r.y + r.h + 16 }) }}
          initial={{ opacity: 0, y: above ? 10 : -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-[0.3em] text-ice/80">
              COCKPIT TOUR · {i + 1}/{STEPS.length}
            </span>
            <button onClick={onClose} className="text-[12px] text-frost/60 underline hover:text-frost">
              Skip tour
            </button>
          </div>
          <h3 className="mt-1 text-[20px] font-bold text-gold">{step.title}</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-frost/90">{step.text(s)}</p>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex gap-1" aria-hidden>
              {STEPS.map((_, n) => (
                <span key={n} className={`h-1.5 w-4 rounded-full ${n === i ? 'bg-gold' : n < i ? 'bg-ice/60' : 'bg-white/20'}`} />
              ))}
            </div>
            <div className="flex gap-2">
              {i > 0 && (
                <button onClick={() => setI(i - 1)} className="rounded-lg border border-line px-3 py-1.5 text-[14px] text-frost/80 hover:border-ice">
                  ← Back
                </button>
              )}
              <button
                autoFocus
                onClick={() => (last ? onClose() : setI(i + 1))}
                className="go-glow rounded-lg border border-gold bg-gold/15 px-4 py-1.5 text-[14px] font-bold text-gold hover:bg-gold/25"
              >
                {last ? 'Got it!' : 'Next →'}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
