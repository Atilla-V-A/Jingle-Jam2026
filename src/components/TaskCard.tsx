import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { recommend } from '../nova/advisor'
import { BOT_STYLE, NOVA_STYLE } from '../rooms'
import { getAction, getPartName, NOVA_BOT, skillLabel, validateAction } from '../sim/engine'
import { useMission } from '../store/useMission'
import { TaskLogo } from '../station/TaskLogos'
import { NextArrow } from '../station/NextMark'

export function TaskCard({ actionId, onStart }: { actionId: string; onStart: (botId: string, actionId: string) => void }) {
  const s = useMission((st) => st.state)
  const run = useMission((st) => st.run)
  const [errors, setErrors] = useState<{ bot: string; reasons: string[] } | null>(null)
  const a = getAction(s, actionId)!
  const done = s.completed_action_ids.includes(a.id)
  const excluded = (a.exclusive_with ?? []).some((x) => s.completed_action_ids.includes(x))
  const missingDeps = a.depends_on.filter((d) => !s.completed_action_ids.includes(d))
  const rec = recommend(s)
  const recommended = rec?.kind === 'task' && rec.actionId === a.id
  const byNova = a.required_skill === null

  const pick = (botId: string) => {
    const v = validateAction(s, botId, a.id)
    if (!v.ok) {
      run(botId, a.id) // logs the rejection; costs nothing
      setErrors({ bot: botId, reasons: v.reasons })
      return
    }
    setErrors(null)
    onStart(botId, a.id)
  }

  const parts = Object.entries(a.parts_required)
    .map(([p, q]) => `${q}× ${getPartName(s, p)}`)
    .join(', ')

  const cardClickable = byNova && !done && !excluded && !s.mission.departed

  return (
    <motion.article
      layout
      onClick={cardClickable ? () => pick(NOVA_BOT) : undefined}
      className={`panel relative p-2.5 ${done ? 'border-pine/60' : excluded ? 'opacity-60' : recommended ? 'border-gold/70 shadow-[0_0_20px_rgba(255,215,106,0.15)]' : ''} ${cardClickable ? 'cursor-pointer hover:border-ice hover:bg-ice/5' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight" title={a.id}>
          <TaskLogo id={a.id} size={26} className="shrink-0" />
          {a.name}
        </h3>
        {done && <span className="shrink-0 rounded-full bg-pine/20 px-1.5 py-0.5 text-[10px] font-bold text-pine">✓ Done</span>}
        {excluded && !done && <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-frost/70">Alternative chosen</span>}
        {recommended && !done && <span className="shrink-0 rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-gold">★ Suggested</span>}
      </div>

      <dl className="num mt-1.5 flex flex-wrap gap-1 text-[11px]">
        {[
          ['⏱', `${a.duration_min} min`, 'Time'],
          ['⚡', a.energy_cost, 'Energy'],
          ['🔋', a.battery_cost, 'Battery'],
          ...(parts ? [['🧩', parts, 'Part']] : []),
        ].map(([icon, val, label]) => (
          <div key={String(label)} className="flex gap-1 rounded-md bg-void/50 px-1.5 py-0.5" title={String(label)}>
            <dt aria-label={String(label)}>{icon}</dt>
            <dd className="font-sans font-semibold text-frost">{val}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-frost/70">
        <div>
          {byNova ? 'Run by' : 'Skill'}: <b className="text-frost">{byNova ? 'Miku' : skillLabel(a.required_skill)}</b>
          {a.optional && <span className="ml-1.5 rounded-full bg-violet/20 px-1.5 py-px text-violet">optional</span>}
          {a.depends_on.length > 0 && (
            <>
              {' · '}Requires:{' '}
              {a.depends_on.map((d) => (
                <span key={d} className={`mr-1 ${s.completed_action_ids.includes(d) ? 'text-pine' : 'text-amber'}`}>
                  {s.completed_action_ids.includes(d) ? '✓' : '○'} {getAction(s, d)?.name}
                </span>
              ))}
            </>
          )}
        </div>
        {a.exclusive_with && <div>Alternative: {a.exclusive_with.map((x) => getAction(s, x)?.name).join(', ')} (pick one)</div>}
        {a.required_nominal_modules && <div>Fixed first: {a.required_nominal_modules.join(', ')}</div>}
      </div>

      {!done && !excluded && !s.mission.departed && (
        <div className="mt-2">
          {byNova ? (
            <button
              onClick={(e) => {
                e.stopPropagation()
                pick(NOVA_BOT)
              }}
              className="relative w-full rounded-lg border border-ice/60 bg-ice/10 px-2 py-1.5 text-[12px] font-bold hover:bg-ice/20"
            >
              <span className={NOVA_STYLE.color}>{NOVA_STYLE.emoji} Run with Miku</span>
              {recommended && <NextArrow size={18} gap={2} />}
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Assign a bot">
              {s.bots.map((b) => {
                const fits = b.skills.includes(a.required_skill!)
                return (
                  <button
                    key={b.id}
                    onClick={() => pick(b.id)}
                    className={`relative rounded-lg border px-1 py-1 text-[11px] leading-tight transition ${
                      fits ? 'border-ice/60 bg-ice/10 hover:bg-ice/20' : 'border-line bg-void/40 text-frost/50 hover:border-holly/50'
                    }`}
                    aria-label={`Assign ${b.name}${fits ? '' : ' (wrong skill)'}`}
                  >
                    <div className={`font-bold ${fits ? BOT_STYLE[b.id].color : ''}`}>
                      {BOT_STYLE[b.id].emoji} {b.name}
                    </div>
                    <div className="num text-[10px] opacity-80">🔋 {b.battery_units}</div>
                    {recommended && rec.botId === b.id && <NextArrow size={18} gap={2} />}
                  </button>
                )
              })}
            </div>
          )}
          {missingDeps.length > 0 && <div className="mt-1 text-[11px] text-amber">🔒 First: {missingDeps.map((d) => getAction(s, d)?.name).join(', ')}</div>}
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
            <div className="font-bold text-holly">⛔ Rejected: nothing was spent</div>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-frost/90">
              {errors.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <button onClick={() => setErrors(null)} className="mt-1 text-frost/60 underline">
              Close
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
