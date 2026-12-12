import raw from '../space_station.json'
import type { ActionDelta, Bot, LaunchItem, PlanStep, RepairAction, SimState, StationData, TravelDelta, Validation } from './types'

export const DATA = raw as unknown as StationData

/** Pseudo bot id for tasks NOVA runs itself (required_skill: null). */
export const NOVA_BOT = 'nova'

/** Fresh working copy. The imported dataset itself is never mutated. */
export function createInitialState(data: StationData = DATA): SimState {
  const copy = structuredClone(data)
  return {
    ...copy,
    completed_action_ids: [...copy.initial_state.completed_action_ids],
    location: copy.station_map.start_room,
  }
}

export const getAction = (s: SimState, id: string) => s.repair_actions.find((a) => a.id === id)
export const getBot = (s: SimState, id: string) => s.bots.find((b) => b.id === id)
export const getModule = (s: SimState, id: string) => s.modules.find((m) => m.id === id)
export const getPartName = (s: SimState, id: string) => s.inventory.find((p) => p.id === id)?.name ?? id
export const roomName = (s: SimState, id: string) => s.station_map.rooms.find((r) => r.id === id)?.name ?? id

export const isNominal = (s: SimState, moduleId: string) => getModule(s, moduleId)?.status === 'nominal'
export const isDone = (s: SimState, actionId: string) => s.completed_action_ids.includes(actionId)

