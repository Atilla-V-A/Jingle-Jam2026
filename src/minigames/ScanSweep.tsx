import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'

/** Fuse bay scan: bays reveal one by one; click the bay whose voltage is off-nominal. */
export function ScanSweep({ onDone }: { onDone: () => void }) {
  const bays = useMemo(() => {
    const fault = Math.floor(Math.random() * 8)
    return Array.from({ length: 8 }, (_, i) => ({
      id: i,
      v: i === fault ? 19.0 : +(27.6 + Math.random() * 0.8).toFixed(1),
      fault: i === fault,
    }))
  }, [])
  const [revealed, setRevealed] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const [found, setFound] = useState(false)

  useEffect(() => {
    if (revealed >= bays.length) return
    const t = setTimeout(() => setRevealed((r) => r + 1), 280)
    return () => clearTimeout(t)
  }, [revealed, bays.length])

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">SCOUT sigorta bölmelerini tarıyor. Nominal hat 28 V. <b>Anormal bölmeyi bulun.</b></p>
      <div className="relative mx-auto mb-4 h-24 w-24">
        <div className="absolute inset-0 rounded-full border border-ice/40" />
        <div className="absolute inset-3 rounded-full border border-ice/20" />
        <div className="absolute inset-0 origin-center" style={{ animation: 'sweep 1.6s linear infinite' }}>
          <div className="absolute left-1/2 top-0 h-1/2 w-0.5 -translate-x-1/2 bg-gradient-to-t from-ice to-transparent" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {bays.map((b) => {
          const shown = b.id < revealed
          return (
            <motion.button
              key={b.id}
              disabled={!shown || found}
              onClick={() => {
                if (b.fault) {
                  setFound(true)
                  setTimeout(onDone, 700)
                } else setWrong(b.id)
              }}
              animate={wrong === b.id ? { x: [0, -6, 6, -4, 4, 0] } : {}}
              onAnimationComplete={() => setWrong(null)}
              className={`num rounded-xl border p-3 text-center ${
                found && b.fault ? 'border-pine bg-pine/20' : shown ? 'border-line bg-void/60 hover:border-ice' : 'border-line/40 bg-void/30'
              }`}
            >
              <div className="text-[10px] text-frost/50">BÖLME {b.id + 1}</div>
              <div className="text-lg font-semibold">{shown ? `${b.v.toFixed(1)} V` : '···'}</div>
            </motion.button>
          )
        })}
      </div>
      <p className="mt-3 h-5 text-sm" aria-live="polite">
        {found ? <span className="text-pine">✓ Arızalı sigorta bulundu!</span> : wrong !== null ? <span className="text-amber">Bu bölme normal aralıkta.</span> : null}
      </p>
    </div>
  )
}
