import { describe, expect, it } from 'vitest'
import { applyAction, createInitialState, depart } from '../sim/engine'
import { novaMood } from './mood'

const FAST: [string, string][] = [
  ['scout', 'scan'],
  ['spark', 'power_fix'],
  ['patch', 'life_fast'],
  ['spark', 'attitude_fix'],
  ['scout', 'calibrate'],
  ['patch', 'dock_fix'],
  ['scout', 'verify'],
]

describe('novaMood', () => {
  it('starts calm', () => {
    expect(novaMood(createInitialState())).toBe('calm')
  })

  it('turns tense as resources run down, calm again after departure', () => {
    let s = createInitialState()
    const moods = FAST.map(([bot, action]) => {
      s = applyAction(s, bot, action).state
      return novaMood(s)
    })
    expect(moods[0]).toBe('calm')
    expect(moods.at(-1)).toBe('tense')
    expect(novaMood(depart(s))).toBe('calm')
  })

  it('is tense when oxygen is below half', () => {
    const s = createInitialState()
    s.resources.oxygen_units = 200
    expect(novaMood(s)).toBe('tense')
  })
})
