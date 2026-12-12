import { remainingPlan } from './advisor'
import { checkLaunch, DATA, minutesLeft, previewPlan } from '../sim/engine'
import type { SimState } from '../sim/types'

export type NovaMood = 'calm' | 'tense'

/**
 * NOVA's hologram mood. She stays calm while there is slack, and turns tense as
 * resources and time run short or the remaining plan stops being launch-ready.
 */
export function novaMood(s: SimState): NovaMood {
  if (s.mission.departed) return 'calm'
  const r = s.resources
  const start = DATA.resources
  if (r.oxygen_units < start.oxygen_units * 0.5) return 'tense'
  if (r.energy_units < start.energy_units * 0.5) return 'tense'
  if (minutesLeft(s) < s.mission.departure_deadline_min / 3) return 'tense'
  const plan = previewPlan(s, remainingPlan(s))
  if (plan.failedAt !== null || !checkLaunch(plan.final).ready) return 'tense'
  return 'calm'
}
