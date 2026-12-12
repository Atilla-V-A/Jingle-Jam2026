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

  return (
    <motion.article
      layout
      className={`panel relative p-4 ${done ? 'border-pine/60' : excluded ? 'opacity-60' : recommended ? 'border-gold/70 shadow-[0_0_20px_rgba(255,215,106,0.15)]' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{a.name}</h3>
          <div className="num text-[11px] text-frost/50">{a.id}</div>
        </div>
        {done && <span className="rounded-full bg-pine/20 px-2 py-0.5 text-xs font-bold text-pine">✓ Tamamlandı</span>}
        {excluded && !done && <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-frost/70">Alternatif seçildi</span>}
        {recommended && !done && <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs font-bold text-gold">★ NOVA önerisi</span>}
      </div>

      <dl className="num mt-3 grid grid-cols-4 gap-2 text-center text-xs">
        {[
          ['⏱', `${a.duration_min} dk`, 'Süre'],
          ['⚡', a.energy_cost, 'Enerji'],
          ['🔋', a.battery_cost, 'Batarya'],
          ['🧩', Object.keys(a.parts_required).length ? Object.entries(a.parts_required).map(([p, q]) => `${q}× ${getPartName(s, p)}`).join(', ') : '—', 'Parça'],
        ].map(([icon, val, label]) => (
          <div key={String(label)} className="rounded-lg bg-void/50 px-1 py-1.5">
            <dt className="text-frost/50">
              {icon} {label}
            </dt>
            <dd className="mt-0.5 font-sans font-semibold text-frost">{val}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 space-y-1 text-xs text-frost/70">
        <div>
          Gerekli yetenek: <b className="text-frost">{skillLabel(a.required_skill)}</b>
        </div>
        {a.depends_on.length > 0 && (
          <div>
            Ön koşul:{' '}
            {a.depends_on.map((d) => (
              <span key={d} className={`mr-1 ${s.completed_action_ids.includes(d) ? 'text-pine' : 'text-amber'}`}>
                {s.completed_action_ids.includes(d) ? '✓' : '○'} {getAction(s, d)?.name}
              </span>
            ))}
          </div>
        )}
        {a.exclusive_with && <div>Alternatifi: {a.exclusive_with.map((x) => getAction(s, x)?.name).join(', ')} (ikisinden biri)</div>}
        {a.required_nominal_modules && <div>Nominal olmalı: {a.required_nominal_modules.join(', ')}</div>}
      </div>

      {!done && !excluded && !s.mission.departed && (
        <div className="mt-4">
          <div className="mb-1.5 text-xs uppercase tracking-wider text-frost/60">Robot ata</div>
          <div className="grid grid-cols-3 gap-2">
            {s.bots.map((b) => {
              const fits = b.skills.includes(a.required_skill)
              return (
                <button
                  key={b.id}
                  onClick={() => pick(b.id)}
                  className={`rounded-xl border px-2 py-2 text-sm transition ${
                    fits ? 'border-ice/60 bg-ice/10 hover:bg-ice/20' : 'border-line bg-void/40 text-frost/50 hover:border-holly/50'
                  }`}
                  aria-label={`${b.name} ata${fits ? '' : ' (yetenek uymuyor)'}`}
                >
                  <div className={`font-bold ${fits ? BOT_STYLE[b.id].color : ''}`}>
                    {BOT_STYLE[b.id].emoji} {b.name}
                  </div>
                  <div className="num text-[11px]">🔋 {b.battery_units}</div>
                </button>
              )
            })}
          </div>
          {missingDeps.length > 0 && <div className="mt-2 text-xs text-amber">🔒 Kilitli: önce {missingDeps.map((d) => getAction(s, d)?.name).join(', ')}</div>}
        </div>
      )}

      <AnimatePresence>
        {errors && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="mt-3 overflow-hidden rounded-xl border border-holly/60 bg-holly/10 p-3 text-sm"
          >
            <div className="font-bold text-holly">⛔ Komut reddedildi — hiçbir kaynak harcanmadı</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-frost/90">
              {errors.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <button onClick={() => setErrors(null)} className="mt-2 text-xs text-frost/60 underline">
              Kapat
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
