import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

// Serves server/router.mjs under /api during `npm run dev`, mirroring Vercel.
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url || '').split('?')[0]
        if (!path.startsWith('/api/')) return next()
        const { handle } = await server.ssrLoadModule('/server/router.mjs')
        if (path === '/api/icon') {
          const out = await handle(req.method || 'GET', path, {}, req.url)
          res.statusCode = out.status
          res.setHeader('content-type', out.type || 'image/png')
          res.setHeader('cache-control', out.cache || 'public, max-age=86400')
          res.end(out.raw)
          return
        }
        let raw = ''
        for await (const chunk of req) raw += chunk
        const out = await handle(req.method, path, raw ? JSON.parse(raw) : {}, req.url)
        res.statusCode = out.status
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(out.json))
      })
    },
  }
}

export default defineConfig(({ command }) => ({
  base: command === 'build' && process.env.GITHUB_PAGES ? '/database-class-project/' : '/',
  plugins: [react(), tailwindcss(), localApi()],
}))
