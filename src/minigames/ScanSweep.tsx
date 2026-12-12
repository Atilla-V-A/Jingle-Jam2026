import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { sfx } from '../sound'
import { Status, useFx } from './kit'

/**
 * Fuse bay scan: a 3D radar sweeps 12 bays; cartridges pop up one by one.
 * Two bays are bad: one reads low voltage, the other is overheating at normal voltage. Find both.
 */
const N = 12
export function ScanSweep({ onDone }: { onDone: () => void }) {
  const fx = useFx()
  const bays = useMemo(() => {
    const low = Math.floor(Math.random() * N)
    let hot = Math.floor(Math.random() * (N - 1))
    if (hot >= low) hot++
    return Array.from({ length: N }, (_, i) => ({
      id: i,
      v: i === low ? 19.0 : +(27.4 + Math.random() * 1.0).toFixed(1),
      t: i === hot ? 94 + Math.floor(Math.random() * 6) : 41 + Math.floor(Math.random() * 14),
      fault: i === low || i === hot,
    }))
  }, [])
  const [revealed, setRevealed] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const [hits, setHits] = useState<number[]>([])
  const found = hits.length === 2

  useEffect(() => {
    if (revealed >= bays.length) return
    const t = setTimeout(() => {
      setRevealed((r) => r + 1)
      sfx.click()
    }, 200)
    return () => clearTimeout(t)
  }, [revealed, bays.length])

  const pick = (b: (typeof bays)[number]) => {
    if (found || hits.includes(b.id) || b.id >= revealed) return
    if (b.fault) {
      const next = [...hits, b.id]
      setHits(next)
      if (next.length === 2) {
        fx.win()
        setTimeout(onDone, 1200)
      } else sfx.ok()
    } else {
      setWrong(b.id)
      fx.fail()
    }
  }

  return (
    <div>
      <p className="mb-2 text-sm text-frost/80">
        SCOUT is scanning the fuse bays. Nominal: <b>28 V</b> and under <b>60 °C</b>. <b>Two bays are bad. Find both.</b>
      </p>
      {/* radar disc tilted into the screen */}
      <div className="relative mx-auto mb-3 h-28 w-56" style={{ perspective: 500 }}>
        <div className="absolute inset-x-6 -top-9 aspect-square" style={{ transform: 'rotateX(62deg)', transformOrigin: '50% 50%' }}>
          <div className="absolute inset-0 rounded-full border-2 border-ice/50 bg-[radial-gradient(circle,rgba(155,231,255,0.15),transparent_70%)]" />
          <div className="absolute inset-[18%] rounded-full border border-ice/30" />
          <div className="absolute inset-[36%] rounded-full border border-ice/20" />
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: 'conic-gradient(from 0deg, rgba(155,231,255,0.55), transparent 22%)',
              animation: 'sweep 1.6s linear infinite',
            }}
          />
          {bays.slice(0, revealed).map((b) => (
            <button
              key={b.id}
              onClick={() => pick(b)}
              aria-label={`Radar contact, bay ${b.id + 1}`}
              className={`absolute -ml-1.5 -mt-1.5 h-5 w-5 rounded-full p-1.5 before:block before:h-2 before:w-2 before:rounded-full ${b.fault ? 'before:animate-ping before:bg-holly' : 'before:bg-ice'}`}
              style={{
                left: `${50 + 38 * Math.cos((b.id / N) * Math.PI * 2)}%`,
                top: `${50 + 38 * Math.sin((b.id / N) * Math.PI * 2)}%`,
              }}
            />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-6 gap-2" style={{ perspective: 700 }}>
        {bays.map((b) => {
          const shown = b.id < revealed
          const hit = hits.includes(b.id)
          return (
            <motion.button
              key={b.id}
              disabled={!shown || found || hit}
              onPointerDown={sfx.click}
              onClick={() => pick(b)}
              initial={{ rotateX: 80, y: 20, opacity: 0.2 }}
              animate={
                wrong === b.id
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : shown
                    ? {
                        rotateX: 0,
                        y: hit ? -8 : 0,
                        opacity: 1,
                        scale: hit ? 1.06 : 1,
                      }
                    : { rotateX: 80, y: 20, opacity: 0.2 }
              }
              transition={{ type: 'spring', stiffness: 220, damping: 16 }}
              onAnimationComplete={() => wrong === b.id && setWrong(null)}
              className="key3d num relative px-1 py-2 text-center"
              style={{ '--k': hit ? '#14532d' : '#1d2b44' } as React.CSSProperties}
            >
              <div className="text-[10px] text-frost/55">BAY {b.id + 1}</div>
              {/* fuse cartridge */}
              <div className="mx-auto my-1 h-2.5 w-10 rounded-full bg-[linear-gradient(90deg,#9aa7b8,#e6edf5_40%,#7d8a9c)] shadow-inner" />
              <div className="text-[13px] font-semibold">{shown ? `${b.v.toFixed(1)} V` : '···'}</div>
              <div className="text-[11px] text-frost/70">{shown ? `${b.t} °C` : ''}</div>
              {hit && <span className="absolute -right-1 -top-2 text-lg">{b.v < 25 ? '⚡' : '🔥'}</span>}
            </motion.button>
          )
        })}
      </div>
      <Status>
        {found ? (
          <span className="text-pine">✓ Both bad bays found!</span>
        ) : wrong !== null ? (
          <span className="text-amber">This bay reads normal: check volts AND temperature.</span>
        ) : (
          <span className="text-frost/60">{hits.length}/2 found</span>
        )}
      </Status>
    </div>
  )
}
