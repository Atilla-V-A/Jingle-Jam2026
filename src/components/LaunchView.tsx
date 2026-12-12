import { motion } from 'framer-motion'
import { checkLaunch } from '../sim/engine'
import { useMission } from '../store/useMission'

export function LaunchView() {
  const s = useMission((st) => st.state)
  const depart = useMission((st) => st.depart)
  const { ready, items } = checkLaunch(s)

  const okCount = items.filter((i) => i.ok).length
  return (
    <div className="space-y-4">
      <section className="panel px-3 py-2.5" aria-label="Dönüş kontrol listesi">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[15px] font-bold">🚀 Dönüş kontrol listesi</h1>
            <p className="text-[11px] text-frost/70">Ayrılış ancak tüm koşullar veriyle sağlanınca açılır.</p>
          </div>
          <div className="num text-2xl font-semibold">
            <span className={ready ? 'text-pine' : 'text-amber'}>{okCount}</span>
            <span className="text-frost/40">/{items.length}</span>
          </div>
        </div>

        {/* Two columns so all ten conditions and the button fit on the window without scrolling. */}
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {items.map((i, idx) => (
            <motion.li
              key={i.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.04 }}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[12px] ${i.ok ? 'border-pine/50 bg-pine/10' : 'border-holly/50 bg-holly/10'}`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden>{i.ok ? '✅' : '❌'}</span>
                <span className="truncate font-medium" title={i.label}>
                  {i.label}
                </span>
                <span className="sr-only">{i.ok ? 'sağlandı' : 'sağlanmadı'}</span>
              </span>
              <span className="num shrink-0 text-[11px] text-frost/75">{i.detail}</span>
            </motion.li>
          ))}
        </ul>

        <motion.button
          disabled={!ready}
          onClick={depart}
          whileHover={ready ? { scale: 1.02 } : {}}
          whileTap={ready ? { scale: 0.98 } : {}}
          className={`mt-2.5 w-full rounded-xl py-2.5 text-[14px] font-bold tracking-wide ${
            ready ? 'bg-gradient-to-r from-holly via-gold to-pine text-void shadow-[0_0_40px_rgba(255,215,106,0.45)]' : 'cursor-not-allowed bg-white/10 text-frost/40'
          }`}
        >
          {ready ? 'AYRILIŞI ONAYLA — EVE DÖNÜYORUZ 🎄' : `Ayrılış kilitli · ${items.length - okCount} koşul eksik`}
        </motion.button>
      </section>
    </div>
  )
}
