import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../sound'
import { Status, useFx } from './kit'

const clamp = (a: number) => +Math.max(-15, Math.min(15, a)).toFixed(1)

/**
 * Bring the gyro error from 12° to within ±0.5° of 1° and hold it for 2 s against drift.
 * The 3D gyroscope wobbles with the error; turn the big knob (drag) or use the fine buttons / slider.
 */
export function CalibrateDial({ onDone }: { onDone: () => void }) {
  const fx = useFx()
  const [angle, setAngle] = useState(12)
  const [held, setHeld] = useState(0)
  const done = useRef(false)
  const knob = useRef<{ x: number; a: number } | null>(null)
  const inZone = Math.abs(angle - 1) <= 0.5
  const err = angle - 1

  useEffect(() => {
    const t = setInterval(() => {
      if (done.current || knob.current) return
      setAngle((a) => clamp(a + (Math.random() - 0.5) * 0.8))
    }, 400)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (done.current) return
    if (!inZone) {
      setHeld(0)
      return
    }
    const t = setTimeout(() => {
      setHeld((h) => {
        const n = h + 7
        if (n >= 100 && !done.current) {
          done.current = true
          fx.win()
          setTimeout(onDone, 1200)
        }
        return Math.min(100, n)
      })
    }, 200)
    return () => clearTimeout(t)
  }, [inZone, held, onDone, fx])

  /** Drag left/right to turn; used by the knob and the gyroscope itself. */
  const turn = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      knob.current = { x: e.clientX, a: angle }
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!knob.current) return
      const next = clamp(knob.current.a + (e.clientX - knob.current.x) * 0.06)
      if (Math.round(next * 5) !== Math.round(angle * 5)) sfx.click()
      setAngle(next)
    },
    onPointerUp: () => (knob.current = null),
    onPointerCancel: () => (knob.current = null),
  }

  const nudge = (d: number) => {
    sfx.click()
    setAngle((a) => clamp(a + d))
  }

  return (
    <div>
      <p className="mb-2 text-sm text-frost/80">
        Bring the gyro error to <b>1°</b> and hold it for 3 seconds. The station drifts slightly.
      </p>
      <div className="grid grid-cols-[1fr_auto] items-center gap-4">
        {/* gyroscope: three rings tilted in 3D; they straighten as the error shrinks */}
        <div {...turn} className="relative mx-auto h-44 w-44 cursor-ew-resize touch-none" style={{ perspective: 600 }} aria-hidden>
          <div
            className="absolute inset-0"
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${60 + err * 1.5}deg) rotateZ(${err * 4}deg)`,
            }}
          >
            {[0, 60, 120].map((r, i) => (
              <motion.div
                key={r}
                className="absolute inset-0 rounded-full border-[5px]"
                style={{
                  borderColor: inZone ? '#2fd18b' : ['#9be7ff', '#ffd76a', '#ff4d6d'][i],
                  transformStyle: 'preserve-3d',
                  boxShadow: '0 0 12px rgba(155,231,255,0.35)',
                }}
                animate={{ rotateY: r + err * 6, rotateX: i * 30 }}
                transition={{ type: 'spring', stiffness: 60, damping: 10 }}
              />
            ))}
            <div className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#9be7ff_45%,#1a5d8f)] shadow-[0_0_20px_#9be7ff]" />
          </div>
        </div>
        {/* big knob: drag left/right to turn */}
        <div className="flex flex-col items-center gap-2">
          <motion.div
            role="slider"
            tabIndex={0}
            aria-label="Gyro trim knob"
            aria-valuemin={-15}
            aria-valuemax={15}
            aria-valuenow={angle}
            onKeyDown={(e) => (e.key === 'ArrowLeft' ? nudge(-0.2) : e.key === 'ArrowRight' ? nudge(0.2) : null)}
            {...turn}
            className="relative h-24 w-24 cursor-ew-resize touch-none rounded-full"
            style={{
              background: 'conic-gradient(from 0deg,#5d6b80,#c8d2df,#5d6b80,#2c3647,#5d6b80)',
              boxShadow: '0 8px 0 #121a27, 0 14px 20px rgba(0,0,0,0.6), inset 0 2px 0 rgba(255,255,255,0.4)',
              transform: `rotate(${angle * 12}deg)`,
            }}
          >
            <div className="absolute inset-3 rounded-full bg-[radial-gradient(circle_at_40%_30%,#3b4a61,#1b2433)]" />
            <div className="absolute left-1/2 top-2 h-5 w-1.5 -translate-x-1/2 rounded-full bg-gold shadow-[0_0_6px_#ffd76a]" />
          </motion.div>
          <span className="text-[10px] text-frost/50">drag to turn</span>
        </div>
      </div>
      <div className="num text-center text-2xl font-semibold" aria-live="polite">
        <span className={inZone ? 'text-pine' : 'text-holly'}>{angle.toFixed(1)}°</span>
        <span className="text-sm text-frost/50"> / target 1.0°</span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button onClick={() => nudge(-1)} className="key3d px-3 py-1.5 text-sm">
          ⏪ −1
        </button>
        <button onClick={() => nudge(-0.2)} className="key3d px-3 py-1.5 text-sm">
          ◀ −0.2
        </button>
        <input
          type="range"
          min={-15}
          max={15}
          step={0.1}
          value={angle}
          onChange={(e) => setAngle(+e.target.value)}
          aria-label="Alignment angle"
          className="flex-1 accent-ice"
        />
        <button onClick={() => nudge(0.2)} className="key3d px-3 py-1.5 text-sm">
          +0.2 ▶
        </button>
      </div>
      <div className="mt-3 h-2 rounded-full bg-white/10">
        <div className="h-full rounded-full bg-pine transition-all" style={{ width: `${held}%` }} />
      </div>
      <Status>{held >= 100 ? <span className="text-pine">✓ Gyroscope zeroed.</span> : inZone ? <span className="text-ice">Hold it…</span> : null}</Status>
    </div>
  )
}
