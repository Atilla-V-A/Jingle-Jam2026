import { describe, expect, it } from 'vitest'
import {
  DATA,
  applyAction,
  checkLaunch,
  createInitialState,
  depart,
  formatUtc,
  previewPlan,
  simTime,
  validateAction,
} from './engine'
import type { PlanStep } from './types'

const step = (botId: string, actionId: string): PlanStep => ({ botId, actionId })

const FAST: PlanStep[] = [
  step('scout', 'scan'),
  step('spark', 'power_fix'),
  step('patch', 'life_fast'),
  step('spark', 'attitude_fix'),
  step('scout', 'calibrate'),
  step('patch', 'dock_fix'),
  step('scout', 'verify'),
]
const ECO = FAST.map((s) => (s.actionId === 'life_fast' ? step('patch', 'life_eco') : s))

describe('brief example (VERI_SETI.md)', () => {
  it('scout/scan from start: 212 energy, 430 O2, SCOUT 42, 15 min', () => {
    const { state } = applyAction(createInitialState(), 'scout', 'scan')
    expect(state.resources.energy_units).toBe(212)
    expect(state.resources.oxygen_units).toBe(430)
    expect(state.bots.find((b) => b.id === 'scout')!.battery_units).toBe(42)
    expect(state.mission.elapsed_min).toBe(15)
  })

  it('does not mutate the source dataset', () => {
    applyAction(createInitialState(), 'scout', 'scan')
    expect(DATA.resources.energy_units).toBe(220)
    expect(DATA.mission.elapsed_min).toBe(0)
  })

  it('sim clock starts at 24 Dec 22:00 UTC', () => {
    expect(formatUtc(simTime(createInitialState()))).toBe('24 Ara 22:00 UTC')
  })
})

describe('full plans', () => {
  it('fast path: 190 min, 70 energy, 190 O2, launch ready', () => {
    const r = previewPlan(createInitialState(), FAST)
    expect(r.failedAt).toBeNull()
    expect(r.final.mission.elapsed_min).toBe(190)
    expect(r.final.resources.energy_units).toBe(70)
    expect(r.final.resources.oxygen_units).toBe(190)
    expect(checkLaunch(r.final).ready).toBe(true)
  })

  it('eco path: 215 min, 87 energy, 140 O2, launch ready', () => {
    const r = previewPlan(createInitialState(), ECO)
    expect(r.failedAt).toBeNull()
    expect(r.final.mission.elapsed_min).toBe(215)
    expect(r.final.resources.energy_units).toBe(87)
    expect(r.final.resources.oxygen_units).toBe(140)
    expect(checkLaunch(r.final).ready).toBe(true)
  })

  it('life repair runs at faulted rate during its own duration', () => {
    const r = previewPlan(createInitialState(), FAST.slice(0, 3))
    const life = r.steps[2].delta!
    expect(life.oxygenRate).toBe(2)
    expect(life.oxygen).toBe(60)
  })

  it('delaying life support costs more oxygen', () => {
    const late: PlanStep[] = [
      step('scout', 'scan'),
      step('spark', 'power_fix'),
      step('spark', 'attitude_fix'),
      step('scout', 'calibrate'),
      step('patch', 'dock_fix'),
      step('patch', 'life_fast'),
      step('scout', 'verify'),
    ]
    const r = previewPlan(createInitialState(), late)
    expect(r.failedAt).toBeNull()
    expect(r.final.resources.oxygen_units).toBeLessThan(190)
    // 15+35+45+25+25+30 = 175 min at 2/min, verify 15 at 1/min
    expect(r.final.resources.oxygen_units).toBe(460 - 350 - 15)
  })

  it('depart sets arrival = sim time + 120', () => {
    const r = previewPlan(createInitialState(), FAST)
    const d = depart(r.final)
    expect(d.mission.departed).toBe(true)
    expect(d.arrival_time).toBe('2026-12-25T03:10:00.000Z')
    expect(validateAction(d, 'spark', 'comms_fix').reasons).toContain('Kapsül zaten ayrıldı; görev sona erdi.')
  })

  it('depart refuses before requirements', () => {
    expect(() => depart(createInitialState())).toThrow()
    const items = checkLaunch(createInitialState()).items
    expect(items.filter((i) => !i.ok).map((i) => i.id)).toEqual([
      'module_power',
      'module_life',
      'module_attitude',
      'module_dock',
      'action_verify',
    ])
  })
})

describe('invalid commands consume nothing', () => {
  it('rejects wrong skill', () => {
    const v = validateAction(createInitialState(), 'spark', 'scan')
    expect(v.ok).toBe(false)
    expect(v.reasons[0]).toMatch(/yeteneğine sahip değil/)
  })

  it('rejects missing dependency', () => {
    const v = validateAction(createInitialState(), 'spark', 'power_fix')
    expect(v.ok).toBe(false)
    expect(v.reasons.join()).toMatch(/Güç hattını tara/)
  })

  it('rejects repeat', () => {
    const s = applyAction(createInitialState(), 'scout', 'scan').state
    expect(validateAction(s, 'scout', 'scan').ok).toBe(false)
  })

  it('rejects exclusive alternative (life_eco after life_fast)', () => {
    const s = previewPlan(createInitialState(), FAST.slice(0, 3)).final
    const v = validateAction(s, 'patch', 'life_eco')
    expect(v.ok).toBe(false)
    expect(v.reasons.join()).toMatch(/Alternatif görev/)
  })

  it('rejects verify while modules are not nominal', () => {
    const s = createInitialState()
    s.completed_action_ids.push('dock_fix')
    const v = validateAction(s, 'scout', 'verify')
    expect(v.reasons.join()).toMatch(/nominal olmalı/)
  })

  it('rejects out of stock, low battery, low energy, over 360 min', () => {
    const s = applyAction(createInitialState(), 'scout', 'scan').state
    s.inventory.find((p) => p.id === 'part_fuse')!.quantity = 0
    s.bots.find((b) => b.id === 'spark')!.battery_units = 5
    s.resources.energy_units = 10
    s.mission.elapsed_min = 340
    const v = validateAction(s, 'spark', 'power_fix')
    expect(v.ok).toBe(false)
    const all = v.reasons.join(' | ')
    expect(all).toMatch(/Stok yetersiz/)
    expect(all).toMatch(/bataryası yetersiz/)
    expect(all).toMatch(/enerjisi yetersiz/)
    expect(all).toMatch(/Süre aşımı/)
  })

  it('applyAction throws and leaves state untouched', () => {
    const s = createInitialState()
    const snapshot = JSON.stringify(s)
    expect(() => applyAction(s, 'spark', 'power_fix')).toThrow()
    expect(JSON.stringify(s)).toBe(snapshot)
  })

  it('previewPlan stops at first invalid step', () => {
    const r = previewPlan(createInitialState(), [step('scout', 'scan'), step('patch', 'power_fix')])
    expect(r.failedAt).toBe(1)
    expect(r.final.mission.elapsed_min).toBe(15)
  })
})

describe('optional comms', () => {
  it('fast + comms still launches and fits SPARK battery (55/60)', () => {
    const plan = [...FAST.slice(0, 2), step('spark', 'comms_fix'), ...FAST.slice(2)]
    const r = previewPlan(createInitialState(), plan)
    expect(r.failedAt).toBeNull()
    expect(r.final.bots.find((b) => b.id === 'spark')!.battery_units).toBe(5)
    expect(r.final.mission.elapsed_min).toBe(210)
    expect(checkLaunch(r.final).ready).toBe(true)
  })
})
