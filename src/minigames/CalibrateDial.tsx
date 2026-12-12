import { useEffect, useRef, useState } from 'react'

/** Bring alignment error from 12° to within ±0.5° of 1° and hold it there for 2 s against drift. */
export function CalibrateDial({ onDone }: { onDone: () => void }) {
  const [angle, setAngle] = useState(12)
  const [held, setHeld] = useState(0)
  const done = useRef(false)
  const inZone = Math.abs(angle - 1) <= 0.5

  useEffect(() => {
    const t = setInterval(() => {
      if (done.current) return
      setAngle((a) => +Math.max(-15, Math.min(15, a + (Math.random() - 0.5) * 0.5)).toFixed(1))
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
        const n = h + 10
        if (n >= 100 && !done.current) {
          done.current = true
          setTimeout(onDone, 500)
        }
        return Math.min(100, n)
      })
    }, 200)
    return () => clearTimeout(t)
  }, [inZone, held, onDone])

  const nudge = (d: number) => setAngle((a) => +Math.max(-15, Math.min(15, a + d)).toFixed(1))

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">
        Hizalama hatasını <b>1°</b> hedefine getirip 2 saniye tutun. Kapsül hafifçe sürükleniyor.
      </p>
      <div className="relative mx-auto h-40 w-40">
        <svg viewBox="-60 -60 120 120" className="h-full w-full" aria-hidden>
          <circle r="54" fill="none" stroke="#233a6b" strokeWidth="2" />
          <path d="M0,-54 A54,54 0 0,1 2.8,-53.9" stroke="#2fd18b" strokeWidth="10" fill="none" transform="rotate(-3)" />
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="0" y1="-54" x2="0" y2="-48" stroke="#9be7ff" strokeOpacity="0.4" transform={`rotate(${i * 30})`} />
          ))}
          <g transform={`rotate(${(angle - 1) * 6})`}>
            <polygon points="0,-46 5,0 -5,0" fill={inZone ? '#2fd18b' : '#ff4d6d'} />
          </g>
          <circle r="6" fill="#dff6ff" />
        </svg>
      </div>
      <div className="num text-center text-2xl font-semibold" aria-live="polite">
        <span className={inZone ? 'text-pine' : 'text-holly'}>{angle.toFixed(1)}°</span>
        <span className="text-sm text-frost/50"> / hedef 1.0°</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button onClick={() => nudge(-1)} className="rounded-lg border border-line px-3 py-2">⏪ −1</button>
        <button onClick={() => nudge(-0.2)} className="rounded-lg border border-line px-3 py-2">◀ −0.2</button>
        <input
          type="range"
          min={-15}
          max={15}
          step={0.1}
          value={angle}
          onChange={(e) => setAngle(+e.target.value)}
          aria-label="Hizalama açısı"
          className="flex-1 accent-ice"
        />
        <button onClick={() => nudge(0.2)} className="rounded-lg border border-line px-3 py-2">+0.2 ▶</button>
      </div>
      <div className="mt-3 h-2 rounded-full bg-white/10">
        <div className="h-full rounded-full bg-pine transition-all" style={{ width: `${held}%` }} />
      </div>
    </div>
  )
}
