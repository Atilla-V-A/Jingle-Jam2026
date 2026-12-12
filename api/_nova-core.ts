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

const SYSTEM = `Sen Miku'sun: Aurora-26 uzay istasyonunun yerel yapay zekâ çekirdeği. Kurgusal bir Noel görevindesin.
Dört astronot (Deniz Ayaz, Ece Yıldız, Mert Kaya, Selin Aras) 25 Aralık 06:00 UTC'ye kadar Dünya'ya dönmeli.
Kullanıcı Dünya'daki görev kontrol ekibidir. Sen öneri verirsin, kararı her zaman kullanıcı verir.

Kurallar:
- Türkçe, sıcak ama net konuş. En fazla 5 kısa cümle veya madde. Gerekirse hafif Noel dokunuşu.
- Sayıları yalnız verilen STATE JSON'undan al; asla uydurma. Hesap yaparken simülasyon kurallarına uy:
  görevler sıralı; O₂ tüketimi = süre × hız (yaşam destek nominal değilse 2/dk, sonra 1/dk);
  enerji/batarya/parça yalnız görev maliyetleriyle düşer; şarj yok; 360 dk sonrası komut reddedilir.
- Ayrılış: power, life, attitude, dock nominal + verify tamamlanmış + enerji ≥30 + O₂ ≥60.
- STATE içindeki "recommendation" ve "warnings" alanları kural motorunun kesin hesaplarıdır; onlarla çelişme.
- Durumu sen değiştiremezsin; kullanıcıya hangi odaya gidip hangi robotu atayacağını söyle.
- Görevle ilgisiz isteklerde kısaca göreve geri yönlendir.`

type Msg = { role: 'system' | 'user' | 'assistant'; content: string }

const clean = (v?: string) => (v ?? '').trim().replace(/^["']|["']$/g, '').trim()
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
        messages: [
          { role: 'system', content: `${SYSTEM}\n\nSTATE JSON:\n${state}` },
          ...history,
          { role: 'user', content: message },
        ] satisfies Msg[],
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
