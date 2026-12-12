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
    <div className="flex flex-col gap-2">
      {/* Module status strip: one row, so the task cards stay in view on the window. */}
      <motion.section key={m.status} initial={{ opacity: 0.6 }} animate={{ opacity: 1 }} className={`panel border px-3 py-2 ${st.bg}`}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[15px] font-bold" title={meta.blurb}>
                {m.name}
              </h1>
              <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${st.bg} ${st.text}`} role="status">
                {st.icon} {st.label}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[12px] text-frost/70">
              <span>
                Sağlık <b className="num text-frost">%{m.health_percent}</b>
              </span>
              <div className="h-1.5 w-16 rounded-full bg-white/10">
                <motion.div className={`h-full rounded-full ${st.dot}`} animate={{ width: `${m.health_percent}%` }} />
              </div>
              <span className="num truncate">
                {m.metric}{' '}
                <b className={m.status === 'nominal' ? 'text-pine' : 'text-holly'}>
                  {m.reading} {m.unit}
                </b>
                <span className="text-frost/50">
                  {' '}
                  / {m.nominal_reading}
                </span>
              </span>
            </div>
          </div>
          <div className="w-[140px] shrink-0 rounded-md bg-void/40">
            <Sparkline s={s} m={m} />
          </div>
        </div>
        {logs.map((l) => (
          <p key={l.id} className="mt-1 truncate text-[11px]" title={l.message}>
            <span className="num text-frost/50">{l.timestamp.slice(11, 16)}</span>{' '}
            <span className={`font-bold uppercase ${SEV[l.severity]}`}>{l.severity}</span> <span className="text-frost/85">{l.message}</span>
          </p>
        ))}
      </motion.section>

      <section aria-label="Görevler">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold tracking-wide">Bu odadaki görevler</h2>
          <label className="flex items-center gap-1.5 text-[11px] text-frost/70">
            <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="accent-ice" />
            Mini oyunları atla
          </label>
        </div>
        {meta.actions.length === 0 ? (
          <p className="text-frost/60">Bu modülde onarım görevi yok.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {meta.actions.map((id) => (
              <TaskCard key={id} actionId={id} onStart={start} />
            ))}
          </div>
        )}
      </section>

      {pending && <MinigameModal {...pending} onClose={() => setPending(null)} />}
    </div>
  )
}
