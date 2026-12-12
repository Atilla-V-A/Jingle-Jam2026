import raw from '../space_station.json'
import type {
  ActionDelta,
  Bot,
  LaunchItem,
  PlanStep,
  RepairAction,
  SimState,
  StationData,
  Validation,
} from './types'

export const DATA = raw as unknown as StationData

/** Fresh working copy. The imported dataset itself is never mutated. */
export function createInitialState(data: StationData = DATA): SimState {
  const copy = structuredClone(data)
  return { ...copy, completed_action_ids: [...copy.initial_state.completed_action_ids] }
}

export const getAction = (s: SimState, id: string) => s.repair_actions.find((a) => a.id === id)
export const getBot = (s: SimState, id: string) => s.bots.find((b) => b.id === id)
export const getModule = (s: SimState, id: string) => s.modules.find((m) => m.id === id)
export const getPartName = (s: SimState, id: string) => s.inventory.find((p) => p.id === id)?.name ?? id

export const isNominal = (s: SimState, moduleId: string) => getModule(s, moduleId)?.status === 'nominal'

/** O₂ per minute right now: faulted rate until life support is nominal. */
export function oxygenRate(s: SimState): number {
  return isNominal(s, 'life')
    ? s.resources.oxygen_rate_restored_per_min
    : s.resources.oxygen_rate_faulted_per_min
}

export function simTime(s: SimState): Date {
  return new Date(Date.parse(s.meta.as_of) + s.mission.elapsed_min * 60_000)
}

