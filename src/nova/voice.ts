import { create } from 'zustand'
import { isMuted, tone } from '../sound'

/**
 * Miku's voice: the browser's own speech synthesis, pitched high and quick for a bright anime-idol sound.
 * (It only resembles a vocal-synth singer; it is not the licensed voicebank.) No files, no API, works offline.
 */
const KEY = 'aurora26-voice'

interface VoiceStore {
  on: boolean
  speaking: boolean
}
export const useVoice = create<VoiceStore>(() => ({
  on: typeof localStorage === 'undefined' || localStorage.getItem(KEY) !== '0',
  speaking: false,
}))

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function setVoiceOn(on: boolean) {
  localStorage.setItem(KEY, on ? '1' : '0')
  useVoice.setState({ on })
  if (!on) stopSpeaking()
}

/** Young, clear English voices first; names differ per OS and browser. */
const PREFERRED = [
  'Samantha',
  'Google US English',
  'Microsoft Aria',
  'Microsoft Jenny',
  'Karen',
  'Tessa',
  'Moira',
  'Google UK English Female',
  'Zira',
  'Victoria',
]

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  for (const name of PREFERRED) {
    const v = voices.find((x) => x.name.includes(name))
    if (v) return v
  }
  return voices.find((v) => v.lang.startsWith('en') && /female|woman/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith('en'))
}

/** Text as it should be read: no emoji, symbols spelled out, not too long. */
export function speakable(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/O₂/g, 'oxygen')
    .replace(/CO₂/g, 'C O 2')
    .replace(/→/g, ' to ')
    .replace(/[•*_#`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 420)
}

/** The utterance waiting behind the chirp; cleared so a cancelled line never starts late. */
let pending: ReturnType<typeof setTimeout> | undefined

export function stopSpeaking() {
  clearTimeout(pending)
  if (voiceSupported()) window.speechSynthesis.cancel()
  useVoice.setState({ speaking: false })
}

export function speak(text: string) {
  if (!voiceSupported() || isMuted() || !useVoice.getState().on) return
  const line = speakable(text)
  if (!line) return
  const synth = window.speechSynthesis
  clearTimeout(pending)
  synth.cancel()
  // a tiny two-note chirp before she talks
  tone(1320, 70, 'triangle', 0.08)
  setTimeout(() => tone(1760, 90, 'triangle', 0.07), 75)
  const u = new SpeechSynthesisUtterance(line)
  const v = pickVoice()
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-US'
  u.pitch = 1.9
  u.rate = 1.12
  u.volume = 0.95
  u.onstart = () => useVoice.setState({ speaking: true })
  u.onend = u.onerror = () => useVoice.setState({ speaking: false })
  pending = setTimeout(() => {
    synth.resume() // Chrome can leave the queue paused after a cancel
    synth.speak(u)
  }, 170)
}

// Voices load asynchronously in Chrome; touching the list starts the load.
if (voiceSupported()) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices()
}
