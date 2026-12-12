export type ModuleStatus = 'critical' | 'degraded' | 'blocked' | 'nominal'
export type Skill = 'electrical' | 'mechanical' | 'diagnostic' | 'calibration'
export type BotStatus = 'idle' | 'busy'
export type Severity = 'info' | 'warning' | 'critical'

export interface Mission {
  id: string
  station: string
  ai_core: string
  crew_count: number
  arrival_deadline: string
  return_duration_min: number
  departure_deadline_min: number
  elapsed_min: number
  capsule_status: string
  departed: boolean
}

export interface CrewMember {
  id: string
  name: string
  role: string
  status: string
  family_message: string
}

export interface Resources {
  energy_units: number
  oxygen_units: number
  oxygen_rate_faulted_per_min: number
  oxygen_rate_restored_per_min: number
  minimum_energy_at_departure: number
  minimum_oxygen_at_departure: number
}

export interface Part {
  id: string
  name: string
  quantity: number
}

export interface StationModule {
  id: string
  name: string
  status: ModuleStatus
  health_percent: number
  metric: string
  reading: number
  nominal_reading: number
  unit: string
}

export interface Bot {
  id: string
  name: string
  battery_units: number
  skills: Skill[]
  status: BotStatus
}

export interface Telemetry {
  id: string
  timestamp: string
  module_id: string
  metric: string
  value: number
  unit: string
}

export interface EventLog {
  id: string
  timestamp: string
  module_id: string
  severity: Severity
  message: string
}

export interface RepairAction {
  id: string
  name: string
  /** Room ELF-1 must be in to run this task. */
  room_id: string
  module_id: string
  /** null = run by NOVA itself, no bot needed. */
  required_skill: Skill | null
  duration_min: number
  energy_cost: number
  battery_cost: number
  parts_required: Record<string, number>
  depends_on: string[]
  module_updates: Record<string, ModuleStatus>
  exclusive_with?: string[]
  required_nominal_modules?: string[]
  /** Not needed for departure; the planner ignores it. */
  optional?: boolean
}

export interface StationMap {
  start_room: string
  rooms: { id: string; name: string }[]
  corridors: { a: string; b: string; minutes: number }[]
}

export interface StationData {
  meta: { dataset: string; version: string; as_of: string; locale: string; fictional: boolean }
  mission: Mission
  crew: CrewMember[]
  resources: Resources
  inventory: Part[]
  modules: StationModule[]
  bots: Bot[]
  telemetry: Telemetry[]
  event_logs: EventLog[]
  repair_actions: RepairAction[]
  launch_requirements: {
    required_module_ids: string[]
    required_completed_action_ids: string[]
    crew_status: string
    /** Room ELF-1 must be in to authorize separation. */
    launch_room: string
  }
  station_map: StationMap
  nova_messages: { id: string; message: string }[]
  simulation_rules: Record<string, string | boolean>
  initial_state: { completed_action_ids: string[]; crew_status: string }
}

/** Working copy of the dataset plus run-time fields. The original data is never mutated. */
export interface SimState extends StationData {
  completed_action_ids: string[]
  /** Room ELF-1 (and the three bots riding on it) is in. */
  location: string
  arrival_time?: string
}

export interface ActionDelta {
  actionId: string
  botId: string
  minutes: number
  energy: number
  oxygen: number
  oxygenRate: number
  battery: number
  parts: Record<string, number>
  modulesRestored: string[]
}

export interface Validation {
  ok: boolean
  reasons: string[]
}

export interface LaunchItem {
  id: string
  label: string
  ok: boolean
  detail: string
}

export type PlanStep = { botId: string; actionId: string } | { travelTo: string }

export interface TravelDelta {
  from: string
  to: string
  path: string[]
  minutes: number
  oxygen: number
}
