import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * The build is a fully static site with relative URLs, so the same output works
 * under a GitHub Pages sub-path, from any static host, or behind the optional server.
 */
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    outDir: '../play',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' },
  test: { testTimeout: 90_000, include: ['tests/**/*.test.ts'] },
})
