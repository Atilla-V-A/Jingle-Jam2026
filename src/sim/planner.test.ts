import { describe, expect, it } from 'vitest'
import { applyTravel, createInitialState, previewPlan } from './engine'
import { planRoute, spareMinutes } from './planner'

describe('route planner', () => {
  it('best route from the start: fast filter, departs at 280', () => {
    const p = planRoute(createInitialState())
    expect(p.ready).toBe(true)
    expect(p.departAt).toBe(280)
    expect(p.final.completed_action_ids).toContain('life_fast')
    expect(p.final.resources.oxygen_units).toBe(172.5)
    expect(p.final.resources.energy_units).toBe(40)
  })

  it('eco route is slower but saves energy', () => {
    const p = planRoute(createInitialState(), { life: 'life_eco' })
    expect(p.ready).toBe(true)
    expect(p.departAt).toBe(305)
    expect(p.final.resources.energy_units).toBe(55)
    expect(p.final.resources.oxygen_units).toBe(122.5)
  })

  it('a wasted trip shows up as lost spare time', () => {
    const s = createInitialState()
    const wasted = applyTravel(s, 'life').state // nothing doable there yet
    expect(spareMinutes(s)).toBe(80)
    expect(spareMinutes(wasted)).toBe(40)
  })

  it('leaving life support for last runs out of oxygen', () => {
    const r = previewPlan(createInitialState(), [
      { botId: 'nova', actionId: 'diagnose' },
      { travelTo: 'power' },
      { botId: 'scout', actionId: 'scan' },
      { botId: 'spark', actionId: 'power_fix' },
      { travelTo: 'attitude' },
      { botId: 'spark', actionId: 'attitude_fix' },
      { botId: 'scout', actionId: 'calibrate' },
      { travelTo: 'dock' },
      { botId: 'patch', actionId: 'dock_fix' },
    ])
    expect(r.failedAt).toBeNull()
    expect(planRoute(r.final).ready).toBe(false)
  })
})
