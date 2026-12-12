import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

/** Three steps: pull the damaged part, insert the spare, hold to lock it in place. */
export function PartSwap({ onDone, part }: { onDone: () => void; part: string }) {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0)
  const [hold, setHold] = useState(0)
  const timer = useRef<number | null>(null)

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current)
  }, [])

  const startHold = () => {
    if (step !== 2 || timer.current) return
    timer.current = window.setInterval(() => {
      setHold((h) => {
        const n = h + 5
        if (n >= 100) {
          clearInterval(timer.current!)
          timer.current = null
          setStep(3)
          setTimeout(onDone, 600)
        }
        return Math.min(100, n)
      })
    }, 50)
  }
  const stopHold = () => {
    if (timer.current) {
      clearInterval(timer.current)
      timer.current = null
    }
    if (step === 2) setHold(0)
  }

  return (
    <div>
      <ol className="mb-4 flex gap-2 text-xs">
        {['Arızalı parçayı çıkar', 'Yedeği tak', 'Basılı tutup sabitle'].map((t, i) => (
          <li key={t} className={`flex-1 rounded-lg border px-2 py-1 text-center ${i < step ? 'border-pine text-pine' : i === step ? 'border-gold text-gold' : 'border-line text-frost/50'}`}>
            {i + 1}. {t}
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-2 items-center gap-6">
        <div className="relative grid h-36 place-items-center rounded-2xl border-2 border-dashed border-line bg-void/50">
          <span className="absolute left-2 top-1 text-[10px] text-frost/50">YUVA</span>
          {step === 0 && (
            <motion.button whileHover={{ scale: 1.05 }} onClick={() => setStep(1)} className="rounded-xl border border-holly bg-holly/20 px-4 py-3 text-sm">
              🔥 Yanmış {part}
              <div className="text-[10px] text-frost/60">çıkarmak için tıkla</div>
            </motion.button>
          )}
          {step >= 2 && (
            <motion.div initial={{ x: 120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="rounded-xl border border-pine bg-pine/20 px-4 py-3 text-sm">
              ✨ Yeni {part}
            </motion.div>
          )}
          {step === 1 && <span className="text-sm text-frost/50">boş yuva</span>}
        </div>
        <div className="grid h-36 place-items-center rounded-2xl border border-line bg-void/30">
          <span className="text-[10px] text-frost/50">YEDEK PARÇA DOLABI</span>
          {step <= 1 ? (
            <motion.button
              disabled={step !== 1}
              whileHover={step === 1 ? { scale: 1.05 } : {}}
              onClick={() => setStep(2)}
              className="rounded-xl border border-ice bg-ice/15 px-4 py-3 text-sm disabled:opacity-40"
            >
              🎁 {part} ×1
              <div className="text-[10px] text-frost/60">{step === 1 ? 'takmak için tıkla' : 'önce eskiyi çıkar'}</div>
            </motion.button>
          ) : (
            <span className="text-sm text-frost/40">stok: 0</span>
          )}
        </div>
      </div>

      <button
        disabled={step !== 2}
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && startHold()}
        onKeyUp={stopHold}
        className="relative mt-4 h-11 w-full overflow-hidden rounded-xl border border-gold text-sm font-bold disabled:opacity-40"
      >
        <span className="absolute inset-y-0 left-0 bg-gold/40" style={{ width: `${hold}%` }} />
        <span className="relative">{step === 3 ? '✓ Sabitlendi' : 'Basılı tut: sabitle 🔩'}</span>
      </button>
    </div>
  )
}
