import {
  checkLaunch,
  getAction,
  getBot,
  getModule,
  minutesLeft,
  oxygenRate,
  previewPlan,
  validateAction,
  type PlanResult,
} from '../sim/engine'
import type { ActionDelta, PlanStep, SimState } from '../sim/types'

/** Canonical order of the mandatory chain. Life support goes first after power: it halves O₂ use. */
const CHAIN = ['scan', 'power_fix', 'LIFE', 'attitude_fix', 'calibrate', 'dock_fix', 'verify'] as const
export type LifeVariant = 'life_fast' | 'life_eco'

const lifeDone = (s: SimState) =>
  s.completed_action_ids.includes('life_fast') || s.completed_action_ids.includes('life_eco')

/** First bot that has the skill and enough battery; falls back to any bot with the skill. */
export function pickBot(s: SimState, actionId: string): string | undefined {
  const a = getAction(s, actionId)
  if (!a) return undefined
  const withSkill = s.bots.filter((b) => b.skills.includes(a.required_skill))
  return (withSkill.find((b) => b.battery_units >= a.battery_cost) ?? withSkill[0])?.id
}

/** Remaining mandatory steps from the current state, in recommended order. */
export function remainingPlan(s: SimState, life: LifeVariant = 'life_fast', withComms = false): PlanStep[] {
  const ids: string[] = []
  for (const c of CHAIN) {
    if (c === 'LIFE') {
      if (!lifeDone(s)) ids.push(life)
      if (withComms && !s.completed_action_ids.includes('comms_fix')) ids.push('comms_fix')
      continue
    }
    if (!s.completed_action_ids.includes(c)) ids.push(c)
  }
  return ids.map((actionId) => ({ actionId, botId: pickBot(s, actionId) ?? '' }))
}

export interface Projection {
  label: string
  result: PlanResult
  minutes: number
  energy: number
  oxygen: number
  launchReady: boolean
}

function project(s: SimState, label: string, plan: PlanStep[]): Projection {
  const result = previewPlan(s, plan)
  return {
    label,
    result,
    minutes: result.final.mission.elapsed_min,
    energy: result.final.resources.energy_units,
    oxygen: result.final.resources.oxygen_units,
    launchReady: result.failedAt === null && checkLaunch(result.final).ready,
  }
}

export function compareLife(s: SimState): { fast: Projection; eco: Projection } | null {
  if (lifeDone(s)) return null
  return {
    fast: project(s, 'Hızlı filtre (life_fast)', remainingPlan(s, 'life_fast')),
    eco: project(s, 'Düşük güç testi (life_eco)', remainingPlan(s, 'life_eco')),
  }
}

export interface Recommendation {
  actionId: string
  botId: string
  moduleId: string
  why: string
}

const TREND: Record<string, string> = {
  power: 'Bus voltajı 21:35\'ten beri 28 V → 19 V düştü (log_01: "sigorta bölmesi taranmalı").',
  life: 'CO₂ endeksi 3 → 8 yükseldi (log_02). Arıza sürdükçe oksijen 2 birim/dk gidiyor; onarınca 1 birim/dk.',
  attitude: 'Hizalama hatası 1° → 12° (log_03: "kontrol kartı yanıt vermiyor").',
  dock: 'Ayrılış kilidi 21:50\'den beri kapalı (log_04: "yönelim doğrulamasını bekliyor").',
  comms: 'Sinyal kalitesi %85 → %45 (log_05). Ayrılış için zorunlu değil.',
}

const WHY: Record<string, string> = {
  scan: 'Güç arızası her şeyin kökü; önce SCOUT ile hattı taramalıyız. Tarama olmadan sigorta değiştirilemez.',
  power_fix: 'Tarama sigortayı gösterdi. Yaşam destek, yönelim ve iletişim onarımları güce bağlı.',
  life_fast: 'Güç geldi. Yaşam desteği şimdi onarırsak sonraki tüm görevlerde oksijen yarı hızda harcanır.',
  life_eco: 'Güç geldi. Yaşam desteği şimdi onarırsak sonraki tüm görevlerde oksijen yarı hızda harcanır.',
  attitude_fix: 'Kapsülün güvenli ayrılışı için yönelim kontrol kartı değişmeli.',
  calibrate: 'Yeni kart takıldı; SCOUT ile hizalamayı 12°\'den 1°\'ye çekmeliyiz.',
  dock_fix: 'Yönelim doğrulandı; şimdi ayrılış kilidi açılmaya hazırlanabilir.',
  verify: 'Tüm kritik modüller nominal. Son adım: dönüş kontrol listesini doğrula.',
  comms_fix: 'Zorunlu değil; ama aileler kapsülü canlı izleyebilir. Kaynak payın varsa yapılabilir.',
}

