import { describe, expect, it } from 'vitest'
import { applyAction, applyTravel, createInitialState, depart } from '../sim/engine'
import { BEST } from '../sim/fixtures'
import { novaMood } from './mood'

describe('novaMood', () => {
  it('starts calm', () => {
    expect(novaMood(createInitialState())).toBe('calm')
  })

  it('turns tense as resources run down on the best route, calm again after departure', () => {
    let s = createInitialState()
    const moods = BEST.map((st) => {
      s = 'travelTo' in st ? applyTravel(s, st.travelTo).state : applyAction(s, st.botId, st.actionId).state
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
