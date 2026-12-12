import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../sound'
import { Status, useFx } from './kit'

const HITS = 3
/** The green zone narrows and moves after every good hit. */
const ZONES: [number, number][] = [
  [40, 60],
  [60, 75],
  [22, 34],
]

/** Clamp bolts: press when the swinging torque needle is in the green zone, three times. The zone shrinks and moves; a miss loosens one bolt. */
export function NeedleTiming({ onDone }: { onDone: () => void }) {
  const fx = useFx()
  const [pos, setPos] = useState(0)
  const [hits, setHits] = useState(0)
  const [miss, setMiss] = useState(false)
  const [down, setDown] = useState(false)
  const t0 = useRef(0)

  useEffect(() => {
    if (hits >= HITS) return
    let raf = 0
    let last = performance.now()
    const speed = 0.0011 + hits * 0.00035 // about 5.7 s per swing at first, a bit quicker per bolt
    const tick = (now: number) => {
      // phase accumulates, so a speed change never makes the needle jump
      t0.current += Math.min(50, now - last) * speed
      last = now
      setPos(50 + 50 * Math.sin(t0.current))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [hits])

  const ZONE = ZONES[Math.min(hits, HITS - 1)]
  const inZone = pos >= ZONE[0] && pos <= ZONE[1]
  const press = () => {
    if (hits >= HITS) return
    setDown(true)
    setTimeout(() => setDown(false), 120)
    if (!inZone) {
      setMiss(true)
      fx.fail()
      setHits((h) => Math.max(0, h - 1))
      return
    }
    setMiss(false)
    sfx.ok()
    const n = hits + 1
    setHits(n)
    if (n >= HITS) {
      fx.win()
      setTimeout(onDone, 1200)
    }
  }

  // Space / Enter anywhere also torques (the game is on screen, nothing else takes keys)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        press()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  // gauge: a half dial from -90° (pos 0) to +90° (pos 100)
  const needle = -90 + pos * 1.8
  const arc = (from: number, to: number) => {
    const p = (v: number) => {
      const a = ((-90 + v * 1.8 - 90) * Math.PI) / 180
      return `${100 + 80 * Math.cos(a)},${100 + 80 * Math.sin(a)}`
    }
    return `M${p(from)} A80,80 0 0,1 ${p(to)}`
  }

  return (
    <div>
      <p className="mb-2 text-sm text-frost/80">
        New seal is in. Torque the {HITS} clamp bolts: press when the needle is in the <b className="text-pine">green zone</b>.
      </p>
      <div className="grid grid-cols-[1.3fr_1fr] items-center gap-4">
        <svg viewBox="0 0 200 115" className="w-full cursor-pointer" aria-hidden onClick={press}>
          <path d={arc(0, 100)} stroke="#1b2a44" strokeWidth={18} fill="none" />
          <path d={arc(ZONE[0], ZONE[1])} stroke="#2fd18b" strokeWidth={18} fill="none" style={{ filter: 'drop-shadow(0 0 6px #2fd18b)' }} />
          {Array.from({ length: 11 }, (_, i) => (
            <line key={i} x1="100" y1="12" x2="100" y2="22" stroke="#9be7ff" strokeOpacity="0.5" transform={`rotate(${-90 + i * 18} 100 100)`} />
          ))}
          <g transform={`rotate(${needle} 100 100)`}>
            <polygon points="100,18 104,100 96,100" fill={inZone ? '#2fd18b' : '#dff6ff'} style={{ filter: 'drop-shadow(0 0 4px #dff6ff)' }} />
          </g>
          <circle cx="100" cy="100" r="9" fill="#c8d2df" stroke="#3b4a61" strokeWidth="3" />
        </svg>
        {/* the three bolts, seen from above: each spins and sinks when torqued */}
        <div className="flex justify-center gap-3" style={{ perspective: 400 }} aria-label={`${hits} of ${HITS} bolts`}>
          {Array.from({ length: HITS }, (_, i) => (
            <motion.div
              key={i}
              className="relative h-12 w-12 rounded-lg"
              style={{
                clipPath: 'polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)',
                background: i < hits ? 'linear-gradient(135deg,#6ee7b7,#14532d)' : 'linear-gradient(135deg,#cfd8e3,#5d6b80)',
              }}
              animate={i < hits ? { rotate: 360, scale: 0.86 } : { rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 120, damping: 12 }}
            >
              <div className="absolute inset-3 rounded-full bg-black/40" />
            </motion.div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex justify-center">
        <button
          onClick={press}
          data-down={down}
          className="key3d px-10 py-3 text-base font-black tracking-widest text-void"
          style={{ '--k': '#9be7ff' } as React.CSSProperties}
        >
          TORQUE!
        </button>
      </div>
      <Status>
        {hits >= HITS ? (
          <span className="text-pine">✓ Clamp sealed.</span>
        ) : miss ? (
          <span className="text-amber">Slipped: one bolt came loose. Wait for the green zone.</span>
        ) : null}
      </Status>
    </div>
  )
}
