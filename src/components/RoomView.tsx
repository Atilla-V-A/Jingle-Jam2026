import { motion } from 'framer-motion'
import { useState } from 'react'
import { MinigameModal } from '../minigames/MinigameModal'
import { roomById, STATUS_STYLE } from '../rooms'
import { getModule } from '../sim/engine'
import { useMission } from '../store/useMission'
import { Sparkline } from './Sparkline'
import { TaskCard } from './TaskCard'

const SEV: Record<string, string> = { critical: 'text-holly', warning: 'text-amber', info: 'text-ice' }

export function RoomView({ roomId }: { roomId: string }) {
  const s = useMission((st) => st.state)
  const skip = useMission((st) => st.skipMinigames)
  const run = useMission((st) => st.run)
  const setSkip = useMission((st) => st.setSkipMinigames)
  const [pending, setPending] = useState<{ botId: string; actionId: string } | null>(null)
  const meta = roomById(roomId)!
  const m = getModule(s, roomId)!
  const st = STATUS_STYLE[m.status]
  const logs = s.event_logs.filter((l) => l.module_id === roomId)

  const start = (botId: string, actionId: string) => (skip ? run(botId, actionId) : setPending({ botId, actionId }))

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <motion.section key={m.status} initial={{ opacity: 0.6 }} animate={{ opacity: 1 }} className={`panel border p-3 ${st.bg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden>
                {meta.icon}
              </span>
              <div>
                <h1 className="text-lg font-bold">{m.name}</h1>
                <p className="text-sm text-frost/70">{meta.blurb}</p>
              </div>
            </div>
            <div className={`rounded-xl border px-3 py-1.5 text-sm font-bold ${st.bg} ${st.text}`} role="status">
              {st.icon} {st.label}
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.4fr]">
            <div>
              <div className="text-xs uppercase tracking-wider text-frost/60">Sağlık</div>
              <div className="num text-xl font-semibold">%{m.health_percent}</div>
              <div className="mt-1 h-2 rounded-full bg-white/10">
                <motion.div className={`h-full rounded-full ${st.dot}`} animate={{ width: `${m.health_percent}%` }} />
              </div>
              <div className="mt-4 text-xs uppercase tracking-wider text-frost/60">Sensör · {m.metric}</div>
              <div className="num text-xl">
                <span className={m.status === 'nominal' ? 'text-pine' : 'text-holly'}>
                  {m.reading} {m.unit}
                </span>
                <span className="text-sm text-frost/50">
                  {' '}
                  / hedef {m.nominal_reading} {m.unit}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-void/40 p-2">
              <Sparkline s={s} m={m} />
            </div>
          </div>

          {logs.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm">
              {logs.map((l) => (
                <li key={l.id} className="flex gap-2">
                  <span className="num text-xs text-frost/50">{l.timestamp.slice(11, 16)}</span>
                  <span className={`text-xs font-bold uppercase ${SEV[l.severity]}`}>{l.severity}</span>
                  <span className="text-frost/85">{l.message}</span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>

        <section aria-label="Görevler">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Bu odadaki görevler</h2>
            <label className="flex items-center gap-2 text-xs text-frost/70">
              <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="accent-ice" />
              Mini oyunları atla
            </label>
          </div>
          {meta.actions.length === 0 ? (
            <p className="text-frost/60">Bu modülde onarım görevi yok.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {meta.actions.map((id) => (
                <TaskCard key={id} actionId={id} onStart={start} />
              ))}
            </div>
          )}
        </section>
      </div>


      {pending && <MinigameModal {...pending} onClose={() => setPending(null)} />}
    </div>
  )
}
