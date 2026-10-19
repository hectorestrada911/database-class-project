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
        let raw = ''
        for await (const chunk of req) raw += chunk
        const { handle } = await server.ssrLoadModule('/server/router.mjs')
        const out = await handle(req.method, path, raw ? JSON.parse(raw) : {})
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
