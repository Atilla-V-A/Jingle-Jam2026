/** Reference routes for tests and demos. */
import type { PlanStep } from './types'

const task = (botId: string, actionId: string): PlanStep => ({ botId, actionId })
const go = (travelTo: string): PlanStep => ({ travelTo })

/** The intended best route: 310 min, 40 energy, 157.5 O₂ left. */
export const BEST: PlanStep[] = [
  task('nova', 'diagnose'),
  go('power'),
  task('scout', 'scan'),
  task('spark', 'power_fix'),
  go('life'),
  task('patch', 'life_fast'),
  go('attitude'),
  task('spark', 'attitude_fix'),
  task('scout', 'calibrate'),
  go('dock'),
  task('patch', 'dock_fix'),
  task('scout', 'verify'),
  go('hab'),
]
