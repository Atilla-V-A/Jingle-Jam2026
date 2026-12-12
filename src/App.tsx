import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'
import { CommandView } from './components/CommandView'
import { Hud } from './components/Hud'
import { LaunchView } from './components/LaunchView'
import { Navbar } from './components/Navbar'
import { RoomView } from './components/RoomView'
import { useMission } from './store/useMission'

function Snow() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 8 + Math.random() * 10,
        dur: 12 + Math.random() * 18,
        delay: -Math.random() * 30,
        drift: (Math.random() - 0.5) * 120,
      })),
    [],
  )
  return (
    <div aria-hidden>
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            fontSize: f.size,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  )
}

export default function App() {
  const room = useMission((st) => st.room)

  return (
    <>
      <div className="starfield" aria-hidden />
      <Snow />
      <Hud />
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <AnimatePresence mode="wait">
          <motion.div key={room} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
            {room === 'hab' ? <CommandView /> : room === 'launch' ? <LaunchView /> : <RoomView roomId={room} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="pb-6 text-center text-xs text-frost/40">
        Jingle Web Jam · Aurora-26 kurgusal bir senaryodur · Simülasyon saati gerçek saatten bağımsızdır
      </footer>
    </>
  )
}
