import { motion } from 'framer-motion'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { sfx } from '../sound'
import { Status, useFx } from './kit'

const WIRES = [
  { id: 'red', label: 'Red', color: '#ff4d6d' },
  { id: 'green', label: 'Green', color: '#2fd18b' },
  { id: 'gold', label: 'Gold', color: '#ffd76a' },
  { id: 'ice', label: 'Ice blue', color: '#9be7ff' },
  { id: 'violet', label: 'Violet', color: '#b48cff' },
]
const SYMBOLS = ['★', '❄', '🔔', '🎄', '🎁']

type Pt = { x: number; y: number }

/** A drooping cable: dark shadow, coloured core and a thin highlight, so it reads as a round tube. */
function Cable({ from, to, color, live = false }: { from: Pt; to: Pt; color: string; live?: boolean }) {
  const sag = Math.min(60, 20 + Math.abs(to.x - from.x) * 0.15)
  const d = `M${from.x},${from.y} C${from.x + 60},${from.y + sag} ${to.x - 60},${to.y + sag} ${to.x},${to.y}`
  return (
    <g style={{ filter: live ? `drop-shadow(0 0 6px ${color})` : undefined }}>
      <path d={d} stroke="rgba(0,0,0,0.55)" strokeWidth={11} fill="none" strokeLinecap="round" transform="translate(0,4)" />
      <path d={d} stroke={color} strokeWidth={9} fill="none" strokeLinecap="round" />
      <path d={d} stroke="rgba(255,255,255,0.45)" strokeWidth={2.5} fill="none" strokeLinecap="round" transform="translate(0,-2)" />
    </g>
  )
}

/**
 * Five cables. Sockets are marked with Christmas symbols, not colours: read the shuffled wiring key
 * to see which symbol each colour goes to, then drag the cable there (or click plug, then socket).
 */
