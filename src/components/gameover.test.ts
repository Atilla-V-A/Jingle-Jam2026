import { describe, expect, it } from 'vitest'
import { applyTravel, createInitialState } from '../sim/engine'
import { lostReasons, missionLost } from './GameOver'

describe('game over', () => {
  it('is not lost at the start', () => {
    expect(missionLost(createInitialState())).toBe(false)
  })
  it('is lost once wandering the corridors has burnt the margin', () => {
    let s = createInitialState()
    let n = 0
    while (!missionLost(s) && n < 40) {
      s = applyTravel(s, n % 2 ? 'hab' : 'power').state
      n++
    }
    expect(missionLost(s)).toBe(true)
    expect(lostReasons(s).headline.length).toBeGreaterThan(10)
  })
})
