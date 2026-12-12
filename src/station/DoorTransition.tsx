import { AnimatePresence, motion } from 'framer-motion'
import { DOOR_CLOSE, useNav } from '../nav'

const half = 'absolute top-0 h-full w-1/2 bg-[linear-gradient(90deg,#1c2738,#2b3a52_40%,#1a2433)] shadow-[0_0_40px_rgba(0,0,0,0.8)]'
// Candy-cane edge where the two doors meet (instead of yellow/black hazard stripes).
const stripes = 'absolute top-0 h-full w-5 bg-[repeating-linear-gradient(45deg,#e8364f_0_10px,#f4f1ea_10px_20px)] opacity-90'

const BULBS = ['#ff4d6d', '#ffd76a', '#2fd18b', '#9be7ff', '#b48cff']

/** Holly wreath with a red bow. */
function Wreath() {
  const leaves = Array.from({ length: 18 }, (_, i) => (i / 18) * Math.PI * 2)
  return (
    <svg viewBox="0 0 120 130" className="h-[min(26vh,20vw)] drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" aria-hidden>
      <circle cx="60" cy="60" r="40" fill="none" stroke="#14532d" strokeWidth="20" />
      {leaves.map((a, i) => (
        <ellipse
          key={i}
          cx={60 + Math.cos(a) * 40}
          cy={60 + Math.sin(a) * 40}
          rx="11"
          ry="6"
          fill={i % 2 ? '#1f7a45' : '#2a9d5c'}
          transform={`rotate(${(a * 180) / Math.PI + 60} ${60 + Math.cos(a) * 40} ${60 + Math.sin(a) * 40})`}
        />
      ))}
      {leaves
        .filter((_, i) => i % 3 === 1)
        .map((a, i) => (
          <circle key={i} cx={60 + Math.cos(a) * 44} cy={60 + Math.sin(a) * 44} r="4" fill="#e8364f" />
        ))}
      {/* bow */}
      <path d="M60 98 L40 86 L42 106 Z M60 98 L80 86 L78 106 Z" fill="#e8364f" />
      <path d="M57 99 L50 126 L57 120 Z M63 99 L70 126 L63 120 Z" fill="#c2253b" />
      <circle cx="60" cy="98" r="5" fill="#c2253b" />
    </svg>
  )
}

/** Drooping garland of lights along the top of a door. */
function DoorGarland() {
  return (
    <svg viewBox="0 0 400 50" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-12 w-full" aria-hidden>
      <path d="M0 6 Q 50 40 100 10 Q 150 40 200 10 Q 250 40 300 10 Q 350 40 400 6" fill="none" stroke="#1f6b3d" strokeWidth="5" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 18 + i * 33
        const y = 14 + Math.abs(Math.sin(((x % 100) / 100) * Math.PI)) * 18
        const c = BULBS[i % BULBS.length]
        return (
          <ellipse
            key={i}
            className="twinkle"
            cx={x}
            cy={y + 6}
            rx="4"
            ry="6"
            fill={c}
            style={{ filter: `drop-shadow(0 0 4px ${c})`, animationDuration: `${1.2 + (i % 4) * 0.35}s` }}
          />
        )
      })}
    </svg>
  )
}

/** Snow piled along the bottom of a door. */
function SnowDrift() {
  return (
    <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-10 w-full" aria-hidden>
      <path d="M0 40 L0 22 Q 40 8 80 20 T 160 18 T 240 22 T 320 16 T 400 22 L400 40 Z" fill="#eef6ff" opacity="0.92" />
    </svg>
  )
}

/** Sliding bulkhead doors over the whole screen while ELF-1 moves between rooms. */
export function DoorTransition() {
  const door = useNav((n) => n.door)
  const closed = door?.phase === 'closing'
  const t = { duration: DOOR_CLOSE / 1000, ease: [0.7, 0, 0.3, 1] as const }
  return (
    <AnimatePresence>
      {door && (
        <motion.div key="door" className="pointer-events-auto fixed inset-0 z-[60] overflow-hidden" exit={{ opacity: 0 }} aria-live="polite">
          <motion.div className={`${half} left-0`} initial={door.preview ? false : { x: '-100%' }} animate={{ x: closed ? '0%' : '-100%' }} transition={t}>
            <div className={`${stripes} right-0`} />
            <div className="absolute right-12 top-1/2 h-24 w-3 -translate-y-1/2 rounded-full bg-black/40" />
            <DoorGarland />
            <div className="absolute left-1/2 top-[14%] -translate-x-1/2">
              <Wreath />
            </div>
            <SnowDrift />
          </motion.div>
          <motion.div className={`${half} right-0`} initial={door.preview ? false : { x: '100%' }} animate={{ x: closed ? '0%' : '100%' }} transition={t}>
            <div className={`${stripes} left-0`} />
            <div className="absolute left-12 top-1/2 h-24 w-3 -translate-y-1/2 rounded-full bg-black/40" />
            <DoorGarland />
            <div className="absolute left-1/2 top-[14%] -translate-x-1/2">
              <Wreath />
            </div>
            <SnowDrift />
          </motion.div>
          <motion.div
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center"
            initial={door.preview ? false : { opacity: 0 }}
            animate={{ opacity: closed ? 1 : 0 }}
            transition={{ duration: 0.15, delay: closed ? 0.25 : 0 }}
          >
            <div className="inline-block rounded-xl border border-gold/60 bg-void/85 px-6 py-3 shadow-[0_0_30px_rgba(255,215,106,0.35)]">
              <div className="text-[11px] font-bold tracking-[0.4em] text-gold">ELF-1 MOVING</div>
              <div className="mt-1 text-xl font-bold text-frost">→ {door.label}</div>
              <div className="num text-sm text-frost/60">{door.minutes ? `corridor · ${door.minutes} min` : 'next door · no corridor'}</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Small message at the top of the screen (e.g. why a move was refused). */
export function Toast() {
  const toast = useNav((n) => n.toast)
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast}
          role="alert"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
          className="fixed left-1/2 top-4 z-[70] max-w-lg -translate-x-1/2 rounded-xl border border-holly/60 bg-void/90 px-4 py-2 text-sm text-frost shadow-lg"
        >
          {toast}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
