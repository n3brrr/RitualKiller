import path from 'path'
import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

// The bundle report is only generated on demand (`pnpm analyze`) and never inside
// `dist`, so it is not published with the production build.
export default defineConfig(({ mode }) => ({
  server: {
    port: 3000,
  },
  preview: {
    port: 3000,
  },
  plugins: [
    react(),
    mode === 'analyze' &&
      (visualizer({
        open: false,
        filename: 'reports/bundle-stats.html',
        gzipSize: true,
        brotliSize: true,
      }) as PluginOption),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
            { name: 'vendor-ui', test: /node_modules[\\/]lucide-react[\\/]/ },
            { name: 'vendor-utils', test: /node_modules[\\/]@tanstack[\\/]/ },
            {
              name: 'vendor-supabase',
              test: /node_modules[\\/]@supabase[\\/]/,
            },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
}))
