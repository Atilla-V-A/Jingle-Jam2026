import { getAction, roomName } from './engine'
import type { SimState } from './types'

/** One move of the run, with where every resource stood right after it. */
export interface ReplayStep {
  kind: 'start' | 'task' | 'travel' | 'depart'
  /** Bot id for a task ('nova' when Miku ran it herself). */
  botId?: string
  actionId?: string
  title: string
  room: string
  minutes: number
  elapsed: number
  energy: number
  oxygen: number
  batteries: Record<string, number>
}

const snapshot = (s: SimState) => ({
  elapsed: s.mission.elapsed_min,
  energy: s.resources.energy_units,
  oxygen: s.resources.oxygen_units,
  batteries: Object.fromEntries(s.bots.map((b) => [b.id, b.battery_units])),
})

/**
 * The whole run as a list of steps, rebuilt from the store's undo history (the state before every move)
 * plus the current state. A task's bot is the one whose battery dropped; none dropped means Miku did it.
 */
export function buildReplay(history: SimState[], current: SimState): ReplayStep[] {
  const states = [...history, current]
  const first = states[0]
  const steps: ReplayStep[] = [
    { kind: 'start', title: 'Christmas Eve: alarms everywhere', room: roomName(first, first.location), minutes: 0, ...snapshot(first) },
  ]
  for (let i = 1; i < states.length; i++) {
    const a = states[i - 1]
    const b = states[i]
    const minutes = b.mission.elapsed_min - a.mission.elapsed_min
    if (b.mission.departed && !a.mission.departed) {
      steps.push({ kind: 'depart', title: 'Capsule separated: heading home', room: roomName(b, b.location), minutes, ...snapshot(b) })
    } else if (b.completed_action_ids.length > a.completed_action_ids.length) {
      const actionId = b.completed_action_ids[b.completed_action_ids.length - 1]
      const bot = b.bots.find((x) => x.battery_units < (a.bots.find((y) => y.id === x.id)?.battery_units ?? x.battery_units))
      steps.push({
        kind: 'task',
        botId: bot?.id ?? 'nova',
        actionId,
        title: getAction(b, actionId)?.name ?? actionId,
        room: roomName(b, b.location),
        minutes,
        ...snapshot(b),
      })
    } else if (b.location !== a.location) {
      steps.push({ kind: 'travel', title: `Flies to ${roomName(b, b.location)}`, room: roomName(b, b.location), minutes, ...snapshot(b) })
    }
  }
  return steps
}