/** O₂ per minute right now: faulted rate until life support is nominal. */
export function oxygenRate(s: SimState): number {
  return isNominal(s, 'life') ? s.resources.oxygen_rate_restored_per_min : s.resources.oxygen_rate_faulted_per_min
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function simTime(s: SimState): Date {
  return new Date(Date.parse(s.meta.as_of) + s.mission.elapsed_min * 60_000)
}

export function formatUtc(d: Date): string {
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${d.getUTCDate()} Dec ${hh}:${mm} UTC`
}

export const minutesLeft = (s: SimState) => s.mission.departure_deadline_min - s.mission.elapsed_min

const actionName = (s: SimState, id: string) => getAction(s, id)?.name ?? id
const moduleName = (s: SimState, id: string) => getModule(s, id)?.name ?? id

/* ---------------- travel ---------------- */

/** Shortest corridor route (Dijkstra; the map is tiny). Null if unreachable. */
export function shortestPath(s: SimState, from: string, to: string): { path: string[]; minutes: number } | null {
  const rooms = s.station_map.rooms.map((r) => r.id)
  if (!rooms.includes(from) || !rooms.includes(to)) return null
  const dist: Record<string, number> = Object.fromEntries(rooms.map((r) => [r, Infinity]))
  const prev: Record<string, string | null> = {}
  dist[from] = 0
  const open = new Set(rooms)
  while (open.size) {
    const cur = [...open].reduce((a, b) => (dist[a] <= dist[b] ? a : b))
    open.delete(cur)
    if (cur === to || dist[cur] === Infinity) break
    for (const c of s.station_map.corridors) {
      const nb = c.a === cur ? c.b : c.b === cur ? c.a : null
      if (!nb || !open.has(nb)) continue
      if (dist[cur] + c.minutes < dist[nb]) {
        dist[nb] = dist[cur] + c.minutes
        prev[nb] = cur
      }
    }
  }
  if (dist[to] === Infinity) return null
  const path = [to]
  while (path[0] !== from) path.unshift(prev[path[0]]!)
  return { path, minutes: dist[to] }
}

/** Every job the departure needs is finished (required tasks done, required modules fixed). */
export function jobsDone(s: SimState): boolean {
  const req = s.launch_requirements
  return req.required_completed_action_ids.every((id) => isDone(s, id)) && req.required_module_ids.every((id) => isNominal(s, id))
}

/**
 * Corridor minutes for a trip. Game rule: once every job is done, the way back to the launch room
 * (the cockpit, and the observation deck next to it) is free: no time, no oxygen.
 */
export function travelMinutes(s: SimState, to: string): number | null {
  const route = shortestPath(s, s.location, to)
  if (!route) return null
  return jobsDone(s) && to === s.launch_requirements.launch_room ? 0 : route.minutes
}

export function validateTravel(s: SimState, to: string): Validation {
  const reasons: string[] = []
  const route = shortestPath(s, s.location, to)
  if (s.mission.departed) reasons.push('The capsule has already separated.')
  if (!route) reasons.push(`Unknown or unreachable room: "${to}".`)
  else if (to === s.location) reasons.push(`ELF-1 is already in ${roomName(s, to)}.`)
  else if (s.mission.elapsed_min + travelMinutes(s, to)! > s.mission.departure_deadline_min)
    reasons.push(`The trip takes ${route.minutes} min and would pass the departure deadline.`)
  return { ok: reasons.length === 0, reasons }
}

/** Moves ELF-1 along the shortest route. Time passes and O₂ drains (free once every job is done, see travelMinutes). */
export function applyTravel(s: SimState, to: string): { state: SimState; delta: TravelDelta } {
  const v = validateTravel(s, to)
  if (!v.ok) throw new Error(v.reasons.join(' '))
  const route = shortestPath(s, s.location, to)!
  const minutes = travelMinutes(s, to)!
  const next = structuredClone(s)
  const before = next.resources.oxygen_units
  next.resources.oxygen_units = round1(Math.max(0, before - minutes * oxygenRate(next)))
  next.mission.elapsed_min += minutes
  next.location = to
  return {
    state: next,
    delta: { from: s.location, to, path: route.path, minutes, oxygen: round1(before - next.resources.oxygen_units) },
  }
}

/* ---------------- tasks ---------------- */

/** Every reason a task can't run right now. Collected together so the UI can explain them at once. */
export function validateAction(s: SimState, botId: string, actionId: string): Validation {
  const action = getAction(s, actionId)
  if (!action) return { ok: false, reasons: [`Unknown task: "${actionId}".`] }
  const byNova = action.required_skill === null
  const bot = byNova ? null : getBot(s, botId)
  if (!byNova && !bot) return { ok: false, reasons: [`Unknown bot: "${botId}".`] }

  const reasons: string[] = []

  if (s.mission.departed) reasons.push('The capsule has already separated; the mission is over.')
  if (isDone(s, action.id)) reasons.push(`"${action.name}" is already done.`)

  if (s.location !== action.room_id) {
    const route = shortestPath(s, s.location, action.room_id)
    reasons.push(`ELF-1 is in ${roomName(s, s.location)}; this task is in ${roomName(s, action.room_id)}${route ? ` (${route.minutes} min away)` : ''}.`)
  }

  if (bot && action.required_skill && !bot.skills.includes(action.required_skill))
    reasons.push(`${bot.name} doesn't have the "${skillLabel(action.required_skill)}" skill this task needs.`)

  const missingDeps = action.depends_on.filter((d) => !isDone(s, d))
  if (missingDeps.length) reasons.push(`Do this first: ${missingDeps.map((d) => `"${actionName(s, d)}"`).join(', ')}.`)

  const notNominal = (action.required_nominal_modules ?? []).filter((m) => !isNominal(s, m))
  if (notNominal.length) reasons.push(`These systems must be fixed first: ${notNominal.map((m) => moduleName(s, m)).join(', ')}.`)

  const conflicts = (action.exclusive_with ?? []).filter((x) => isDone(s, x))
  if (conflicts.length) reasons.push(`The alternative was already used: ${conflicts.map((c) => `"${actionName(s, c)}"`).join(', ')}.`)

  for (const [partId, qty] of Object.entries(action.parts_required)) {
    const have = s.inventory.find((p) => p.id === partId)?.quantity ?? 0
    if (have < qty) reasons.push(`Out of stock: ${getPartName(s, partId)} (need ${qty}, have ${have}).`)
  }

  if (bot && bot.battery_units < action.battery_cost) reasons.push(`${bot.name} battery too low (need ${action.battery_cost}, have ${bot.battery_units}).`)

  if (s.resources.energy_units < action.energy_cost) reasons.push(`Not enough station energy (need ${action.energy_cost}, have ${s.resources.energy_units}).`)

  const end = s.mission.elapsed_min + action.duration_min
  if (end > s.mission.departure_deadline_min)
    reasons.push(`Out of time: the task would end at minute ${end}; the deadline is minute ${s.mission.departure_deadline_min}.`)

  return { ok: reasons.length === 0, reasons }
}

/** Applies a valid command. Throws on invalid input: callers validate first. */
export function applyAction(s: SimState, botId: string, actionId: string): { state: SimState; delta: ActionDelta } {
  const v = validateAction(s, botId, actionId)
  if (!v.ok) throw new Error(v.reasons.join(' '))

  const next = structuredClone(s)
  const action = getAction(next, actionId)!
  const bot = action.required_skill === null ? null : getBot(next, botId)!

  // Rate is read before module updates: the life repair itself runs at the old rate.
  const rate = oxygenRate(next)
  const before = next.resources.oxygen_units
  next.resources.oxygen_units = round1(Math.max(0, before - action.duration_min * rate))

  next.mission.elapsed_min += action.duration_min
  next.resources.energy_units -= action.energy_cost
  if (bot) {
    bot.battery_units -= action.battery_cost
    bot.status = 'idle'
  }
  for (const [partId, qty] of Object.entries(action.parts_required)) {
    next.inventory.find((p) => p.id === partId)!.quantity -= qty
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
      botId: bot ? botId : NOVA_BOT,
      minutes: action.duration_min,
      energy: action.energy_cost,
      oxygen: round1(before - next.resources.oxygen_units),
      oxygenRate: rate,
      battery: bot ? action.battery_cost : 0,
      parts: { ...action.parts_required },
      modulesRestored: restored,
    },
  }
}

