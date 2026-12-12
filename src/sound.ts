/** Tiny synthesized sound effects (no audio files). Muting is remembered per browser. */

const KEY = 'aurora26-muted'
let ctx: AudioContext | null = null

export const isMuted = () => typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'
export const setMuted = (m: boolean) => localStorage.setItem(KEY, m ? '1' : '0')

function audio(): AudioContext | null {
  if (isMuted() || typeof AudioContext === 'undefined') return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Pneumatic sci-fi door: a falling hiss, then a soft mechanical thunk as it seals. */
export function playDoor() {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime
  const len = 0.85

  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const hiss = ac.createBufferSource()
  hiss.buffer = buf
  const band = ac.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.9
  band.frequency.setValueAtTime(2600, t)
  band.frequency.exponentialRampToValueAtTime(500, t + 0.7)
  const hissGain = ac.createGain()
  hissGain.gain.setValueAtTime(0.0001, t)
  hissGain.gain.exponentialRampToValueAtTime(0.3, t + 0.04)
  hissGain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  hiss.connect(band).connect(hissGain).connect(ac.destination)
  hiss.start(t)
  hiss.stop(t + len)

  const thunk = ac.createOscillator()
  thunk.type = 'sine'
  thunk.frequency.setValueAtTime(150, t + 0.36)
  thunk.frequency.exponentialRampToValueAtTime(48, t + 0.62)
  const thunkGain = ac.createGain()
  thunkGain.gain.setValueAtTime(0.0001, t + 0.36)
  thunkGain.gain.exponentialRampToValueAtTime(0.45, t + 0.38)
  thunkGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
  thunk.connect(thunkGain).connect(ac.destination)
  thunk.start(t + 0.36)
  thunk.stop(t + 0.75)
}

/** Short tone. Used by the mini-games for clicks, lights and feedback. */
export function tone(freq: number, ms = 120, type: OscillatorType = 'sine', gain = 0.18) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime
  const o = ac.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000)
  o.connect(g).connect(ac.destination)
  o.start(t)
  o.stop(t + ms / 1000 + 0.02)
}

export const sfx = {
  click: () => tone(900, 40, 'square', 0.06),
  pick: () => tone(520, 90, 'triangle'),
  ok: () => tone(880, 110, 'triangle'),
  fail: () => {
    tone(180, 160, 'sawtooth', 0.12)
    setTimeout(() => tone(140, 200, 'sawtooth', 0.12), 120)
  },
  /** Little sleigh-bell arpeggio for a finished task. */
  win: () => [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, 160, 'triangle', 0.14), i * 90)),
}
