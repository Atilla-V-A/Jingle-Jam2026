import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { recommend } from '../nova/advisor'
import { BOT_STYLE } from '../rooms'
import { getAction, getPartName, skillLabel, validateAction } from '../sim/engine'
import { useMission } from '../store/useMission'

export function TaskCard({ actionId, onStart }: { actionId: string; onStart: (botId: string, actionId: string) => void }) {
  const s = useMission((st) => st.state)
  const run = useMission((st) => st.run)
  const [errors, setErrors] = useState<{ bot: string; reasons: string[] } | null>(null)
  const a = getAction(s, actionId)!
  const done = s.completed_action_ids.includes(a.id)
  const excluded = (a.exclusive_with ?? []).some((x) => s.completed_action_ids.includes(x))
  const missingDeps = a.depends_on.filter((d) => !s.completed_action_ids.includes(d))
  const rec = recommend(s)
  const recommended = rec?.actionId === a.id

  const pick = (botId: string) => {
    const v = validateAction(s, botId, a.id)
    if (!v.ok) {
      run(botId, a.id) // logs the rejection; consumes nothing
      setErrors({ bot: botId, reasons: v.reasons })
      return
    }
    setErrors(null)
    onStart(botId, a.id)
  }

  const parts = Object.entries(a.parts_required).map(([p, q]) => `${q}× ${getPartName(s, p)}`).join(', ')

  return (
    <motion.article
      layout
      className={`panel relative p-2.5 ${done ? 'border-pine/60' : excluded ? 'opacity-60' : recommended ? 'border-gold/70 shadow-[0_0_20px_rgba(255,215,106,0.15)]' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[13px] font-semibold leading-tight" title={a.id}>
          {a.name}
        </h3>
        {done && <span className="shrink-0 rounded-full bg-pine/20 px-1.5 py-0.5 text-[10px] font-bold text-pine">✓ Tamam</span>}
        {excluded && !done && <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-frost/70">Alternatif seçildi</span>}
        {recommended && !done && <span className="shrink-0 rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-gold">★ Miku önerisi</span>}
      </div>

      <dl className="num mt-1.5 flex flex-wrap gap-1 text-[11px]">
        {[
          ['⏱', `${a.duration_min} dk`, 'Süre'],
          ['⚡', a.energy_cost, 'Enerji'],
          ['🔋', a.battery_cost, 'Batarya'],
          ...(parts ? [['🧩', parts, 'Parça']] : []),
        ].map(([icon, val, label]) => (
          <div key={String(label)} className="flex gap-1 rounded-md bg-void/50 px-1.5 py-0.5" title={String(label)}>
            <dt aria-label={String(label)}>{icon}</dt>
            <dd className="font-sans font-semibold text-frost">{val}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-frost/70">
        <div>
          Yetenek: <b className="text-frost">{skillLabel(a.required_skill)}</b>
          {a.depends_on.length > 0 && (
            <>
              {' · '}Ön koşul:{' '}
              {a.depends_on.map((d) => (
                <span key={d} className={`mr-1 ${s.completed_action_ids.includes(d) ? 'text-pine' : 'text-amber'}`}>
                  {s.completed_action_ids.includes(d) ? '✓' : '○'} {getAction(s, d)?.name}
                </span>
              ))}
            </>
          )}
        </div>
        {a.exclusive_with && <div>Alternatifi: {a.exclusive_with.map((x) => getAction(s, x)?.name).join(', ')} (ikisinden biri)</div>}
        {a.required_nominal_modules && <div>Nominal olmalı: {a.required_nominal_modules.join(', ')}</div>}
      </div>

      {!done && !excluded && !s.mission.departed && (
        <div className="mt-2">
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Robot ata">
            {s.bots.map((b) => {
              const fits = b.skills.includes(a.required_skill)
              return (
                <button
                  key={b.id}
                  onClick={() => pick(b.id)}
                  className={`rounded-lg border px-1 py-1 text-[11px] leading-tight transition ${
                    fits ? 'border-ice/60 bg-ice/10 hover:bg-ice/20' : 'border-line bg-void/40 text-frost/50 hover:border-holly/50'
                  }`}
                  aria-label={`${b.name} ata${fits ? '' : ' (yetenek uymuyor)'}`}
                >
                  <div className={`font-bold ${fits ? BOT_STYLE[b.id].color : ''}`}>
                    {BOT_STYLE[b.id].emoji} {b.name}
                  </div>
                  <div className="num text-[10px] opacity-80">🔋 {b.battery_units}</div>
                </button>
              )
            })}
          </div>
          {missingDeps.length > 0 && <div className="mt-1 text-[11px] text-amber">🔒 Önce: {missingDeps.map((d) => getAction(s, d)?.name).join(', ')}</div>}
        </div>
      )}

      <AnimatePresence>
        {errors && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="mt-2 overflow-hidden rounded-lg border border-holly/60 bg-holly/10 p-2 text-[11px]"
          >
            <div className="font-bold text-holly">⛔ Reddedildi, kaynak harcanmadı</div>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-frost/90">
              {errors.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <button onClick={() => setErrors(null)} className="mt-1 text-frost/60 underline">
              Kapat
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
