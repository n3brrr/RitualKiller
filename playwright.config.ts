import { createRequire } from 'node:module'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

// Vite runs directly with Node, not through `pnpm exec`: on Linux the extra
// process kept the preview server alive and Playwright never finished in CI.
const vitePackage = createRequire(import.meta.url).resolve('vite/package.json')
const vite = `node "${path.join(path.dirname(vitePackage), 'bin/vite.js')}"`

// The suite runs against a production build served by `vite preview`, with a
// fake Supabase (e2e/fixtures/mockSupabase.ts): no real backend or Gemini key.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : '50%',
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    locale: 'es-ES',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `${vite} build --outDir dist-e2e && ${vite} preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      VITE_SUPABASE_URL: 'https://e2e.supabase.test',
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-key',
      VITE_AI_ENABLED: 'true',
      VITE_DEMO_EMAIL: 'demo@example.com',
      VITE_DEMO_PASSWORD: 'Demo-e2e-1',
    },
  },
})
