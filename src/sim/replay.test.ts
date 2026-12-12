import { describe, expect, it } from 'vitest'
import { applyAction, applyTravel, createInitialState } from './engine'
import { buildReplay } from './replay'

describe('mission replay', () => {
  it('rebuilds who did what and the resources after each move', () => {
    const s0 = createInitialState()
    const s1 = applyAction(s0, 'nova', 'diagnose').state
    const s2 = applyTravel(s1, 'power').state
    const s3 = applyAction(s2, 'scout', 'scan').state
    const steps = buildReplay([s0, s1, s2], s3)
    expect(steps.map((x) => x.kind)).toEqual(['start', 'task', 'travel', 'task'])
    expect(steps[1].botId).toBe('nova')
    expect(steps[3].botId).toBe('scout')
    expect(steps[3].elapsed).toBe(s3.mission.elapsed_min)
    expect(steps[3].oxygen).toBe(s3.resources.oxygen_units)
    expect(steps[3].batteries.scout).toBe(s3.bots.find((b) => b.id === 'scout')!.battery_units)
  })
})
