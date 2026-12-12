import { motion } from 'framer-motion'
import { checkLaunch } from '../sim/engine'
import { useMission } from '../store/useMission'
import { Celebration } from './Celebration'
import { NovaChat } from './NovaChat'

export function LaunchView() {
  const s = useMission((st) => st.state)
  const depart = useMission((st) => st.depart)
  const { ready, items } = checkLaunch(s)

  if (s.mission.departed) return <Celebration />

  const okCount = items.filter((i) => i.ok).length
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <section className="panel p-6" aria-label="Dönüş kontrol listesi">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">🚀 Dönüş kontrol listesi</h1>
            <p className="text-sm text-frost/70">Ayrılış ancak tüm koşullar veriyle sağlanınca açılır.</p>
          </div>
          <div className="num text-3xl font-semibold">
            <span className={ready ? 'text-pine' : 'text-amber'}>{okCount}</span>
            <span className="text-frost/40">/{items.length}</span>
          </div>
        </div>

        <ul className="mt-5 space-y-2">
          {items.map((i, idx) => (
            <motion.li
              key={i.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.04 }}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 ${i.ok ? 'border-pine/50 bg-pine/10' : 'border-holly/50 bg-holly/10'}`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden>{i.ok ? '✅' : '❌'}</span>
                <span className="font-medium">{i.label}</span>
                <span className="sr-only">{i.ok ? 'sağlandı' : 'sağlanmadı'}</span>
              </span>
              <span className="num text-sm text-frost/75">{i.detail}</span>
            </motion.li>
          ))}
        </ul>

        <motion.button
          disabled={!ready}
          onClick={depart}
          whileHover={ready ? { scale: 1.02 } : {}}
          whileTap={ready ? { scale: 0.98 } : {}}
          className={`mt-6 w-full rounded-2xl py-4 text-lg font-bold tracking-wide ${
            ready ? 'bg-gradient-to-r from-holly via-gold to-pine text-void shadow-[0_0_40px_rgba(255,215,106,0.45)]' : 'cursor-not-allowed bg-white/10 text-frost/40'
          }`}
        >
          {ready ? 'AYRILIŞI ONAYLA — EVE DÖNÜYORUZ 🎄' : `Ayrılış kilitli · ${items.length - okCount} koşul eksik`}
        </motion.button>
      </section>
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <NovaChat compact />
      </aside>
    </div>
  )
}
