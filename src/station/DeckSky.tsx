import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'

/** Behind the deck's windows: the Milky Way, shooting stars, and a Tesla that drifts by somewhere new each time. */
export function DeckSky() {
  const layer = 'pointer-events-none absolute inset-0 h-full w-full select-none object-cover'
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#02040c]">
      <img src="/sky/deck-sky.webp" alt="" className="pointer-events-none absolute left-0 top-0 w-[1600px] select-none" draggable={false} />
      <img src="/sky/shooting-stars.gif" alt="" className={layer} draggable={false} />
      <TeslaFlyby />
    </div>
  )
}

/** One pass of the GIF: 130 frames × 60 ms. */
const PASS_MS = 7800
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/**
 * The Tesla GIF, restarted every pass with a fresh object URL (a GIF only restarts when its URL changes),
 * and moved, mirrored, tilted and sized at random, so it crosses a different part of the sky each time.
 */
function TeslaFlyby() {
  const [pass, setPass] = useState<{ url: string; x: number; y: number; flip: number; rot: number; scale: number } | null>(null)

  useEffect(() => {
    let blob: Blob | null = null
    let url = ''
    let timer: ReturnType<typeof setTimeout>
    let alive = true
    const next = () => {
      if (!alive || !blob) return
      if (url) URL.revokeObjectURL(url)
      url = URL.createObjectURL(blob)
      setPass({ url, x: rand(-520, 420), y: rand(-200, 160), flip: Math.random() < 0.5 ? -1 : 1, rot: rand(-18, 18), scale: rand(0.75, 1.25) })
      // a short gap of empty sky between passes
      timer = setTimeout(next, PASS_MS + rand(800, 4000))
    }
    fetch('/sky/tesla.gif')
      .then((r) => r.blob())
      .then((b) => {
        blob = b
        next()
      })
      .catch(() => {})
    return () => {
      alive = false
      clearTimeout(timer)
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  if (!pass) return null
  return (
    <img
      key={pass.url}
      src={pass.url}
      alt=""
      className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      style={{ transform: `translate(${pass.x}px, ${pass.y}px) rotate(${pass.rot}deg) scale(${pass.scale * pass.flip}, ${pass.scale})` }}
      draggable={false}
    />
  )
}

const PLANETS = [
  {
    id: 'moon',
    name: 'The Moon',
    src: '/sky/moon.png',
    x: 240,
    y: 330,
    size: 66,
    glow: 'rgba(230,236,255,0.85)',
    facts: ['384,400 km from Earth.', 'Its light reaches us in 1.3 seconds.', 'It always shows Earth the same face: it turns once per orbit.'],
  },
  {
    id: 'mars',
    name: 'Mars',
    src: '/sky/mars.png',
    x: 1330,
    y: 400,
    size: 58,
    glow: 'rgba(255,120,70,0.85)',
    facts: [
      'About 225 million km from Earth on average.',
      'A day there lasts 24 h 37 min. The red is rust: iron-oxide dust.',
      'A red Tesla Roadster has been drifting out past its orbit since 2018.',
    ],
  },
]

/** Moon and Mars in the deck windows: they glow, and a click shows a few facts. Stage px, front layer. */
export function DeckPlanets() {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      {PLANETS.map((p) => (
        <div key={p.id} className="absolute" style={{ left: p.x - p.size / 2, top: p.y - p.size / 2 }}>
          <motion.button
            onClick={() => setOpen((o) => (o === p.id ? null : p.id))}
            aria-label={`${p.name}: show facts`}
            aria-expanded={open === p.id}
            className="block cursor-pointer rounded-full"
            style={{ width: p.size, height: p.size }}
            animate={{ filter: [`drop-shadow(0 0 6px ${p.glow})`, `drop-shadow(0 0 18px ${p.glow})`, `drop-shadow(0 0 6px ${p.glow})`] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            whileHover={{ scale: 1.12 }}
          >
            <img src={p.src} alt="" className="h-full w-full select-none" draggable={false} />
          </motion.button>
          <AnimatePresence>
            {open === p.id && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className={`panel absolute top-1/2 w-[270px] -translate-y-1/2 p-3 text-[13px] leading-snug ${p.x > 800 ? 'right-full mr-4' : 'left-full ml-4'}`}
                role="dialog"
                aria-label={p.name}
              >
                <div className="flex items-center justify-between">
                  <b className="text-[15px] text-ice">{p.name}</b>
                  <button onClick={() => setOpen(null)} aria-label="Close" className="px-1 text-frost/60 hover:text-frost">
                    ✕
                  </button>
                </div>
                <ul className="mt-1.5 space-y-1 text-frost/85">
                  {p.facts.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </>
  )
}