/* ---------------- departure ---------------- */

export function checkLaunch(s: SimState): { ready: boolean; items: LaunchItem[] } {
  const r = s.resources
  const req = s.launch_requirements
  const items: LaunchItem[] = []

  items.push({
    id: 'capsule',
    label: 'Capsule ready and still attached',
    ok: s.mission.capsule_status === 'ready' && !s.mission.departed,
    detail: s.mission.departed ? 'Separated' : `Status: ${s.mission.capsule_status}`,
  })
  for (const id of req.required_module_ids) {
    const m = getModule(s, id)!
    items.push({ id: `module_${id}`, label: `${m.name} fixed`, ok: m.status === 'nominal', detail: `${m.status} · health ${m.health_percent}%` })
  }
  for (const id of req.required_completed_action_ids) {
    items.push({ id: `action_${id}`, label: `"${actionName(s, id)}" done`, ok: isDone(s, id), detail: isDone(s, id) ? 'Done' : 'Pending' })
  }
  const unsafe = s.crew.filter((c) => c.status !== req.crew_status)
  items.push({
    id: 'crew',
    label: 'All crew safe',
    ok: unsafe.length === 0,
    detail: unsafe.length ? `${unsafe.length} not safe` : `${s.crew.length}/${s.crew.length} safe`,
  })
  items.push({
    id: 'energy',
    label: `Energy ≥ ${r.minimum_energy_at_departure}`,
    ok: r.energy_units >= r.minimum_energy_at_departure,
    detail: `${r.energy_units} units`,
  })
  items.push({
    id: 'oxygen',
    label: `Oxygen ≥ ${r.minimum_oxygen_at_departure}`,
    ok: r.oxygen_units >= r.minimum_oxygen_at_departure,
    detail: `${r.oxygen_units} units`,
  })
  items.push({
    id: 'location',
    label: `ELF-1 at the ${roomName(s, req.launch_room)} console`,
    ok: s.location === req.launch_room,
    detail: `In ${roomName(s, s.location)}`,
  })
  const limit = s.mission.departure_deadline_min + s.mission.return_duration_min
  const total = s.mission.elapsed_min + s.mission.return_duration_min
  items.push({
    id: 'time',
    label: 'Home before 06:00 UTC Christmas morning',
    ok: total <= limit,
    detail: `${s.mission.elapsed_min} elapsed + ${s.mission.return_duration_min} trip = ${total} / ${limit} min`,
  })

  return { ready: items.every((i) => i.ok), items }
}

export function depart(s: SimState): SimState {
  if (!checkLaunch(s).ready) throw new Error('Departure conditions not met.')
  const next = structuredClone(s)
  next.mission.departed = true
  next.arrival_time = new Date(simTime(next).getTime() + next.mission.return_duration_min * 60_000).toISOString()
  return next
}

/* ---------------- plans ---------------- */

export interface PlanResult {
  steps: { step: PlanStep; ok: boolean; reasons: string[]; delta?: ActionDelta | TravelDelta }[]
  final: SimState
  failedAt: number | null
}

/** Runs a command sequence (tasks and trips) with the same rules, without touching the live state. */
export function previewPlan(s: SimState, plan: PlanStep[]): PlanResult {
  let cur = s
  const steps: PlanResult['steps'] = []
  for (let i = 0; i < plan.length; i++) {
    const step = plan[i]
    const v = 'travelTo' in step ? validateTravel(cur, step.travelTo) : validateAction(cur, step.botId, step.actionId)
    if (!v.ok) {
      steps.push({ step, ok: false, reasons: v.reasons })
      return { steps, final: cur, failedAt: i }
    }
    const r = 'travelTo' in step ? applyTravel(cur, step.travelTo) : applyAction(cur, step.botId, step.actionId)
    steps.push({ step, ok: true, reasons: [], delta: r.delta })
    cur = r.state
  }
  return { steps, final: cur, failedAt: null }
}

export function eligibleBots(s: SimState, action: RepairAction): Bot[] {
  return action.required_skill ? s.bots.filter((b) => b.skills.includes(action.required_skill!)) : []
}

export function skillLabel(skill: string | null): string {
  if (!skill) return 'Miku'
  return { electrical: 'electrical', mechanical: 'mechanical', diagnostic: 'diagnostics', calibration: 'calibration' }[skill] ?? skill
}