export function formatUtc(d: Date): string {
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${d.getUTCDate()} Ara ${hh}:${mm} UTC`
}

export const minutesLeft = (s: SimState) => s.mission.departure_deadline_min - s.mission.elapsed_min

const actionName = (s: SimState, id: string) => getAction(s, id)?.name ?? id
const moduleName = (s: SimState, id: string) => getModule(s, id)?.name ?? id

/**
 * Checks every rule from VERI_SETI.md "Ortak simülasyon mantığı" step 3.
 * Collects all failing reasons so the UI can explain them together.
 */
export function validateAction(s: SimState, botId: string, actionId: string): Validation {
  const action = getAction(s, actionId)
  const bot = getBot(s, botId)
  if (!action) return { ok: false, reasons: [`Bilinmeyen görev: "${actionId}".`] }
  if (!bot) return { ok: false, reasons: [`Bilinmeyen robot: "${botId}".`] }

  const reasons: string[] = []

  if (s.mission.departed) reasons.push('Kapsül zaten ayrıldı; görev sona erdi.')
  if (s.completed_action_ids.includes(action.id))
    reasons.push(`"${action.name}" zaten tamamlandı; aynı görev ikinci kez uygulanamaz.`)

  if (!bot.skills.includes(action.required_skill))
    reasons.push(`${bot.name} bu görev için gereken "${skillLabel(action.required_skill)}" yeteneğine sahip değil.`)

  const missingDeps = action.depends_on.filter((d) => !s.completed_action_ids.includes(d))
  if (missingDeps.length)
    reasons.push(`Önce tamamlanmalı: ${missingDeps.map((d) => `"${actionName(s, d)}"`).join(', ')}.`)

  const notNominal = (action.required_nominal_modules ?? []).filter((m) => !isNominal(s, m))
  if (notNominal.length)
    reasons.push(`Şu modüller nominal olmalı: ${notNominal.map((m) => moduleName(s, m)).join(', ')}.`)

  const conflicts = (action.exclusive_with ?? []).filter((x) => s.completed_action_ids.includes(x))
  if (conflicts.length)
    reasons.push(`Alternatif görev zaten uygulandı: ${conflicts.map((c) => `"${actionName(s, c)}"`).join(', ')}.`)

  for (const [partId, qty] of Object.entries(action.parts_required)) {
    const have = s.inventory.find((p) => p.id === partId)?.quantity ?? 0
    if (have < qty) reasons.push(`Stok yetersiz: ${getPartName(s, partId)} (gerekli ${qty}, mevcut ${have}).`)
  }

  if (bot.battery_units < action.battery_cost)
    reasons.push(`${bot.name} bataryası yetersiz (gerekli ${action.battery_cost}, mevcut ${bot.battery_units}).`)

  if (s.resources.energy_units < action.energy_cost)
    reasons.push(`İstasyon enerjisi yetersiz (gerekli ${action.energy_cost}, mevcut ${s.resources.energy_units}).`)

  const end = s.mission.elapsed_min + action.duration_min
  if (end > s.mission.departure_deadline_min)
    reasons.push(
      `Süre aşımı: görev ${end}. dakikada biter, son ayrılış ${s.mission.departure_deadline_min}. dakika.`,
    )

  return { ok: reasons.length === 0, reasons }
}

/** Applies a valid command. Throws on invalid input: callers validate first. */
export function applyAction(s: SimState, botId: string, actionId: string): { state: SimState; delta: ActionDelta } {
  const v = validateAction(s, botId, actionId)
  if (!v.ok) throw new Error(v.reasons.join(' '))

  const next = structuredClone(s)
  const action = getAction(next, actionId)!
  const bot = getBot(next, botId)!

  // Rate is read before module updates: the life repair itself runs at the old rate.
  const rate = oxygenRate(next)
  const before = next.resources.oxygen_units
  next.resources.oxygen_units = Math.max(0, before - action.duration_min * rate)

  next.mission.elapsed_min += action.duration_min
  next.resources.energy_units -= action.energy_cost
  bot.battery_units -= action.battery_cost
  bot.status = 'idle'
  for (const [partId, qty] of Object.entries(action.parts_required)) {
    const part = next.inventory.find((p) => p.id === partId)!
    part.quantity -= qty
  }

  const restored: string[] = []
  for (const [moduleId, status] of Object.entries(action.module_updates)) {
    const m = getModule(next, moduleId)
    if (!m) continue
    m.status = status
    if (status === 'nominal') {
      m.health_percent = 100
      m.reading = m.nominal_reading
      restored.push(moduleId)
    }
  }
  next.completed_action_ids.push(action.id)

  return {
    state: next,
    delta: {
      actionId,
      botId,
      minutes: action.duration_min,
      energy: action.energy_cost,
      oxygen: before - next.resources.oxygen_units,
      oxygenRate: rate,
      battery: action.battery_cost,
      parts: { ...action.parts_required },
      modulesRestored: restored,
    },
  }
}

export function checkLaunch(s: SimState): { ready: boolean; items: LaunchItem[] } {
  const r = s.resources
  const req = s.launch_requirements
  const items: LaunchItem[] = []

  items.push({
    id: 'capsule',
    label: 'Kapsül hazır ve ayrılmamış',
    ok: s.mission.capsule_status === 'ready' && !s.mission.departed,
    detail: s.mission.departed ? 'Kapsül ayrıldı' : `Durum: ${s.mission.capsule_status}`,
  })
  for (const id of req.required_module_ids) {
    const m = getModule(s, id)!
    items.push({
      id: `module_${id}`,
      label: `${m.name} nominal`,
      ok: m.status === 'nominal',
      detail: `${m.status} · sağlık %${m.health_percent}`,
    })
  }
  for (const id of req.required_completed_action_ids) {
    items.push({
      id: `action_${id}`,
      label: `"${actionName(s, id)}" tamamlandı`,
      ok: s.completed_action_ids.includes(id),
      detail: s.completed_action_ids.includes(id) ? 'Tamamlandı' : 'Bekliyor',
    })
  }
  const unsafe = s.crew.filter((c) => c.status !== req.crew_status)
  items.push({
    id: 'crew',
    label: 'Tüm mürettebat güvende',
    ok: unsafe.length === 0,
    detail: unsafe.length ? `${unsafe.length} kişi güvende değil` : `${s.crew.length}/${s.crew.length} güvende`,
  })
  items.push({
    id: 'energy',
    label: `Enerji ≥ ${r.minimum_energy_at_departure}`,
    ok: r.energy_units >= r.minimum_energy_at_departure,
    detail: `${r.energy_units} birim`,
  })
  items.push({
    id: 'oxygen',
    label: `Oksijen ≥ ${r.minimum_oxygen_at_departure}`,
    ok: r.oxygen_units >= r.minimum_oxygen_at_departure,
    detail: `${r.oxygen_units} birim`,
  })
  const limit = s.mission.departure_deadline_min + s.mission.return_duration_min
  const total = s.mission.elapsed_min + s.mission.return_duration_min
  items.push({
    id: 'time',
    label: 'Noel sabahı 06:00 UTC öncesi varış',
    ok: total <= limit,
    detail: `Geçen ${s.mission.elapsed_min} + dönüş ${s.mission.return_duration_min} = ${total} / ${limit} dk`,
  })

  return { ready: items.every((i) => i.ok), items }
}

export function depart(s: SimState): SimState {
  const { ready } = checkLaunch(s)
  if (!ready) throw new Error('Ayrılış koşulları sağlanmadı.')
  const next = structuredClone(s)
  next.mission.departed = true
  next.arrival_time = new Date(simTime(next).getTime() + next.mission.return_duration_min * 60_000).toISOString()
  return next
}

export interface PlanResult {
  steps: { step: PlanStep; ok: boolean; reasons: string[]; delta?: ActionDelta }[]
  final: SimState
  failedAt: number | null
}

/** Runs a command sequence with the same rules, without touching the live state. */
export function previewPlan(s: SimState, plan: PlanStep[]): PlanResult {
  let cur = s
  const steps: PlanResult['steps'] = []
  for (let i = 0; i < plan.length; i++) {
    const step = plan[i]
    const v = validateAction(cur, step.botId, step.actionId)
    if (!v.ok) {
      steps.push({ step, ok: false, reasons: v.reasons })
      return { steps, final: cur, failedAt: i }
    }
    const { state, delta } = applyAction(cur, step.botId, step.actionId)
    steps.push({ step, ok: true, reasons: [], delta })
    cur = state
  }
  return { steps, final: cur, failedAt: null }
}

export function eligibleBots(s: SimState, action: RepairAction): Bot[] {
  return s.bots.filter((b) => b.skills.includes(action.required_skill))
}

export function skillLabel(skill: string): string {
  return (
    { electrical: 'elektrik', mechanical: 'mekanik', diagnostic: 'teşhis', calibration: 'kalibrasyon' }[skill] ?? skill
  )
}
