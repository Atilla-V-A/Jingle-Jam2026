import { motion } from 'framer-motion'
import { formatUtc, minutesLeft, oxygenRate, simTime } from '../sim/engine'
import { useMission } from '../store/useMission'
import { BOT_STYLE } from '../rooms'
import { DATA } from '../sim/engine'

function Meter(props: { label: string; value: number; max: number; min?: number; unit?: string; hint?: string; tone: string }) {
  const { label, value, max, min, unit, hint, tone } = props
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const low = min !== undefined && value < min
  return (
    <div className="min-w-[8.5rem] flex-1" title={hint}>
      <div className="flex items-baseline justify-between text-xs uppercase tracking-wider text-frost/70">
        <span>{label}</span>
        <motion.span key={value} initial={{ scale: 1.4, color: '#ffd76a' }} animate={{ scale: 1, color: low ? '#ff4d6d' : '#dff6ff' }} className="num text-sm font-semibold">
          {value}
          {unit}
        </motion.span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-white/10" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <motion.div className={`h-full rounded-full ${low ? 'bg-holly' : tone}`} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} />
        {min !== undefined && (
          <div className="absolute -top-1 h-4 w-0.5 bg-holly" style={{ left: `${(min / max) * 100}%` }} title={`Ayrılış için asgari ${min}`} />
        )}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-frost/60">{hint}</div>}
    </div>
  )
}

export function Hud() {
  const s = useMission((st) => st.state)
  const canUndo = useMission((st) => st.history.length > 0 && !st.state.mission.departed)
  const undo = useMission((st) => st.undo)
  const reset = useMission((st) => st.reset)
  const r = s.resources
  const left = minutesLeft(s)
  const rate = oxygenRate(s)

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-void/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-ice/30 to-pine/30 text-xl" aria-hidden>
            🎄
          </div>
          <div>
            <div className="text-sm font-bold tracking-[0.2em] text-ice">AURORA-26</div>
            <div className="num text-lg font-semibold leading-tight" aria-live="polite">
              {formatUtc(simTime(s))}
            </div>
          </div>
        </div>

        <Meter
          label="Ayrılışa kalan"
          value={left}
          max={s.mission.departure_deadline_min}
          unit=" dk"
          tone="bg-ice"
          hint={`Geçen ${s.mission.elapsed_min} / ${s.mission.departure_deadline_min} dk`}
        />
        <Meter label="Enerji" value={r.energy_units} max={DATA.resources.energy_units} min={r.minimum_energy_at_departure} tone="bg-gold" hint={`Asgari ${r.minimum_energy_at_departure}`} />
        <Meter
          label="Oksijen"
          value={r.oxygen_units}
          max={DATA.resources.oxygen_units}
          min={r.minimum_oxygen_at_departure}
          tone="bg-pine"
          hint={`${rate}/dk ${rate > 1 ? '· arızalı hız' : '· normal hız'}`}
        />

        <div className="flex gap-3" aria-label="Robot bataryaları">
          {s.bots.map((b) => {
            const max = DATA.bots.find((d) => d.id === b.id)!.battery_units
            return (
              <div key={b.id} className="text-center" title={`${b.name}: ${b.battery_units}/${max} batarya`}>
                <div className={`text-xs font-bold ${BOT_STYLE[b.id].color}`}>
                  {BOT_STYLE[b.id].emoji} {b.name}
                </div>
                <div className="num text-sm">
                  {b.battery_units}
                  <span className="text-frost/50">/{max}</span>
                </div>
              </div>
            )
          })}
        </div>

        <div className="ml-auto flex gap-2">
          <button
            onClick={undo}
            disabled={!canUndo}
            className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-ice disabled:cursor-not-allowed disabled:opacity-40"
          >
            ↶ Geri al
          </button>
          <button
            onClick={() => {
              if (s.mission.elapsed_min === 0 || confirm('Simülasyon başa dönsün mü?')) reset()
            }}
            className="rounded-lg border border-holly/60 px-3 py-1.5 text-sm text-holly hover:bg-holly/10"
          >
            ⟲ Sıfırla
          </button>
        </div>
      </div>
    </header>
  )
}
