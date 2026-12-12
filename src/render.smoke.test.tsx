// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'
import { MinigameModal } from './minigames/MinigameModal'
import { ROOMS } from './rooms'
import { useMission } from './store/useMission'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
window.HTMLElement.prototype.scrollTo = () => {}
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never

let container: HTMLDivElement
function render(node: React.ReactNode) {
  container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(node))
  return { text: () => document.body.textContent ?? '', root }
}
afterEach(() => document.body.replaceChildren())

import { BEST } from './sim/fixtures'

describe('render smoke (client)', () => {
  it.each(ROOMS.map((r) => [r.id, r.label]))('room %s renders', (id) => {
    useMission.getState().reset()
    // Room pages follow ELF-1, so move it there first (the cockpit and its console need no trip).
    const loc = ROOMS.find((r) => r.id === id)!.location
    act(() => {
      if (loc !== 'hab') useMission.getState().travel(loc)
      useMission.getState().setRoom(id)
    })
    const { text } = render(<App />)
    if (id === 'launch') expect(text()).toContain('Departure checklist')
    else if (id === 'hab') expect(text()).toContain('To deadline')
    else if (id === 'observe') expect(text()).toContain('CORRIDOR')
    else expect(text()).toContain('Tasks in this room')
  })

  it.each(['diagnose', 'scan', 'power_fix', 'life_fast', 'attitude_fix', 'calibrate', 'dock_fix', 'verify', 'comms_fix'])('minigame %s renders', (a) => {
    const { text } = render(<MinigameModal botId="scout" actionId={a} onClose={() => {}} />)
    expect(text()).toContain('ON THE JOB')
  })

  it('HUD reflects a run; celebration after depart', async () => {
    useMission.getState().reset()
    const { text } = render(<App />)
    act(() => { useMission.getState().run('nova', 'diagnose') })
    expect(text()).toContain('345')
    act(() => { useMission.getState().travel('power') })
    expect(useMission.getState().state.mission.elapsed_min).toBe(25)
    act(() => {
      for (const st of BEST.slice(2)) {
        const m = useMission.getState()
        if ('travelTo' in st) m.travel(st.travelTo)
        else m.run(st.botId, st.actionId)
      }
    })
    act(() => { useMission.getState().depart(); useMission.getState().setRoom('launch') })
    await act(() => new Promise((r) => setTimeout(r, 600)))
    // the rocket flies home first; skip the trip to reach the celebration
    act(() => (container.querySelector('[aria-label="Skip the trip home"]') as HTMLButtonElement).click())
    await act(() => new Promise((r) => setTimeout(r, 600)))
    expect(text()).toContain('Merry Christmas')
    expect(text()).toContain('supermarket sale')
  })
})
