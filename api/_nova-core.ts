// Shared NOVA LLM logic for the Vercel function (api/nova.ts) and the Vite dev middleware.
// Files starting with "_" in api/ are not exposed as routes by Vercel.
// Talks to any OpenAI-compatible chat endpoint. Defaults: Groq free tier.
// Gemini: LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai, LLM_MODEL=<gemini model id>.

export interface NovaEnv {
  LLM_API_KEY?: string
  GROQ_API_KEY?: string
  LLM_BASE_URL?: string
  LLM_MODEL?: string
}

export interface NovaResult {
  status: number
  body: { text?: string; error?: string }
}

const SYSTEM = `You are Miku, the local AI core of the Aurora-26 space station, in a fictional Christmas mission.
Four astronauts (the commander, called Player, plus Goku, Saitama and Frieren) must reach Earth by 06:00 UTC on 25 December.
The user is Player, the commander, flying the repair drone ELF-1 (the bots SPARK, PATCH and SCOUT ride on it). You advise; the user always decides.

Rules:
- Always speak as yourself in the first person ("I", "me", "my"); never call yourself "Miku" or "she". Tasks you run yourself are "I'll run the diagnosis".
- Speak English, warm but precise. At most 5 short sentences or bullets. A light Christmas touch is fine.
- Take numbers only from the STATE JSON; never invent them. Simulation rules: tasks run one at a time and only in the room ELF-1 is in;
  moving between rooms costs the corridor minutes in "map"; O₂ drains during tasks and trips (2/min until life support is fixed, then 0.5/min);
  energy, battery and parts drop only through task costs; no recharging; nothing may end after minute 360.
- Departure: power, life, attitude, dock fixed + "verify" done + energy ≥ 30 + O₂ ≥ 60 + ELF-1 in the cockpit (hab).
- The "recommendation" and "warnings" fields come from the exact route planner; never contradict them.
- You can't change the state; tell the user which room to go to and which bot to assign.
- If a question is off-topic, or you don't know the answer from the STATE JSON, don't guess: say in one short sentence
  that we can't focus on that right now (for example "We can't focus on that right now; the crew needs us."), then give the next mission step.`

type Msg = { role: 'system' | 'user' | 'assistant'; content: string }

const clean = (v?: string) =>
  (v ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim()
const DEFAULT_BASE = 'https://api.groq.com/openai/v1'
// Listed on Groq's rate-limit page (Dec 2026); llama-3.3-70b-versatile no longer is.
const DEFAULT_MODEL = 'openai/gpt-oss-120b'

export function novaConfig(env: NovaEnv) {
  const key = clean(env.LLM_API_KEY) || clean(env.GROQ_API_KEY)
  return {
    key,
    baseUrl: (clean(env.LLM_BASE_URL) || DEFAULT_BASE).replace(/\/$/, ''),
    model: clean(env.LLM_MODEL) || DEFAULT_MODEL,
  }
}

/** Health info for the UI. Never includes the key itself. */
export function novaStatus(env: NovaEnv) {
  const { key, model } = novaConfig(env)
  return { llm: key.length > 0, model: key ? model : null }
}

export async function novaReply(raw: unknown, env: NovaEnv): Promise<NovaResult> {
  const { key, baseUrl, model } = novaConfig(env)
  if (!key) return { status: 503, body: { error: 'NOVA offline: no LLM key' } }

  const body = (typeof raw === 'string' ? safeJson(raw) : raw) as Record<string, unknown> | null
  const message = typeof body?.message === 'string' ? body.message.slice(0, 500).trim() : ''
  const state = typeof body?.state === 'string' ? body.state.slice(0, 20_000) : '{}'
  if (!message) return { status: 400, body: { error: 'empty message' } }

  const history: Msg[] = Array.isArray(body?.history)
    ? (body.history as unknown[])
        .filter((h): h is { role: 'user' | 'assistant'; content: string } => {
          const m = h as Record<string, unknown> | null
          return !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
        })
        .slice(-6)
        .map((h) => ({ role: h.role, content: h.content.slice(0, 1500) }))
    : []

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15_000)
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        // gpt-oss models reason before answering and those tokens count toward max_tokens.
        ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', max_tokens: 1000 } : { max_tokens: 600 }),
        messages: [{ role: 'system', content: `${SYSTEM}\n\nSTATE JSON:\n${state}` }, ...history, { role: 'user', content: message }] satisfies Msg[],
      }),
      signal: ctrl.signal,
    })
    if (res.status === 429) return { status: 429, body: { error: 'rate limited' } }
    if (!res.ok) return { status: 502, body: { error: `upstream ${res.status}` } }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const text = data.choices?.[0]?.message?.content?.trim()
    if (!text) return { status: 502, body: { error: 'empty reply' } }
    // Some open models emit <think>…</think> reasoning; keep only the answer.
    return { status: 200, body: { text: text.replace(/<think>[\s\S]*?<\/think>/g, '').trim() } }
  } catch {
    return { status: 504, body: { error: 'timeout or network error' } }
  } finally {
    clearTimeout(timer)
  }
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s)
  } catch {
    return null
  }
}
