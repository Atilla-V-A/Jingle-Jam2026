import type { ModuleStatus } from './sim/types'

export interface RoomMeta {
  id: string
  label: string
  icon: string
  blurb: string
  actions: string[]
}

export const ROOMS: RoomMeta[] = [
  { id: 'hab', label: 'Komuta', icon: '🛰️', blurb: 'Mürettebatın güvenli bölgesi ve NOVA çekirdeği.', actions: [] },
  { id: 'power', label: 'Güç', icon: '⚡', blurb: 'Güç dağıtım hattı. Tüm onarımların kökü burada.', actions: ['scan', 'power_fix'] },
  { id: 'life', label: 'Yaşam Destek', icon: '🫧', blurb: 'CO₂ temizleme ve oksijen döngüsü.', actions: ['life_fast', 'life_eco'] },
  { id: 'attitude', label: 'Yönelim', icon: '🧭', blurb: 'Yönelim ve itki kontrolü; güvenli ayrılış açısı.', actions: ['attitude_fix', 'calibrate'] },
  { id: 'dock', label: 'Ayrılış Kilidi', icon: '🔒', blurb: 'Kapsülü istasyona bağlayan kilit ve son kontroller.', actions: ['dock_fix', 'verify'] },
  { id: 'comms', label: 'İletişim', icon: '📡', blurb: 'Dünya ile bağlantı. Ayrılış için zorunlu değil.', actions: ['comms_fix'] },
  { id: 'launch', label: 'Fırlatma', icon: '🚀', blurb: 'Dönüş kontrol listesi ve ayrılış onayı.', actions: [] },
]

export const roomById = (id: string) => ROOMS.find((r) => r.id === id)

export const STATUS_STYLE: Record<ModuleStatus, { label: string; text: string; bg: string; dot: string; icon: string }> = {
  critical: { label: 'KRİTİK', text: 'text-holly', bg: 'bg-holly/15 border-holly/60', dot: 'bg-holly', icon: '⛔' },
  degraded: { label: 'BOZUK', text: 'text-amber', bg: 'bg-amber/15 border-amber/60', dot: 'bg-amber', icon: '⚠️' },
  blocked: { label: 'KİLİTLİ', text: 'text-violet', bg: 'bg-violet/15 border-violet/60', dot: 'bg-violet', icon: '🔒' },
  nominal: { label: 'NOMİNAL', text: 'text-pine', bg: 'bg-pine/15 border-pine/60', dot: 'bg-pine', icon: '✅' },
}

export const BOT_STYLE: Record<string, { color: string; emoji: string; role: string }> = {
  spark: { color: 'text-gold', emoji: '⚡', role: 'Elektronik & güç' },
  patch: { color: 'text-pine', emoji: '🔧', role: 'Mekanik & yaşam destek' },
  scout: { color: 'text-ice', emoji: '🔭', role: 'Tarama & kalibrasyon' },
}
