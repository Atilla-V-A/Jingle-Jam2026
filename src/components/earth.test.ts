import { describe, expect, it } from 'vitest'
import { applyAction, createInitialState } from '../sim/engine'
import { earthStage } from './EarthProgress'

describe('earth progress', () => {
  it('starts smallest, grows one frame per finished job', () => {
    let s = createInitialState()
    expect(earthStage(s)).toBe(0)
    s = applyAction(s, 'nova', 'diagnose').state
    expect(earthStage(s)).toBe(1)
  })
  it('shows the biggest frame after departure', () => {
    const s = createInitialState()
    expect(earthStage({ ...s, mission: { ...s.mission, departed: true } })).toBe(9)
  })
})
