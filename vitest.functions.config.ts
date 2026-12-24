import { defineConfig } from 'vitest/config'

// Edge Function logic (supabase/functions/_shared) is plain TypeScript with
// injected dependencies, so it is tested here without Deno or the network.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['supabase/functions/**/*.test.ts'],
  },
})
