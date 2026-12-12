import { checkLaunch, minutesLeft, oxygenRate } from '../sim/engine'
import type { SimState } from '../sim/types'
import { commsText, compareText, recommend, recommendText, statusText, warnings } from './advisor'

export interface NovaReply {
  text: string
  gotoRoom?: string
  source: 'rules' | 'llm' | 'offline'
}

const has = (q: string, words: string[]) => words.some((w) => q.includes(w))

/** Keyword intents in Turkish. Returns null when no rule matches. */
export function ruleReply(s: SimState, input: string): NovaReply | null {
  const q = input.toLocaleLowerCase('tr-TR')

  if (has(q, ['fast', 'eco', 'hızlı', 'ekonomik', 'düşük güç', 'karşılaştır', 'filtre']))
    return { text: compareText(s), source: 'rules', gotoRoom: 'life' }
  if (has(q, ['iletişim', 'comms', 'sinyal', 'kablo']))
    return { text: commsText(s), source: 'rules', gotoRoom: 'comms' }
  if (has(q, ['sıradaki', 'sonraki', 'ne yap', 'öner', 'şimdi ne', 'next', 'hangi görev']))
    return { text: recommendText(s), source: 'rules', gotoRoom: recommend(s)?.moduleId }
  if (has(q, ['durum', 'rapor', 'status', 'özet', 'nasıl gidiyor']))
    return { text: statusText(s), source: 'rules' }
  if (has(q, ['oksijen', 'o2', 'o₂', 'hava', 'co2', 'co₂'])) {
    const r = s.resources
    return {
      source: 'rules',
      gotoRoom: 'life',
      text: `O₂ ${r.oxygen_units} birim. Şu an ${oxygenRate(s)}/dk harcanıyor (yaşam destek ${oxygenRate(s) === 2 ? 'arızalı' : 'onarıldı'}). Oksijen yalnız görev süresince harcanır; ayrılışta en az ${r.minimum_oxygen_at_departure} gerekli.`,
    }
  }
  if (has(q, ['enerji', 'güç', 'power', 'voltaj']))
    return {
      source: 'rules',
      gotoRoom: 'power',
      text: `İstasyon enerjisi ${s.resources.energy_units}. Yalnız görev maliyetleriyle azalır; ayrılışta en az ${s.resources.minimum_energy_at_departure} gerekli. Robot bataryası ayrı bir kaynaktır.`,
    }
  if (has(q, ['robot', 'bot', 'batarya', 'spark', 'patch', 'scout']))
    return {
      source: 'rules',
      text:
        s.bots
          .map((b) => `• ${b.name}: ${b.battery_units} batarya, yetenek: ${b.skills.join(', ')}`)
          .join('\n') + '\nŞarj mümkün değil; her görevin batarya maliyeti seçilen robottan düşer.',
    }
  if (has(q, ['fırlat', 'ayrıl', 'kalkış', 'launch', 'eve', 'hazır mı']))
    return {
      source: 'rules',
      gotoRoom: 'launch',
      text: checkLaunch(s)
        .items.map((i) => `${i.ok ? '✅' : '❌'} ${i.label} — ${i.detail}`)
        .join('\n'),
    }
  if (has(q, ['zaman', 'süre', 'saat', 'dakika']))
    return {
      source: 'rules',
      text: `Geçen ${s.mission.elapsed_min} dk; son ayrılışa ${minutesLeft(s)} dk var. Zaman yalnız görevler çalışırken ilerler, bekledikçe değil.`,
    }
  if (has(q, ['risk', 'uyarı', 'tehlike', 'sorun']))
    return { source: 'rules', text: warnings(s).join('\n') || 'Şu an mevcut kaynaklarla ayrılış planı güvende görünüyor.' }
  if (has(q, ['yardım', 'help', 'nasıl oyna', 'kural']))
    return {
      source: 'rules',
      text: 'Üst menüden bir odaya girin, görev kartında robot seçin, kısa onarım oyununu bitirin. Her görev süre, enerji, batarya ve parça harcar. Geçersiz komut hiçbir şey harcamaz. Bana "durum", "sıradaki", "fast mı eco mu", "iletişim gerekli mi" diye sorabilirsiniz.',
    }
  return null
}

/** Compact, factual state summary sent to the LLM. The LLM only talks; it never changes state. */
export function stateSummary(s: SimState): string {
  return JSON.stringify({
    elapsed_min: s.mission.elapsed_min,
    minutes_left: minutesLeft(s),
    departed: s.mission.departed,
    resources: s.resources,
    oxygen_rate_now: oxygenRate(s),
    bots: s.bots.map(({ name, battery_units, skills }) => ({ name, battery_units, skills })),
    inventory: s.inventory.map(({ id, quantity }) => ({ id, quantity })),
    modules: s.modules.map(({ id, name, status, health_percent, reading, nominal_reading, unit }) => ({
      id, name, status, health_percent, reading, nominal_reading, unit,
    })),
    completed: s.completed_action_ids,
    actions: s.repair_actions.map((a) => ({
      id: a.id, name: a.name, skill: a.required_skill, min: a.duration_min, energy: a.energy_cost,
      battery: a.battery_cost, parts: a.parts_required, depends_on: a.depends_on, exclusive_with: a.exclusive_with,
    })),
    logs: s.event_logs.map(({ module_id, severity, message }) => ({ module_id, severity, message })),
    recommendation: recommend(s),
    warnings: warnings(s),
  })
}

export async function askNova(s: SimState, input: string, history: { role: 'user' | 'assistant'; content: string }[]): Promise<NovaReply> {
  const rule = ruleReply(s, input)
  if (rule) return rule
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 12_000)
    const res = await fetch('/api/nova', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: input.slice(0, 500), state: stateSummary(s), history: history.slice(-6) }),
      signal: ctrl.signal,
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { text?: string }
    if (!data.text) throw new Error('empty')
    return { text: data.text, source: 'llm' }
  } catch {
    return {
      source: 'offline',
      text: `Ana iletişim hattı kesintili, serbest sohbet şu an çevrimdışı. 📡 Yerel çekirdekten cevap veriyorum:\n${recommendText(s)}`,
    }
  }
}
