import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { tone } from '../sound'
import { Status, useFx } from './kit'

const LIGHTS = [
  { id: 0, label: 'Red', color: '#ff4d6d', note: 392 },
  { id: 1, label: 'Green', color: '#2fd18b', note: 494 },
  { id: 2, label: 'Gold', color: '#ffd76a', note: 587 },
  { id: 3, label: 'Ice', color: '#9be7ff', note: 784 },
]
/** Simon-style rounds: the pattern grows 3 → 4 → 5. */
const ROUNDS = [3, 4, 5]
const LENGTH = ROUNDS[ROUNDS.length - 1]

/** Control board boot: watch the blink-and-chime pattern on the glass domes, then repeat it. A mistake replays it. */
export function LightPattern({ onDone }: { onDone: () => void }) {
  const fx = useFx()
  const pattern = useMemo(() => Array.from({ length: LENGTH }, () => Math.floor(Math.random() * LIGHTS.length)), [])
  const [showing, setShowing] = useState(true)
  const [lit, setLit] = useState<number | null>(null)
  const [input, setInput] = useState<number[]>([])
  const [status, setStatus] = useState<'watch' | 'repeat' | 'wrong' | 'done'>('watch')
  const [round, setRound] = useState(0)
  const seq = pattern.slice(0, ROUNDS[round])

  useEffect(() => {
    if (!showing) return
    let i = 0
    const t = setInterval(() => {
      if (i >= seq.length * 2) {
        clearInterval(t)
        setLit(null)
        setShowing(false)
        setStatus('repeat')
        return
      }
      const on = i % 2 === 0 ? seq[i / 2] : null
      setLit(on)
      if (on !== null) tone(LIGHTS[on].note, 260, 'triangle', 0.16)
      i++
    }, 340)
    return () => clearInterval(t)
    // seq is derived from pattern + round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, pattern, round])

  const press = (id: number) => {
    if (showing || status === 'done') return
    tone(LIGHTS[id].note, 200, 'triangle', 0.16)
    setLit(id)
    setTimeout(() => setLit((l) => (l === id ? null : l)), 180)
    const next = [...input, id]
    if (seq[next.length - 1] !== id) {
      setInput([])
      setStatus('wrong')
      fx.fail()
      setTimeout(() => {
        setStatus('watch')
        setShowing(true)
      }, 800)
      return
    }
    setInput(next)
    if (next.length < seq.length) return
    if (round < ROUNDS.length - 1) {
      // round cleared: next, longer pattern
      setStatus('watch')
      setTimeout(() => {
        setInput([])
        setRound(round + 1)
        setShowing(true)
      }, 700)
      return
    }
    setStatus('done')
    fx.win()
    setTimeout(onDone, 1200)
  }

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">The new board boots with a light-and-chime pattern. Watch it, then repeat it to confirm the handshake.</p>
      <div className="mx-auto grid max-w-sm grid-cols-4 gap-4 rounded-2xl bg-[#0a1322] p-4 shadow-[inset_0_6px_14px_rgba(0,0,0,0.8)]">
        {LIGHTS.map((l) => {
          const on = lit === l.id
          return (
            <motion.button
              key={l.id}
              onClick={() => press(l.id)}
              disabled={showing}
              aria-label={l.label}
              animate={{ y: on ? 4 : 0, scale: on ? 0.96 : 1 }}
              transition={{ duration: 0.08 }}
              className="relative aspect-square rounded-full disabled:cursor-default"
              style={{
                // glass dome: highlight, coloured body, dark rim; glows when lit
                background: `radial-gradient(circle at 35% 28%, rgba(255,255,255,${on ? 0.95 : 0.55}) 0 10%, ${on ? l.color : `${l.color}55`} 38%, ${on ? l.color : `${l.color}22`} 70%, #000 100%)`,
                boxShadow: on ? `0 0 34px ${l.color}, 0 0 0 3px #1b2638, 0 2px 0 5px #0a0f18` : `0 6px 0 3px #0a0f18, 0 0 0 3px #1b2638`,
              }}
            />
          )
        })}
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {seq.map((_, i) => (
          <span key={i} className={`h-1.5 w-6 rounded-full ${i < input.length ? 'bg-pine' : 'bg-white/15'}`} />
        ))}
      </div>
      <Status>
        {status === 'watch' && (
          <span className="text-frost/70">
            Round {round + 1}/{ROUNDS.length}: watch and listen…
          </span>
        )}
        {status === 'repeat' && (
          <span className="text-ice">
            Round {round + 1}/{ROUNDS.length} · your turn: {input.length}/{seq.length}
          </span>
        )}
        {status === 'wrong' && <span className="text-amber">Handshake failed. Watch again.</span>}
        {status === 'done' && <span className="text-pine">✓ Board online!</span>}
      </Status>
    </div>
  )
}
