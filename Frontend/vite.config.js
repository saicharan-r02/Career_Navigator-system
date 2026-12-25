import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API = 'http://127.0.0.1:5000'

// Wait for API readiness to avoid first-load 502s.
const waitForApi = () => ({
  name: 'wait-for-api',
  async configureServer() {
    if (process.env.VITEST || process.env.VERCEL) return // Tests and Vercel do not run the local API.
    for (let tries = 0; tries < 60; tries++) {
      try {
        await fetch(`${API}/healthz`)
        return
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }
    console.warn(`The API at ${API} is not answering. Starting the page anyway.`)
  },
})

export default defineConfig({
  plugins: [react(), waitForApi()],
  server: { port: 5173, proxy: { '/api': API } },
  build: { assetsInlineLimit: 0 },
})
