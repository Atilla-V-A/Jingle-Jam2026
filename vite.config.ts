import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { novaReply } from './api/_nova-core.ts'

/** Serves POST /api/nova during `npm run dev`, same logic as the Vercel function. Reads .env.local. */
function novaDevApi(env: Record<string, string>): Plugin {
  return {
    name: 'nova-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/nova', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end()
          return
        }
        let raw = ''
        req.on('data', (c) => (raw += c))
        req.on('end', async () => {
          const { status, body } = await novaReply(raw, env)
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), novaDevApi(loadEnv(mode, process.cwd(), ''))],
}))
