import type { VercelRequest, VercelResponse } from '@vercel/node'
import { novaReply, novaStatus } from './_nova-core.js'

// Key stays server-side (Vercel env GROQ_API_KEY or LLM_API_KEY). Never shipped to the browser.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') return res.status(200).json(novaStatus(process.env))
  if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST only' })
  const { status, body } = await novaReply(req.body, process.env)
  return res.status(status).json(body)
}
