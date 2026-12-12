import { describe, expect, it } from 'vitest'
import {
  DATA,
  applyAction,
  applyTravel,
  checkLaunch,
  createInitialState,
  depart,
  formatUtc,
  previewPlan,
  shortestPath,
  simTime,
  validateAction,
  validateTravel,
} from './engine'
import type { ActionDelta, PlanStep } from './types'

import { BEST } from './fixtures'

const task = (botId: string, actionId: string): PlanStep => ({ botId, actionId })

const ECO = BEST.map((s) => ('actionId' in s && s.actionId === 'life_fast' ? task('patch', 'life_eco') : s))

describe('basics', () => {
  it('starts in the cockpit at 24 Dec 22:00 UTC', () => {
    const s = createInitialState()
    expect(s.location).toBe('hab')
    expect(formatUtc(simTime(s))).toBe('24 Dec 22:00 UTC')
  })

  it('diagnose (NOVA, no bot): 15 min, 30 O₂, no energy', () => {
    const { state } = applyAction(createInitialState(), 'nova', 'diagnose')
    expect(state.mission.elapsed_min).toBe(15)
    expect(state.resources.oxygen_units).toBe(470)
    expect(state.resources.energy_units).toBe(160)
  })

  it('does not mutate the source dataset', () => {
    applyAction(createInitialState(), 'nova', 'diagnose')
    expect(DATA.resources.energy_units).toBe(160)
    expect(DATA.mission.elapsed_min).toBe(0)
  })
})

describe('travel', () => {
  it('shortest path goes through the Power Core hub', () => {
    expect(shortestPath(createInitialState(), 'hab', 'dock')).toEqual({ path: ['hab', 'power', 'attitude', 'dock'], minutes: 30 })
    expect(shortestPath(createInitialState(), 'life', 'attitude')!.minutes).toBe(20)
  })

  it('costs time and oxygen, not energy', () => {
    const { state, delta } = applyTravel(createInitialState(), 'life')
    expect(delta.minutes).toBe(20)
    expect(state.location).toBe('life')
    expect(state.mission.elapsed_min).toBe(20)
    expect(state.resources.oxygen_units).toBe(460)
    expect(state.resources.energy_units).toBe(160)
  })

  it('rejects travelling to where you are, or unknown rooms', () => {
    expect(validateTravel(createInitialState(), 'hab').ok).toBe(false)
    expect(validateTravel(createInitialState(), 'mars').ok).toBe(false)
  })

  it('tasks only run in their own room', () => {
    const s = applyAction(createInitialState(), 'nova', 'diagnose').state
    const v = validateAction(s, 'scout', 'scan')
    expect(v.ok).toBe(false)
    expect(v.reasons.join()).toMatch(/ELF-1 is in Cockpit; this task is in Power Core \(10 min away\)/)
  })
})

describe('full routes', () => {
  it('best route: departs at 280 with 40 energy and 172.5 O₂', () => {
    const r = previewPlan(createInitialState(), BEST)
    expect(r.failedAt).toBeNull()
    expect(r.final.mission.elapsed_min).toBe(280)
    expect(r.final.resources.energy_units).toBe(40)
    expect(r.final.resources.oxygen_units).toBe(172.5)
    expect(checkLaunch(r.final).ready).toBe(true)
  })

  it('eco route: 305 min, more energy, less oxygen', () => {
    const r = previewPlan(createInitialState(), ECO)
    expect(r.failedAt).toBeNull()
    expect(r.final.mission.elapsed_min).toBe(305)
    expect(r.final.resources.energy_units).toBe(55)
    expect(r.final.resources.oxygen_units).toBe(122.5)
    expect(checkLaunch(r.final).ready).toBe(true)
  })

  it('life repair runs at the faulted rate during its own duration', () => {
    const r = previewPlan(createInitialState(), BEST.slice(0, 6))
    const life = r.steps[5].delta as ActionDelta
    expect(life.oxygenRate).toBe(2)
    expect(life.oxygen).toBe(60)
  })

  it('separation needs ELF-1 back in the cockpit', () => {
    const r = previewPlan(createInitialState(), BEST.slice(0, -1))
    const launch = checkLaunch(r.final)
    expect(launch.ready).toBe(false)
    expect(launch.items.filter((i) => !i.ok).map((i) => i.id)).toEqual(['location'])
  })

  it('depart sets arrival = sim time + 120', () => {
    const d = depart(previewPlan(createInitialState(), BEST).final)
    expect(d.mission.departed).toBe(true)
    expect(d.arrival_time).toBe('2026-12-25T04:40:00.000Z')
    expect(validateAction(d, 'spark', 'comms_fix').reasons).toContain('The capsule has already separated; the mission is over.')
  })

  it('depart refuses before requirements', () => {
    expect(() => depart(createInitialState())).toThrow()
    const failing = checkLaunch(createInitialState())
      .items.filter((i) => !i.ok)
      .map((i) => i.id)
    expect(failing).toEqual(['module_power', 'module_life', 'module_attitude', 'module_dock', 'action_verify'])
  })
})

