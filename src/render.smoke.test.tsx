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

const FAST = [['scout','scan'],['spark','power_fix'],['patch','life_fast'],['spark','attitude_fix'],['scout','calibrate'],['patch','dock_fix'],['scout','verify']]

describe('render smoke (client)', () => {
  it.each(ROOMS.map((r) => [r.id, r.label]))('room %s renders', (id) => {
    useMission.getState().reset()
    act(() => useMission.getState().setRoom(id))
    const { text } = render(<App />)
    expect(text()).toContain('AURORA-26')
    if (id === 'launch') expect(text()).toContain('Dönüş kontrol listesi')
    else if (id === 'hab') expect(text()).toContain('Ayrılışa kalan')
    else expect(text()).toContain('Bu odadaki görevler')
  })

  it.each(['scan', 'power_fix', 'life_fast', 'calibrate', 'verify'])('minigame %s renders', (a) => {
    const { text } = render(<MinigameModal botId="scout" actionId={a} onClose={() => {}} />)
    expect(text()).toContain('GÖREVDE')
  })

  it('HUD reflects a run; celebration after depart', async () => {
    useMission.getState().reset()
    const { text } = render(<App />)
    act(() => { useMission.getState().run('scout', 'scan') })
    expect(text()).toContain('22:15')
    act(() => { for (const [b, a] of FAST.slice(1)) useMission.getState().run(b, a) })
    act(() => { useMission.getState().depart(); useMission.getState().setRoom('launch') })
    await act(() => new Promise((r) => setTimeout(r, 600)))
    expect(text()).toContain('Mutlu Noeller')
    expect(text()).toContain('Sıcak çikolatayı özledim')
  })
})
