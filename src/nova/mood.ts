import { DATA, minutesLeft } from '../sim/engine'
import { spareMinutes } from '../sim/planner'
import type { SimState } from '../sim/types'

export type NovaMood = 'calm' | 'tense'

/**
 * Miku's hologram mood. She stays calm while there is slack, and turns tense as
 * oxygen, energy or time run short, or the best route home stops having spare minutes.
 */
export function novaMood(s: SimState): NovaMood {
  if (s.mission.departed) return 'calm'
  const r = s.resources
  const start = DATA.resources
  if (r.oxygen_units < start.oxygen_units * 0.5) return 'tense'
  if (r.energy_units < start.energy_units * 0.5) return 'tense'
  if (minutesLeft(s) < s.mission.departure_deadline_min / 3) return 'tense'
  const spare = spareMinutes(s)
  if (spare === null || spare < 20) return 'tense'
  return 'calm'
}
