import { useMemo, useState } from 'react'

const WIRES = [
  { id: 'red', label: 'Kırmızı', color: '#ff4d6d' },
  { id: 'green', label: 'Yeşil', color: '#2fd18b' },
  { id: 'gold', label: 'Altın', color: '#ffd76a' },
  { id: 'ice', label: 'Buz mavisi', color: '#9be7ff' },
]

/** Match each wire on the left to the socket of the same colour on the right. */
export function WireConnect({ onDone, title }: { onDone: () => void; title: string }) {
  const sockets = useMemo(() => [...WIRES].sort(() => Math.random() - 0.5), [])
  const [picked, setPicked] = useState<string | null>(null)
  const [linked, setLinked] = useState<string[]>([])
  const [miss, setMiss] = useState(false)

  const connect = (socketId: string) => {
    if (!picked) return
    if (picked === socketId) {
      const next = [...linked, socketId]
      setLinked(next)
      setPicked(null)
      setMiss(false)
      if (next.length === WIRES.length) setTimeout(onDone, 600)
    } else {
      setMiss(true)
      setPicked(null)
    }
  }

  const rowY = (i: number) => 24 + i * 52
  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">{title} Önce soldan bir kablo, sonra sağda aynı renkli soketi seçin.</p>
      <div className="relative grid grid-cols-[1fr_2fr_1fr] items-start">
        <div className="space-y-3">
          {WIRES.map((w) => (
            <button
              key={w.id}
              disabled={linked.includes(w.id)}
              onClick={() => setPicked(w.id)}
              aria-pressed={picked === w.id}
              className={`flex h-10 w-full items-center gap-2 rounded-lg border px-2 text-xs ${picked === w.id ? 'border-gold bg-gold/10' : 'border-line bg-void/60'} disabled:opacity-60`}
            >
              <span className="h-3 w-3 rounded-full" style={{ background: w.color }} />
              {w.label}
            </button>
          ))}
        </div>
        <svg viewBox="0 0 200 212" className="h-[212px] w-full" aria-hidden>
          {linked.map((id) => {
            const from = WIRES.findIndex((w) => w.id === id)
            const to = sockets.findIndex((w) => w.id === id)
            return (
              <path
                key={id}
                d={`M0,${rowY(from) - 4} C100,${rowY(from) - 4} 100,${rowY(to) - 4} 200,${rowY(to) - 4}`}
                stroke={WIRES[from].color}
                strokeWidth={4}
                fill="none"
              />
            )
          })}
        </svg>
        <div className="space-y-3">
          {sockets.map((w) => (
            <button
              key={w.id}
              disabled={linked.includes(w.id)}
              onClick={() => connect(w.id)}
              className="flex h-10 w-full items-center justify-end gap-2 rounded-lg border border-line bg-void/60 px-2 text-xs disabled:opacity-60"
              aria-label={`${w.label} soket`}
            >
              {w.label}
              <span className="h-3 w-3 rounded-sm border-2" style={{ borderColor: w.color }} />
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 h-5 text-sm" aria-live="polite">
        {linked.length === WIRES.length ? (
          <span className="text-pine">✓ Hat tamamlandı!</span>
        ) : miss ? (
          <span className="text-amber">Renkler eşleşmedi, tekrar deneyin.</span>
        ) : (
          <span className="text-frost/60">
            {linked.length}/{WIRES.length} bağlandı
          </span>
        )}
      </p>
    </div>
  )
}
