import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { setVoiceOn, useVoice } from '../nova/voice'
import { isMuted, setMuted } from '../sound'
import { useMission } from '../store/useMission'
import { NovaAvatar } from './NovaChat'

const CHAPTERS = [
  {
    tag: 'CHAPTER 1 · THE CRISIS',
    title: 'Christmas Eve on Aurora-26',
    text: 'A sudden solar storm struck Aurora-26 Station, knocking out power, attitude control, and communications—just hours before the crew’s return window.',
  },
  {
    tag: 'CHAPTER 2 · HOW WE HELP',
    title: 'Miku & the Repair Bots',
    text: 'I am Miku, your station AI. Together we will pilot ELF-1 with bots SPARK, PATCH, and SCOUT to diagnose the faults, repair the systems, and separate the capsule before 06:00 UTC.',
  },
  {
    tag: 'CHAPTER 3 · THE RULES',
    title: 'Every Move Counts',
    text: 'Every trip to another room costs time and oxygen, so plan your route carefully. Ready to bring the crew home for Christmas?',
  },
]

/**
 * English storytelling intro shown at the start of every new game, narrated by Miku, with a Skip button.
 * The narration is pre-recorded (public/voice/story_N.m4a, made once with a Miku voice model), so it needs
 * no network or API at play time. It opens on a title card: browsers only play sound after the player has
 * clicked something, so "Begin" is that click and the narration starts with chapter 1.
 */
let clip: HTMLAudioElement | null = null
function stopClip() {
  clip?.pause()
  clip = null
}
export function StoryIntro() {
  const dismiss = useMission((st) => st.dismissStory)
  const [step, setStep] = useState(-1)
  const voiceOn = useVoice((v) => v.on)
  const [muted, setM] = useState(isMuted)
  const narrate = voiceOn && !muted
  const chapter = CHAPTERS[Math.max(0, step)]
  const last = step === CHAPTERS.length - 1

  useEffect(() => {
    if (step < 0 || !narrate) return
    stopClip()
    clip = new Audio(`/voice/story_${step + 1}.m4a`)
    clip.play().catch(() => {}) // a missing file or a blocked autoplay just means no narration
    return stopClip
  }, [step, narrate])

  const toggleNarration = () => {
    if (narrate) {
      setVoiceOn(false)
      return
    }
    setMuted(false)
    setM(false)
    setVoiceOn(true)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopClip()
        dismiss()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dismiss])

  const skip = () => {
    stopClip()
    dismiss()
  }

  const next = () => {
    if (last) skip()
    else setStep((s) => s + 1)
  }

  return (
    <motion.div
      role="dialog"
      aria-label="Mission Story Intro"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-void/90 p-6 backdrop-blur-md"
    >
      <div className="panel relative w-full max-w-2xl border-ice/60 p-6 shadow-[0_0_50px_rgba(155,231,255,0.25)]">
        {/* top right: narration on/off next to Skip */}
        <div className="absolute right-4 top-4 flex gap-2">
          <button
            onClick={toggleNarration}
            aria-pressed={narrate}
            aria-label={narrate ? 'Narration on. Turn it off' : 'Narration off. Turn it on'}
            title={narrate ? 'Narration on' : 'Narration off'}
            className="rounded-lg border border-line bg-void/70 px-2.5 py-1 text-[12px] font-bold text-frost/80 hover:border-ice"
          >
            {narrate ? '🔊 Narration on' : '🔇 Narration off'}
          </button>
          <button
            onClick={skip}
            className="rounded-lg border border-line bg-void/70 px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-frost/80 hover:border-ice hover:text-frost"
          >
            Skip ⏭
          </button>
        </div>

        {step < 0 ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="rounded-full shadow-[0_0_28px_rgba(155,231,255,0.5)]">
              <NovaAvatar size={120} />
            </div>
            <div className="text-[11px] font-bold tracking-[0.3em] text-ice/80">🎄 AURORA-26 · A CHRISTMAS RESCUE</div>
            <h2 className="text-[26px] font-bold text-frost">How did we end up here?</h2>
            <p className="max-w-md text-[15px] text-frost/75">Miku tells the story. Turn your sound on, or read along.</p>
            <button
              onClick={() => setStep(0)}
              autoFocus
              className="mt-2 rounded-xl border-2 border-ice bg-ice/15 px-7 py-2.5 text-[16px] font-bold text-ice shadow-[0_0_20px_rgba(155,231,255,0.4)] hover:bg-ice/25"
            >
              ▶ Begin the story
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <div className="shrink-0 rounded-full shadow-[0_0_28px_rgba(155,231,255,0.5)]">
              <NovaAvatar size={110} />
            </div>

            <div className="flex-1 text-center sm:text-left">
              <div className="text-[11px] font-bold tracking-[0.3em] text-ice/80">{chapter.tag}</div>
              <h2 className="mt-1 text-[24px] font-bold text-frost">{chapter.title}</h2>
              <AnimatePresence mode="wait">
                <motion.p
                  key={step}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="mt-3 text-[16px] leading-relaxed text-frost/90"
                >
                  {chapter.text}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        )}

        {step >= 0 && (
          <div className="mt-6 flex items-center justify-between">
            <div className="flex gap-1.5" aria-hidden>
              {CHAPTERS.map((_, i) => (
                <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-ice' : 'w-2 bg-white/20'}`} />
              ))}
            </div>
            <button onClick={next} className="rounded-xl border border-ice bg-ice/15 px-5 py-2 text-[14px] font-bold text-ice hover:bg-ice/25">
              {last ? 'Start Mission 🚀' : 'Next →'}
            </button>
          </div>
        )}
      </div>
    </motion.div>
  )
}
