import { checkLaunch, minutesLeft, oxygenRate } from '../sim/engine'
import type { SimState } from '../sim/types'
import { commsText, compareText, recommend, recommendedRoom, recommendText, statusText, warnings } from './advisor'

export interface NovaReply {
  text: string
  gotoRoom?: string
  source: 'rules' | 'llm' | 'offline'
}

const has = (q: string, words: string[]) => words.some((w) => q.includes(w))
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)]

/** When I can't answer (no matching rule and no free chat): park the question and bring us back to the mission. */
export const NOT_NOW = [
  "We can't focus on that right now. The crew needs us. Here's what matters:",
  "Good question, but not for tonight. Let's stay on the mission:",
  "I'll have to park that one; the clock is running. Back to work:",
  "That isn't something I can help with right now. Let's keep everyone breathing first:",
]

/** Keyword intents. Returns null when no rule matches (then the LLM, if configured, answers). */
export function ruleReply(s: SimState, input: string): NovaReply | null {
  const q = input.toLowerCase()

  if (has(q, ['fast', 'eco', 'filter', 'compare'])) return { text: compareText(s), source: 'rules', gotoRoom: 'life' }
  if (has(q, ['comms', 'family', 'message', 'signal'])) return { text: commsText(s), source: 'rules', gotoRoom: 'launch' }
  if (has(q, ['next', 'what now', 'what should', 'suggest', 'recommend', 'where']))
    return { text: recommendText(s), source: 'rules', gotoRoom: viewFor(recommendedRoom(s)) }
  if (has(q, ['status', 'report', 'summary', 'how are we'])) return { text: statusText(s), source: 'rules' }
  if (has(q, ['oxygen', 'o2', 'o₂', 'air', 'co2', 'co₂'])) {
    const r = s.resources
    return {
      source: 'rules',
      gotoRoom: 'life',
      text: `O₂ ${r.oxygen_units}. Burning ${oxygenRate(s)}/min right now (life support ${oxygenRate(s) === r.oxygen_rate_faulted_per_min ? 'broken' : 'fixed'}). Oxygen drains during tasks AND trips. We need at least ${r.minimum_oxygen_at_departure} at departure.`,
    }
  }
  if (has(q, ['energy', 'power', 'voltage']))
    return {
      source: 'rules',
      gotoRoom: 'power',
      text: `Station energy ${s.resources.energy_units}. Only tasks spend it; trips don't. We need at least ${s.resources.minimum_energy_at_departure} at departure. Bot batteries are separate.`,
    }
  if (has(q, ['bot', 'battery', 'spark', 'patch', 'scout']))
    return {
      source: 'rules',
      text:
        s.bots.map((b) => `• ${b.name}: ${b.battery_units} battery, skills: ${b.skills.join(', ')}`).join('\n') +
        '\nNo recharging: each task drains the bot you pick.',
    }
  if (has(q, ['launch', 'separat', 'depart', 'home', 'ready']))
    return {
      source: 'rules',
      gotoRoom: 'launch',
      text: checkLaunch(s)
        .items.map((i) => `${i.ok ? '✅' : '❌'} ${i.label} — ${i.detail}`)
        .join('\n'),
    }
  if (has(q, ['time', 'minute', 'clock', 'deadline']))
    return {
      source: 'rules',
      text: `Minute ${s.mission.elapsed_min}; ${minutesLeft(s)} min to the deadline. The clock only moves when you run a task or walk a corridor, never while you think.`,
    }
  if (has(q, ['risk', 'warning', 'danger', 'problem']))
    return { source: 'rules', text: warnings(s).join('\n') || 'The best route from here still gets everyone home.' }
  if (has(q, ['help', 'how to play', 'rules']))
    return {
      source: 'rules',
      text: 'Pick a room, travel there (each corridor costs 10 min), pick a bot on a task card and finish the short repair game. Tasks cost time, energy, battery and parts. Invalid commands cost nothing. Ask me "status", "next", "fast or eco?", "is comms needed?".',
    }
  return null
}

/** Maps a physical room to the view that shows it (the cockpit's tasks live in the launch view). */
const viewFor = (room?: string) => (room === 'hab' ? 'launch' : room)

/** Compact, factual state summary sent to the LLM. The LLM only talks; it never changes state. */
export function stateSummary(s: SimState): string {
  return JSON.stringify({
    elapsed_min: s.mission.elapsed_min,
    location: s.location,
    map: s.station_map,
    minutes_left: minutesLeft(s),
    departed: s.mission.departed,
    resources: s.resources,
    oxygen_rate_now: oxygenRate(s),
    bots: s.bots.map(({ name, battery_units, skills }) => ({ name, battery_units, skills })),
    inventory: s.inventory.map(({ id, quantity }) => ({ id, quantity })),
    modules: s.modules.map(({ id, name, status, health_percent, reading, nominal_reading, unit }) => ({
      id,
      name,
      status,
      health_percent,
      reading,
      nominal_reading,
      unit,
    })),
    completed: s.completed_action_ids,
    actions: s.repair_actions.map((a) => ({
      id: a.id,
      name: a.name,
      room: a.room_id,
      optional: !!a.optional,
      skill: a.required_skill,
      min: a.duration_min,
      energy: a.energy_cost,
      battery: a.battery_cost,
      parts: a.parts_required,
      depends_on: a.depends_on,
      exclusive_with: a.exclusive_with,
    })),
    logs: s.event_logs.map(({ module_id, severity, message }) => ({ module_id, severity, message })),
    recommendation: recommend(s),
    warnings: warnings(s),
  })
}

export async function askNova(s: SimState, input: string, history: { role: 'user' | 'assistant'; content: string }[]): Promise<NovaReply> {
  const rule = ruleReply(s, input)
  if (rule) return rule
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 12_000)
    const res = await fetch('/api/nova', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: input.slice(0, 500), state: stateSummary(s), history: history.slice(-6) }),
      signal: ctrl.signal,
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { text?: string }
    if (!data.text) throw new Error('empty')
    return { text: data.text, source: 'llm' }
  } catch {
    return {
      source: 'rules',
      text: `${pick(NOT_NOW)}\n${recommendText(s)}`,
    }
  }
}
