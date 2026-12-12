import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { goTo, useNav } from './nav'
import { useMission } from './store/useMission'

describe('goTo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useMission.getState().reset()
    useNav.setState({ door: null, toast: null })
  })
  afterEach(() => vi.useRealTimers())

  it('moves ELF-1 through a door, then swaps the page behind the closed doors', () => {
    goTo('power')
    const m = useMission.getState()
    expect(m.state.location).toBe('power')
    expect(m.state.mission.elapsed_min).toBe(10)
    expect(useNav.getState().door).toMatchObject({ phase: 'closing', label: 'Power Core', minutes: 10 })
    expect(m.room).toBe('hab') // page not swapped yet
    vi.advanceTimersByTime(450)
    expect(useMission.getState().room).toBe('power')
    vi.advanceTimersByTime(100)
    expect(useNav.getState().door?.phase).toBe('opening')
    vi.advanceTimersByTime(500)
    expect(useNav.getState().door).toBeNull()
  })

  it('visits the observation deck from anywhere for free; ELF-1 stays put', () => {
    goTo('power')
    vi.advanceTimersByTime(1100)
    const before = useMission.getState().state
    expect(goTo('observe')).toBe(true)
    vi.advanceTimersByTime(1100)
    const m = useMission.getState()
    expect(m.room).toBe('observe')
    expect(m.state.location).toBe('power')
    expect(m.state.mission.elapsed_min).toBe(before.mission.elapsed_min)
    expect(m.state.resources.oxygen_units).toBe(before.resources.oxygen_units)
    // back to the room ELF-1 is in: still free
    goTo('power')
    vi.advanceTimersByTime(1100)
    expect(useMission.getState().room).toBe('power')
    expect(useMission.getState().state.mission.elapsed_min).toBe(before.mission.elapsed_min)
  })

  it('opens the console without a trip or door', () => {
    goTo('launch')
    expect(useMission.getState().room).toBe('launch')
    expect(useMission.getState().state.mission.elapsed_min).toBe(0)
    expect(useNav.getState().door).toBeNull()
  })

  it('refuses a trip past the deadline with a toast and spends nothing', () => {
    const s = structuredClone(useMission.getState().state)
    s.mission.elapsed_min = 355
    useMission.setState({ state: s })
    goTo('dock')
    expect(useMission.getState().state.location).toBe('hab')
    expect(useNav.getState().door).toBeNull()
    expect(useNav.getState().toast).toMatch(/deadline/)
  })
})
