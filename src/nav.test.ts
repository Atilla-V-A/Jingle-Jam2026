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
