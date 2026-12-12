import { applyAction, applyTravel, checkLaunch, getAction, isDone, isNominal, validateAction } from './engine'
import type { PlanStep, RepairAction, SimState } from './types'

/**
 * Route planner: finds the fastest sequence of trips + tasks from any state to a launch-ready
 * state in the cockpit. Powers the "spare time" bar, NOVA's next-step hint and the doomed-run
 * warning. The dependency graph is small (≈8 tasks, 5 rooms), so a plain depth-first search is enough.
 */

export type LifeChoice = 'life_fast' | 'life_eco' | 'any'

export interface RoutePlan {
  steps: PlanStep[]
  final: SimState
  /** True if the plan ends with every departure condition met. */
  ready: boolean
  departAt: number
}

export interface PlanOptions {
  life?: LifeChoice
  /** Optional task ids to include (e.g. comms_fix). */
  include?: string[]
}

/** First bot with the skill and enough battery; falls back to any bot with the skill. */
export function pickBot(s: SimState, actionId: string): string {
  const a = getAction(s, actionId)
  if (!a || a.required_skill === null) return 'nova'
  const withSkill = s.bots.filter((b) => b.skills.includes(a.required_skill!))
  return (withSkill.find((b) => b.battery_units >= a.battery_cost) ?? withSkill[0])?.id ?? ''
}

/** Tasks still needed for departure (+ requested optional ones), ignoring excluded alternatives. */
function needed(s: SimState, opts: PlanOptions): RepairAction[] {
  return s.repair_actions.filter((a) => {
    if (isDone(s, a.id)) return false
    if (a.optional && !opts.include?.includes(a.id)) return false
    if ((a.exclusive_with ?? []).some((x) => isDone(s, x))) return false
    if (opts.life && opts.life !== 'any' && (a.id === 'life_fast' || a.id === 'life_eco')) return a.id === opts.life
    return true
  })
}

function better(a: RoutePlan | null, b: RoutePlan): boolean {
  if (!a) return true
  if (a.ready !== b.ready) return b.ready
  return b.departAt < a.departAt
}

const cache = new WeakMap<SimState, Map<string, RoutePlan>>()

export function planRoute(s: SimState, opts: PlanOptions = {}): RoutePlan {
  const key = JSON.stringify(opts)
  const hit = cache.get(s)?.get(key)
  if (hit) return hit

  let best: RoutePlan | null = null
  const launchRoom = s.launch_requirements.launch_room

  const finish = (cur: SimState, steps: PlanStep[]) => {
    let final = cur
    const all = [...steps]
    if (final.location !== launchRoom && !final.mission.departed) {
      try {
        final = applyTravel(final, launchRoom).state
        all.push({ travelTo: launchRoom })
      } catch {
        /* out of time: plan stays not-ready */
      }
    }
    const plan: RoutePlan = { steps: all, final, ready: checkLaunch(final).ready, departAt: final.mission.elapsed_min }
    if (better(best, plan)) best = plan
  }

  const dfs = (cur: SimState, steps: PlanStep[]) => {
    if (best?.ready && cur.mission.elapsed_min >= best.departAt) return // can't beat it
    // Once fast or eco is done, needed() drops the other, so the pair counts once.
    const todo = needed(cur, opts)
    if (!todo.length) return finish(cur, steps)

    let progressed = false
    for (const a of todo) {
      if (a.depends_on.some((d) => !isDone(cur, d))) continue
      if ((a.required_nominal_modules ?? []).some((m) => !isNominal(cur, m))) continue
      let st = cur
      const path: PlanStep[] = []
      if (st.location !== a.room_id) {
        try {
          st = applyTravel(st, a.room_id).state
          path.push({ travelTo: a.room_id })
        } catch {
          continue
        }
      }
      const botId = pickBot(st, a.id)
      if (!validateAction(st, botId, a.id).ok) continue
      progressed = true
      dfs(applyAction(st, botId, a.id).state, [...steps, ...path, { botId, actionId: a.id }])
    }
    if (!progressed) finish(cur, steps) // stuck: record as a not-ready plan
  }

  dfs(s, [])
  const result = best!
  if (!cache.has(s)) cache.set(s, new Map())
  cache.get(s)!.set(key, result)
  return result
}

/** Spare minutes on the best route (negative or null = the run can't be won from here). */
export function spareMinutes(s: SimState, opts: PlanOptions = {}): number | null {
  const p = planRoute(s, opts)
  return p.ready ? s.mission.departure_deadline_min - p.departAt : null
}
