import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { novaReply, novaStatus } from './api/_nova-core.ts'

/**
 * Serves /api/nova during `npm run dev`, same logic as the Vercel function.
 * Reads .env.local; saving any .env file restarts the dev server so a new key is picked up.
 */
function novaDevApi(env: Record<string, string>): Plugin {
  return {
    name: 'nova-dev-api',
    configureServer(server) {
      const envFiles = ['.env', '.env.local', '.env.development', '.env.development.local'].map((f) =>
        path.resolve(server.config.root, f),
      )
      server.watcher.add(envFiles)
      const onEnvChange = (file: string) => {
        if (envFiles.includes(path.resolve(file))) {
          server.config.logger.info('env changed, restarting so NOVA picks up the new key', { timestamp: true })
          void server.restart()
        }
      }
      server.watcher.on('change', onEnvChange)
      server.watcher.on('add', onEnvChange)

      const { llm, model } = novaStatus(env)
      server.config.logger.info(llm ? `NOVA LLM: connected (${model})` : 'NOVA LLM: no key in .env.local, rule mode only')

      server.middlewares.use('/api/nova', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        if (req.method === 'GET') {
          res.end(JSON.stringify(novaStatus(env)))
          return
        }
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'GET or POST only' }))
          return
        }
        let raw = ''
        req.on('data', (c) => (raw += c))
        req.on('end', async () => {
          const { status, body } = await novaReply(raw, env)
          res.statusCode = status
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