describe('invalid commands cost nothing', () => {
  const inPower = () => previewPlan(createInitialState(), BEST.slice(0, 2)).final

  it('rejects wrong skill', () => {
    expect(validateAction(inPower(), 'spark', 'scan').reasons[0]).toMatch(/doesn't have the "diagnostics" skill/)
  })

  it('rejects missing dependency', () => {
    expect(validateAction(inPower(), 'spark', 'power_fix').reasons.join()).toMatch(/Do this first: "Scan the fuse bays"/)
  })

  it('rejects repeat', () => {
    const s = applyAction(inPower(), 'scout', 'scan').state
    expect(validateAction(s, 'scout', 'scan').ok).toBe(false)
  })

  it('rejects the exclusive alternative (eco after fast)', () => {
    const s = previewPlan(createInitialState(), BEST.slice(0, 6)).final
    expect(validateAction(s, 'patch', 'life_eco').reasons.join()).toMatch(/alternative was already used/)
  })

  it('rejects the clamp while attitude is broken', () => {
    const s = applyTravel(createInitialState(), 'dock').state
    s.completed_action_ids.push('calibrate')
    expect(validateAction(s, 'patch', 'dock_fix').reasons.join()).toMatch(/must be fixed first: Attitude control/)
  })

  it('rejects out of stock, low battery, low energy, past 360 min', () => {
    const s = applyAction(inPower(), 'scout', 'scan').state
    s.inventory.find((p) => p.id === 'part_fuse')!.quantity = 0
    s.bots.find((b) => b.id === 'spark')!.battery_units = 5
    s.resources.energy_units = 10
    s.mission.elapsed_min = 340
    const all = validateAction(s, 'spark', 'power_fix').reasons.join(' | ')
    expect(all).toMatch(/Out of stock/)
    expect(all).toMatch(/battery too low/)
    expect(all).toMatch(/Not enough station energy/)
    expect(all).toMatch(/Out of time/)
  })

  it('applyAction throws and leaves state untouched', () => {
    const s = createInitialState()
    const snapshot = JSON.stringify(s)
    expect(() => applyAction(s, 'spark', 'power_fix')).toThrow()
    expect(JSON.stringify(s)).toBe(snapshot)
  })

  it('previewPlan stops at the first invalid step', () => {
    const r = previewPlan(createInitialState(), [task('nova', 'diagnose'), task('scout', 'scan')])
    expect(r.failedAt).toBe(1)
    expect(r.final.mission.elapsed_min).toBe(15)
  })
})

describe('optional comms', () => {
  it('best route + comms at the end still launches, energy exactly at the minimum', () => {
    const r = previewPlan(createInitialState(), [...BEST, task('spark', 'comms_fix')])
    expect(r.failedAt).toBeNull()
    expect(r.final.mission.elapsed_min).toBe(300)
    expect(r.final.resources.energy_units).toBe(30)
    expect(r.final.bots.find((b) => b.id === 'spark')!.battery_units).toBe(5)
    expect(checkLaunch(r.final).ready).toBe(true)
  })
})

describe('free trip home', () => {
  it('the way back to the launch room costs nothing once every job is done', async () => {
    const { planRoute } = await import('./planner')
    const { jobsDone, travelMinutes } = await import('./engine')
    const s0 = createInitialState()
    expect(jobsDone(s0)).toBe(false)
    expect(travelMinutes(s0, 'power')).toBeGreaterThan(0)
    // run the best route up to (not including) the final trip home
    let s = s0
    for (const st of planRoute(s0).steps) {
      if ('travelTo' in st && jobsDone(s)) break
      s = 'travelTo' in st ? applyTravel(s, st.travelTo).state : applyAction(s, st.botId, st.actionId).state
    }
    expect(jobsDone(s)).toBe(true)
    expect(s.location).not.toBe('hab')
    const home = applyTravel(s, 'hab').state
    expect(home.mission.elapsed_min).toBe(s.mission.elapsed_min)
    expect(home.resources.oxygen_units).toBe(s.resources.oxygen_units)
  })
})
