import { useEffect, useState } from 'react'

export interface NovaStatus {
  llm: boolean
  model: string | null
}

let cached: Promise<NovaStatus> | null = null

/** Asks the server once whether free-form LLM chat is configured. Never sees the key. */
function load(): Promise<NovaStatus> {
  cached ??= fetch('/api/nova')
    .then((r) => (r.ok ? (r.json() as Promise<NovaStatus>) : { llm: false, model: null }))
    .catch(() => ({ llm: false, model: null }))
  return cached
}

export function useNovaStatus(): NovaStatus | null {
  const [status, setStatus] = useState<NovaStatus | null>(null)
  useEffect(() => {
    let alive = true
    void load().then((s) => alive && setStatus(s))
    return () => {
      alive = false
    }
  }, [])
  return status
}