export function recommend(s: SimState, life: LifeVariant = 'life_fast'): Recommendation | null {
  if (s.mission.departed) return null
  const next = remainingPlan(s, life)[0]
  if (!next) return null
  const a = getAction(s, next.actionId)!
  return {
    actionId: a.id,
    botId: next.botId,
    moduleId: a.module_id,
    why: `${WHY[a.id] ?? ''} ${TREND[a.module_id] ?? ''}`.trim(),
  }
}

/** Soft warnings. NOVA warns; the human decides. */
export function warnings(s: SimState): string[] {
  if (s.mission.departed) return []
  const out: string[] = []
  const fast = project(s, 'fast', remainingPlan(s, 'life_fast'))
  const eco = project(s, 'eco', remainingPlan(s, 'life_eco'))
  const best = [fast, eco].filter((p) => p.launchReady)

  if (best.length === 0) {
    const failed = fast.result.steps.find((x) => !x.ok)
    out.push(
      `⚠ Mevcut durumdan hiçbir zorunlu plan ayrılışa ulaşmıyor.${failed ? ` Engel: ${failed.reasons[0]}` : ''} Reset veya Geri Al düşünün.`,
    )
  } else {
    const o2 = Math.max(...best.map((p) => p.oxygen))
    if (o2 < 100) out.push(`⚠ Oksijen payı dar: en iyi planda ayrılışta ${o2} birim kalacak (asgari 60).`)
    const en = Math.max(...best.map((p) => p.energy))
    if (en < 45) out.push(`⚠ Enerji payı dar: en iyi planda ayrılışta ${en} birim kalacak (asgari 30).`)
  }
  if (
    s.completed_action_ids.includes('power_fix') &&
    !lifeDone(s) &&
    s.completed_action_ids.some((id) => ['attitude_fix', 'comms_fix'].includes(id))
  ) {
    out.push('⚠ Yaşam desteği hâlâ arızalı; her dakika 2 birim oksijen gidiyor. Önce onu onarmak O₂ kazandırır.')
  }
  return out
}

const fmtPlan = (p: Projection) =>
  `${p.label}: ayrılış ${p.minutes}. dk, kalan enerji ${p.energy}, O₂ ${p.oxygen}${p.launchReady ? '' : ' — ❌ ayrılış koşulu sağlanmıyor'}`

export function compareText(s: SimState): string {
  const c = compareLife(s)
  if (!c) {
    const used = s.completed_action_ids.includes('life_fast') ? 'hızlı' : 'düşük güç'
    return `Yaşam destek zaten ${used} yöntemle onarıldı. Alternatif artık uygulanamaz.`
  }
  const diffMin = c.eco.minutes - c.fast.minutes
  const diffO2 = c.fast.oxygen - c.eco.oxygen
  const diffE = c.eco.energy - c.fast.energy
  return [
    s.nova_messages.find((m) => m.id === 'nova_02')?.message ?? '',
    '',
    `• ${fmtPlan(c.fast)}`,
    `• ${fmtPlan(c.eco)}`,
    '',
    `Hızlı yöntem ${diffMin} dk ve ${diffO2} O₂ kazandırır; düşük güç yöntemi ${diffE} enerji saklar. PATCH için düşük güç ${25 - 18} birim daha fazla batarya harcar.`,
    'Seçim sizin.',
  ].join('\n')
}

