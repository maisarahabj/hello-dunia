import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001', changeOrigin: false,
        configure(proxy) {
          proxy.on('error', (_error, _req, response) => {
            // A stopped backend must return JSON too, rather than Vite's empty
            // proxy error that hides the actual problem from the Run button.
            if (!response || response.headersSent || !('writeHead' in response)) return
            response.writeHead(503, { 'Content-Type': 'application/json' })
            response.end(JSON.stringify({ error: 'execution-backend-unavailable' }))
          })
        },
      },
    },
  },
})