export function WireConnect({ onDone, title }: { onDone: () => void; title: string }) {
  const fx = useFx()
  const sockets = useMemo(() => [...WIRES].sort(() => Math.random() - 0.5), [])
  /** colour id -> symbol, shuffled every game */
  const key = useMemo(() => {
    const syms = [...SYMBOLS].sort(() => Math.random() - 0.5)
    return Object.fromEntries(WIRES.map((w, i) => [w.id, syms[i]]))
  }, [])
  const box = useRef<HTMLDivElement>(null)
  const plugRefs = useRef<Record<string, HTMLElement | null>>({})
  const sockRefs = useRef<Record<string, HTMLElement | null>>({})
  const [pos, setPos] = useState<{
    plugs: Record<string, Pt>
    socks: Record<string, Pt>
  }>({ plugs: {}, socks: {} })
  const [picked, setPicked] = useState<string | null>(null)
  const [cursor, setCursor] = useState<Pt | null>(null)
  const [linked, setLinked] = useState<string[]>([])
  const [miss, setMiss] = useState(false)
  const done = linked.length === WIRES.length

  /** Client point -> point inside the game box (the device may be slightly tilted; this stays close enough). */
  const local = (cx: number, cy: number): Pt => {
    const el = box.current
    if (!el) return { x: 0, y: 0 }
    const r = el.getBoundingClientRect()
    const k = r.width ? el.offsetWidth / r.width : 1
    return { x: (cx - r.left) * k, y: (cy - r.top) * k }
  }
  const centre = (el: HTMLElement | null | undefined, side: 'right' | 'left'): Pt => {
    if (!el) return { x: 0, y: 0 }
    const r = el.getBoundingClientRect()
    return local(side === 'right' ? r.right - 6 : r.left + 6, r.top + r.height / 2)
  }

  /** Plug and socket centres in game-box coordinates (scale-independent). */
  const measure = () =>
    setPos({
      plugs: Object.fromEntries(WIRES.map((w) => [w.id, centre(plugRefs.current[w.id], 'right')])),
      socks: Object.fromEntries(WIRES.map((w) => [w.id, centre(sockRefs.current[w.id], 'left')])),
    })

  useLayoutEffect(() => {
    measure()
    const t = setTimeout(measure, 450) // after the entrance animation
    const t2 = setTimeout(measure, 1000) // after the camera zoom
    window.addEventListener('resize', measure)
    return () => {
      clearTimeout(t)
      clearTimeout(t2)
      window.removeEventListener('resize', measure)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const connect = (socketId: string) => {
    if (!picked) return
    if (picked === socketId) {
      const next = [...linked, socketId]
      setLinked(next)
      setMiss(false)
      sfx.ok()
      if (next.length === WIRES.length) {
        fx.win()
        setTimeout(onDone, 1200)
      }
    } else {
      setMiss(true)
      fx.fail()
    }
    setPicked(null)
    setCursor(null)
  }

  const onUp = (e: React.PointerEvent) => {
    if (!picked || !cursor) return
    // the socket button under the pointer wins (the cable layer ignores the pointer); else the nearest socket centre
    const under = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-sock]')?.dataset.sock
    const p = local(e.clientX, e.clientY)
    const near = Object.entries(pos.socks).find(([id, s]) => !linked.includes(id) && Math.hypot(s.x - p.x, s.y - p.y) < 48)?.[0]
    const hit = under && !linked.includes(under) ? under : near
    if (hit) connect(hit)
    else setCursor(null) // dropped in the air: keep the plug picked so a click on a socket still works
  }

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">
        {title} <b>Drag</b> each cable to the socket with its symbol from the wiring key.
      </p>
      <div className="mb-3 flex flex-wrap justify-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-xs" aria-label="Wiring key">
        <b className="mr-1 tracking-widest text-frost/60">KEY</b>
        {WIRES.map((w) => (
          <span key={w.id} className="flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-0.5">
            <span className="h-3 w-3 rounded-sm" style={{ background: w.color }} />→ <span className="text-sm">{key[w.id]}</span>
          </span>
        ))}
      </div>
      <div
        ref={box}
        className="relative grid touch-none select-none grid-cols-[110px_1fr_110px] items-start"
        onPointerMove={(e) => picked && cursor && setCursor(local(e.clientX, e.clientY))}
        onPointerUp={onUp}
      >
        <div className="space-y-4 py-1">
          {WIRES.map((w) => (
            <button
              key={w.id}
              ref={(el) => {
                plugRefs.current[w.id] = el
              }}
              disabled={linked.includes(w.id) || done}
              onPointerDown={(e) => {
                e.currentTarget.releasePointerCapture?.(e.pointerId)
                measure()
                setPicked(w.id)
                setCursor(local(e.clientX, e.clientY))
                sfx.pick()
              }}
              onClick={() => setPicked(w.id)} // keyboard: pick, then press a socket
              aria-pressed={picked === w.id}
              aria-label={`${w.label} cable`}
              data-down={picked === w.id}
              className="key3d flex h-11 w-full items-center gap-2 px-2.5 text-xs font-semibold"
              style={{ '--k': '#24324a' } as React.CSSProperties}
            >
              <span
                className="h-5 w-5 rounded-md"
                style={{
                  background: w.color,
                  boxShadow: `0 0 10px ${w.color}, inset 0 -2px 0 rgba(0,0,0,0.4)`,
                }}
              />
              {w.label}
            </button>
          ))}
        </div>
        <div className="h-[290px]" />
        <div className="space-y-4 py-1">
          {sockets.map((w) => {
            const on = linked.includes(w.id)
            return (
              <button
                key={w.id}
                ref={(el) => {
                  sockRefs.current[w.id] = el
                }}
                disabled={on || done}
                onClick={() => connect(w.id)}
                data-sock={w.id}
                aria-label={`${key[w.id]} socket`}
                className="flex h-11 w-full items-center justify-end gap-2 rounded-xl border border-black/50 bg-[#0b1426] px-2.5 text-xs shadow-[inset_0_4px_10px_rgba(0,0,0,0.8)]"
              >
                <span className="text-lg leading-none">{key[w.id]}</span>
                <motion.span
                  animate={
                    on
                      ? {
                          boxShadow: [`0 0 0px ${w.color}`, `0 0 16px ${w.color}`],
                        }
                      : {}
                  }
                  className="grid h-6 w-6 place-items-center rounded-full border-[3px] bg-black"
                  style={{ borderColor: on ? w.color : '#3b4a61' }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: on ? w.color : '#000' }} />
                </motion.span>
              </button>
            )
          })}
        </div>
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {linked.map((id) => (
            <Cable key={id} from={pos.plugs[id] ?? { x: 0, y: 0 }} to={pos.socks[id] ?? { x: 0, y: 0 }} color={WIRES.find((w) => w.id === id)!.color} live />
          ))}
          {picked && cursor && <Cable from={pos.plugs[picked] ?? cursor} to={cursor} color={WIRES.find((w) => w.id === picked)!.color} />}
        </svg>
      </div>
      <Status>
        {done ? (
          <span className="text-pine">✓ Line complete!</span>
        ) : miss ? (
          <span className="text-amber">Wrong socket: check the wiring key.</span>
        ) : (
          <span className="text-frost/60">
            {linked.length}/{WIRES.length} connected
          </span>
        )}
      </Status>
    </div>
  )
}