export function statusText(s: SimState): string {
  const r = s.resources
  const crit = s.modules.filter((m) => m.status !== 'nominal')
  const lines = [
    `Simülasyon ${s.mission.elapsed_min}. dakika · son ayrılışa ${minutesLeft(s)} dk.`,
    `Enerji ${r.energy_units} · O₂ ${r.oxygen_units} (şu an ${oxygenRate(s)}/dk).`,
    `Robotlar: ${s.bots.map((b) => `${b.name} ${b.battery_units}`).join(', ')}.`,
    crit.length
      ? `Sorunlu modüller: ${crit.map((m) => `${m.name} (${m.status}, %${m.health_percent})`).join(', ')}.`
      : 'Tüm modüller nominal.',
  ]
  const launch = checkLaunch(s)
  lines.push(
    launch.ready
      ? '✅ Ayrılış koşulları sağlandı. Fırlatma ekranına geçebilirsiniz.'
      : `Ayrılış için eksik: ${launch.items.filter((i) => !i.ok).map((i) => i.label).join('; ')}.`,
  )
  return lines.join('\n')
}

export function recommendText(s: SimState): string {
  const rec = recommend(s)
  if (!rec) {
    return checkLaunch(s).ready
      ? 'Zorunlu görevler bitti. Fırlatma ekranında ayrılışı onaylayın. İletişim onarımı isteğe bağlı.'
      : 'Görev tamamlandı.'
  }
  const a = getAction(s, rec.actionId)!
  const bot = getBot(s, rec.botId)!
  const m = getModule(s, rec.moduleId)!
  const v = validateAction(s, rec.botId, rec.actionId)
  let txt = `Önerim: ${bot.name} → "${a.name}" (${m.name}).\n${rec.why}\nMaliyet: ${a.duration_min} dk · ${a.energy_cost} enerji · ${a.battery_cost} batarya.`
  if (rec.actionId === 'life_fast') txt += '\nAlternatif: düşük güç yöntemi. "Fast mı Eco mu?" diye sorabilirsiniz.'
  if (!v.ok) txt += `\nAncak şu an yapılamıyor: ${v.reasons.join(' ')}`
  return txt
}

export function commsText(s: SimState): string {
  const base = s.nova_messages.find((m) => m.id === 'nova_03')?.message ?? ''
  if (s.completed_action_ids.includes('comms_fix')) return `${base} İletişim zaten onarıldı.`
  const life = s.completed_action_ids.includes('life_eco') ? 'life_eco' : 'life_fast'
  const without = project(s, 'İletişimsiz', remainingPlan(s, life, false))
  const withC = project(s, 'İletişimli', remainingPlan(s, life, true))
  return [base, `• ${fmtPlan(without)}`, `• ${fmtPlan(withC)}`, 'Bedeli: +20 dk, +12 enerji, SPARK\'tan 10 batarya.'].join('\n')
}

export function afterActionText(prev: SimState, next: SimState, d: ActionDelta): string {
  const a = getAction(next, d.actionId)!
  const bot = getBot(next, d.botId)!
  const parts = [
    `✔ ${bot.name} "${a.name}" görevini bitirdi: ${d.minutes} dk, −${d.energy} enerji, −${d.oxygen} O₂ (${d.oxygenRate}/dk), ${bot.name} bataryası ${bot.battery_units}.`,
  ]
  for (const id of d.modulesRestored) {
    const m = getModule(next, id)!
    parts.push(`🎄 ${m.name} artık NOMINAL (${m.metric} ${m.reading} ${m.unit}).`)
  }
  if (d.modulesRestored.includes('life') && oxygenRate(prev) !== oxygenRate(next))
    parts.push(`Oksijen tüketimi ${oxygenRate(prev)}/dk → ${oxygenRate(next)}/dk.`)
  if (d.actionId === 'power_fix') parts.push(compareText(next))
  else {
    const rec = recommend(next)
    if (rec) {
      const na = getAction(next, rec.actionId)!
      parts.push(`Sıradaki önerim: ${getBot(next, rec.botId)?.name} → "${na.name}".`)
    } else if (checkLaunch(next).ready) parts.push('🚀 Tüm koşullar sağlandı. Fırlatma ekranına geçin!')
  }
  parts.push(...warnings(next))
  return parts.join('\n')
}

export function introText(s: SimState): string {
  return [
    'Görev kontrol, burası NOVA. 🎄 Aurora-26\'dan sesleniyorum.',
    `${s.crew.length} astronotumuz Noel sabahı 06:00 UTC\'ye kadar evde olmalı. Dönüş 120 dk sürüyor, onarım için ${s.mission.departure_deadline_min} dakikamız var.`,
    s.nova_messages.find((m) => m.id === 'nova_01')?.message ?? '',
    'Ben öneririm, karar sizin. Odalara üstteki menüden geçin.',
  ].join('\n')
}
