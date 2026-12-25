import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API = 'http://127.0.0.1:5000'

// The API takes a few seconds longer to start than the page. Hold the page back until the
// API answers, so the first request does not fail with a 502.
const waitForApi = () => ({
  name: 'wait-for-api',
  async configureServer() {
    if (process.env.VITEST || process.env.VERCEL) return // tests and Vercel do not use port 5000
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
